import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { config } from "@/lib/config";
import { processWebhookComment } from "@/lib/meta/funnel";
import { getTenantCredentialsByMetaId } from "@/lib/meta/user-account";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { sanitizeErrorMessage } from "@/lib/security/sanitize";

export const dynamic = "force-dynamic";

/**
 * Meta Webhooks Verification Handshake (GET)
 * Meta calls this endpoint when you configure the Webhook in Meta App Dashboard.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const expectedToken = config.webhook.verifyToken;
  const isTokenValid = Boolean(token && expectedToken && token === expectedToken);

  if (mode === "subscribe" && isTokenValid) {
    return new Response(challenge || "", {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  console.warn("[Meta Webhook] Verification failed. Token mismatch.");
  return new Response("Forbidden", { status: 403, headers: { "Content-Type": "text/plain" } });
}

function verifyMetaSignature(rawBody: string, signature: string | null): boolean {
  if (!signature || !signature.startsWith("sha256=")) return false;
  const received = signature.slice(7);
  if (!/^[0-9a-f]{64}$/i.test(received)) return false;
  const receivedBuf = Buffer.from(received, "hex");

  const secrets = Array.from(
    new Set(
      [config.meta.appSecret, config.instagram.appSecret, config.threads.appSecret].filter(
        (s): s is string => Boolean(s)
      )
    )
  );
  if (secrets.length === 0) return false;

  return secrets.some((secret) => {
    const expected = createHmac("sha256", secret).update(rawBody).digest();
    return timingSafeEqual(expected, receivedBuf);
  });
}

/**
 * Meta Webhooks Real-Time Event Receiver (POST)
 * Handles incoming Instagram comments and messages 24/7 in the cloud without needing a PC.
 */
export async function POST(request: Request) {
  try {
    const rawBody = await request.text();

    if (!verifyMetaSignature(rawBody, request.headers.get("x-hub-signature-256"))) {
      console.warn("[Meta Webhook] Invalid or missing X-Hub-Signature-256.");
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    const body = JSON.parse(rawBody);

    if (body.object !== "instagram") {
      return NextResponse.json({ status: "ignored_non_instagram" }, { status: 200 });
    }

    // Process entry items per-tenant based on entry.id
    const entries = body.entry || [];
    for (const entry of entries) {
      const entryId = entry?.id ? String(entry.id) : "";
      const credentials = await getTenantCredentialsByMetaId(entryId);
      const tokenForDm = credentials?.pageAccessToken || credentials?.accessToken;
      const targetPageOrIgId = credentials?.pageId || credentials?.instagramUserId;

      if (!credentials || !tokenForDm || !targetPageOrIgId) {
        console.warn(`[Meta Webhook] No tenant credentials resolved for entry ${entryId}.`);
        continue;
      }

      // 1. Changes (e.g. comments on posts/reels)
      const changes = entry.changes || [];
      for (const change of changes) {
        if (change.field === "comments") {
          const value = change.value;
          const commentId = value?.id || value?.comment_id;
          const commentText = value?.text || "";
          const commenterUsername = value?.from?.username || "creator";
          const commenterId = value?.from?.id;
          const mediaId = value?.media?.id || commentId;

          if (!commentId) continue;

          // Don't auto-process our own comments
          if (
            (credentials.username && commenterUsername === credentials.username) ||
            (commenterId && String(commenterId) === credentials.instagramUserId)
          ) {
            continue;
          }

          // Check database growth_funnels via privileged service role client
          let funnels: any[] = [];
          let supabase: ReturnType<typeof createServiceRoleClient> | null = null;
          try {
            supabase = createServiceRoleClient();
            const { data } = await supabase
              .from("growth_funnels")
              .select("*")
              .eq("instagram_account_id", credentials.instagramUserId)
              .eq("is_active", true);
            if (data && data.length > 0) {
              funnels = data;
            }
          } catch (dbErr) {
            console.warn("[Meta Webhook] growth_funnels query failed:", dbErr);
          }

          if (funnels.length === 0) {
            // Default built-in smart funnel if someone comments LINK, GUIDE, or SEND
            funnels = [
              {
                keyword: "link",
                publicReplyTemplate: "Sent you the link in DM! 📩 Check your inbox @{username}!",
                requireFollow: true,
                followGateMessage: "Hey @{username}! 👋 Follow our account first to unlock this link! Once followed, reply DONE 🚀",
                unlockedContentText: `Here is your exclusive link: ${config.app.url} 🚀 Enjoy!`,
              },
              {
                keyword: "guide",
                publicReplyTemplate: "I just sent the guide to your DM @{username}! 🎁",
                requireFollow: true,
                followGateMessage: "Hey @{username}! 👋 Follow our account first to unlock the free guide! Once followed, reply DONE 🎁",
                unlockedContentText: `Here is your guide: ${config.app.url} 🚀 Enjoy!`,
              },
            ];
          }

          for (const funnel of funnels) {
            // Wishlink specific post matching:
            // If the rule has target_media_id, only trigger if comment is on THAT post
            if (funnel.target_media_id && funnel.target_media_id !== "NEXT_POST" && mediaId && String(funnel.target_media_id) !== String(mediaId)) {
              continue;
            }

            if (commentText.toLowerCase().includes(funnel.keyword.toLowerCase())) {
              // Skip if Meta retried a webhook we already logged for this funnel + comment
              if (supabase && funnel.id && !String(funnel.id).startsWith("default-")) {
                const { data: alreadyLogged } = await supabase
                  .from("funnel_logs")
                  .select("id")
                  .eq("funnel_id", funnel.id)
                  .eq("comment_id", String(commentId))
                  .limit(1)
                  .maybeSingle();
                if (alreadyLogged) {
                  break;
                }
              }

              const funnelResult = await processWebhookComment({
                commentId,
                commentText,
                commenterId,
                commenterUsername,
                funnel: {
                  keyword: funnel.keyword,
                  excludedKeywords: funnel.excluded_keywords || undefined,
                  publicReplyTemplate: funnel.public_reply_template || funnel.publicReplyTemplate,
                  publicReplyVariations: Array.isArray(funnel.public_reply_variations)
                    ? funnel.public_reply_variations
                    : undefined,
                  requireFollow: funnel.require_follow ?? funnel.requireFollow,
                  followGateMessage: funnel.follow_gate_message || funnel.followGateMessage,
                  unlockedContentText: funnel.unlocked_content_text || funnel.unlockedContentText,
                  buttonLabel: funnel.button_label || undefined,
                  buttonUrl: funnel.button_url || undefined,
                  attachmentType: funnel.attachment_type,
                  attachmentUrl: funnel.attachment_url,
                },
                pageId: targetPageOrIgId,
                instagramId: credentials.instagramUserId,
                accessToken: tokenForDm,
              });

              if (!funnelResult.matched) {
                continue;
              }

              if (supabase && funnel.id && !String(funnel.id).startsWith("default-")) {
                const { error: logErr } = await supabase.from("funnel_logs").insert({
                  funnel_id: funnel.id,
                  comment_id: String(commentId),
                  commenter_username: commenterUsername,
                  commenter_id: commenterId ? String(commenterId) : null,
                  status: funnelResult.status,
                  is_follower: Boolean(funnelResult.isFollower),
                });
                if (logErr) {
                  console.warn("[Meta Webhook] Failed to write funnel_log:", logErr.message);
                }
              }

              break; // Only trigger one matching funnel per comment
            }
          }
        }
      }
    }

    return NextResponse.json({ status: "success" }, { status: 200 });
  } catch (err: any) {
    console.error("[Meta Webhook POST Error]:", err);
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to process webhook event.") },
      { status: 500 }
    );
  }
}
