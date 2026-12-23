import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { config } from "@/lib/config";
import { processWebhookComment, checkUserFollowsAccount, deliverFunnelDmToUser } from "@/lib/meta/funnel";
import { manageIceBreakers, sendInstagramDM } from "@/lib/meta/messaging";
import { getTenantCredentialsByMetaId, UserMetaCredentials } from "@/lib/meta/user-account";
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

function isSelfMetaId(id: string | undefined | null, credentials: UserMetaCredentials): boolean {
  if (!id) return false;
  const s = String(id);
  return (
    s === credentials.instagramUserId ||
    Boolean(credentials.igProfessionalId && s === credentials.igProfessionalId) ||
    Boolean(credentials.igScopedId && s === credentials.igScopedId)
  );
}

function matchesTriggerText(input: string, keyword: string): boolean {
  const cleanInput = input.trim().toLowerCase();
  const cleanKeyword = keyword.trim().toLowerCase();
  if (!cleanInput || !cleanKeyword) return false;
  if (cleanInput.includes(cleanKeyword)) return true;
  // Support payload tokens such as GET_FREE_GUIDE matching keyword GUIDE
  const tokens = cleanInput.split(/[^a-z0-9]+/).filter(Boolean);
  return tokens.includes(cleanKeyword);
}

/**
 * Meta Webhooks Real-Time Event Receiver (POST)
 * Handles incoming Instagram comments and DM interactions 24/7.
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

      // Load active creator-owned rules once per entry across user_id & all known Meta IDs
      let funnels: any[] = [];
      let supabase: ReturnType<typeof createServiceRoleClient> | null = null;
      try {
        supabase = createServiceRoleClient();
        const candidateAccountIds = Array.from(
          new Set(
            [
              entryId,
              credentials.instagramUserId,
              credentials.igProfessionalId,
              credentials.igScopedId,
            ].filter((v): v is string => Boolean(v && /^[a-zA-Z0-9_.-]+$/.test(v)))
          )
        );
        let query = supabase
          .from("growth_funnels")
          .select("*")
          .eq("is_active", true)
          .order("created_at", { ascending: false });

        if (credentials.userId) {
          query = query.or(
            `user_id.eq.${credentials.userId},instagram_account_id.in.(${candidateAccountIds.join(",")})`
          );
        } else {
          query = query.in("instagram_account_id", candidateAccountIds);
        }

        const { data, error: funnelErr } = await query;
        if (funnelErr) {
          console.warn("[Meta Webhook] growth_funnels query error:", funnelErr.message);
        }
        if (data && data.length > 0) {
          funnels = data;
        }
      } catch (dbErr) {
        console.warn("[Meta Webhook] growth_funnels query failed:", dbErr);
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
          const mediaId = value?.media?.id ? String(value.media.id) : null;

          console.info(
            `[Meta Webhook] Comment event entry=${entryId} media=${mediaId || "none"} comment=${commentId || "none"} funnels=${funnels.length}`
          );

          if (supabase && credentials.userId && commentId) {
            try {
              await supabase.from("webhook_event_logs").insert({
                user_id: credentials.userId,
                instagram_account_id: credentials.instagramUserId,
                event_type: "comment",
                sender_id: commenterId ? String(commenterId) : null,
                sender_username: commenterUsername,
                media_id: mediaId,
                status: funnels.length > 0 ? "received" : "skipped",
                detail: String(commentText).slice(0, 140),
              });
            } catch {
              // non-blocking log
            }
          }

          if (funnels.length === 0 || !commentId) continue;

          // Don't auto-process our own comments
          if (
            (credentials.username && commenterUsername === credentials.username) ||
            isSelfMetaId(commenterId, credentials)
          ) {
            continue;
          }

          for (const funnel of funnels) {
            if (funnel.funnel_type === "story_reply" || funnel.funnel_type === "story_mention") {
              continue;
            }
            // Specific post matching when target_media_id is bound to a specific media ID
            if (
              funnel.target_media_id &&
              funnel.target_media_id !== "NEXT_POST" &&
              mediaId &&
              String(funnel.target_media_id) !== mediaId
            ) {
              continue;
            }

            if (commentText.toLowerCase().includes(String(funnel.keyword || "").toLowerCase())) {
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
                  attachments: Array.isArray(funnel.attachments) ? funnel.attachments : undefined,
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

      // 2. Direct Messaging Events (Ice Breaker taps, Postbacks & Follow-Gate "DONE" replies)
      const messagingEvents = entry.messaging || [];
      for (const event of messagingEvents) {
        if (!event || event.message?.is_echo) continue;
        const senderId = event.sender?.id ? String(event.sender.id) : "";
        if (!senderId || isSelfMetaId(senderId, credentials)) continue;

        const postbackPayload = event.postback?.payload ? String(event.postback.payload) : "";
        const quickReplyPayload = event.message?.quick_reply?.payload ? String(event.message.quick_reply.payload) : "";
        const dmText = event.message?.text ? String(event.message.text) : "";
        const storyReplyId = event.message?.reply_to?.story?.id
          ? String(event.message.reply_to.story.id)
          : "";
        const isStoryMention =
          Array.isArray(event.message?.attachments) &&
          event.message.attachments.some((a: any) => a?.type === "story_mention");
        console.info(
          `[Meta Webhook] Messaging event entry=${entryId} sender=${senderId} postback=${postbackPayload || "none"} qr=${quickReplyPayload || "none"} storyReply=${storyReplyId || "none"} storyMention=${isStoryMention} funnels=${funnels.length}`
        );

        // Best-effort live webhook debug log & email/phone lead capture into Supabase
        if (supabase && credentials.userId) {
          try {
            const eventType = isStoryMention
              ? "story_mention"
              : storyReplyId
              ? "story_reply"
              : postbackPayload
              ? "postback"
              : "dm";
            await supabase.from("webhook_event_logs").insert({
              user_id: credentials.userId,
              instagram_account_id: credentials.instagramUserId,
              event_type: eventType,
              sender_id: senderId,
              media_id: storyReplyId || null,
              keyword_matched: postbackPayload || quickReplyPayload || null,
              status: funnels.length > 0 ? "received" : "skipped",
              detail: dmText ? dmText.slice(0, 140) : eventType,
            });

            if (dmText) {
              const emailMatch = dmText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
              const phoneMatch = dmText.match(/(?:\+?\d[\d\s-]{8,14}\d)/);
              if (emailMatch || phoneMatch) {
                await supabase.from("creator_leads").insert({
                  user_id: credentials.userId,
                  instagram_account_id: credentials.instagramUserId,
                  ig_user_id: senderId,
                  email: emailMatch ? emailMatch[0] : null,
                  phone: phoneMatch ? phoneMatch[0].trim() : null,
                  source_type: storyReplyId ? "story" : "dm",
                  notes: dmText.slice(0, 200),
                });
              }
            }
          } catch {
            // Never block webhook delivery on analytics/CRM logging
          }
        }
        const eventKey = event.message?.mid
          ? `dm_${event.message.mid}`
          : postbackPayload
          ? `pb_${senderId}_${postbackPayload}_${event.timestamp || ""}`
          : "";

        if (funnels.length === 0) continue;

        const normalizedDm = dmText.trim().toLowerCase();
        const isFollowDoneConfirmation =
          !postbackPayload &&
          ["done", "followed", "following", "i followed", "checked"].includes(normalizedDm);

        if (isFollowDoneConfirmation) {
          const check = await checkUserFollowsAccount(senderId, tokenForDm);
          // Match the most recent active rule (or previously gated rule for this commenter)
          let targetFunnel = funnels.find((f) => f.require_follow) || funnels[0];
          if (supabase) {
            const { data: lastGateLog } = await supabase
              .from("funnel_logs")
              .select("funnel_id")
              .eq("commenter_id", senderId)
              .eq("status", "FOLLOW_GATE_SENT")
              .order("created_at", { ascending: false })
              .limit(1)
              .maybeSingle();
            if (lastGateLog?.funnel_id) {
              const matchedRule = funnels.find((f) => f.id === lastGateLog.funnel_id);
              if (matchedRule) targetFunnel = matchedRule;
            }
          }

          if (!check.isFollowing) {
            const gatePrompt =
              targetFunnel.follow_gate_message ||
              "Please make sure you're following our account first, then reply DONE to unlock your link! 🎁";
            await sendInstagramDM({
              recipientId: senderId,
              messageText: gatePrompt.replace(/\{username\}/gi, "there"),
              pageId: targetPageOrIgId,
              accessToken: tokenForDm,
            });
            continue;
          }

          await deliverFunnelDmToUser({
            funnel: targetFunnel,
            recipientId: senderId,
            pageId: targetPageOrIgId,
            accessToken: tokenForDm,
          });
          if (supabase && targetFunnel.id && eventKey) {
            await supabase.from("funnel_logs").insert({
              funnel_id: targetFunnel.id,
              comment_id: eventKey,
              commenter_username: check.username || null,
              commenter_id: senderId,
              status: "UNLOCKED_CONTENT_SENT",
              is_follower: true,
            });
          }
          continue;
        }

        const triggerCandidate = postbackPayload || quickReplyPayload || dmText;
        let matchingFunnel: any = null;
        let matchedIbPayload = "";

        if (isStoryMention) {
          matchingFunnel = funnels.find(
            (f) => f.funnel_type === "story_mention" || f.target_media_id === "STORY_MENTION"
          );
        }

        if (!matchingFunnel && storyReplyId) {
          const storyRules = funnels.filter((f) => f.funnel_type === "story_reply");
          const matchesStoryKeyword = (f: any) => {
            const kw = String(f.keyword || "").trim();
            if (kw === "*" || kw.toUpperCase() === "ANY") return true;
            return Boolean(dmText) && matchesTriggerText(dmText, kw);
          };
          matchingFunnel =
            storyRules.find(
              (f) => String(f.target_media_id || "") === storyReplyId && matchesStoryKeyword(f)
            ) ||
            storyRules.find(
              (f) =>
                (f.target_media_id === "ALL_STORIES" || !f.target_media_id) &&
                matchesStoryKeyword(f)
            ) ||
            funnels.find(
              (f) =>
                f.funnel_type !== "story_reply" &&
                f.funnel_type !== "story_mention" &&
                !f.target_media_id &&
                Boolean(dmText) &&
                matchesTriggerText(dmText, String(f.keyword || ""))
            );
        }

        if (!matchingFunnel && triggerCandidate) {
          matchingFunnel = funnels.find(
            (f) =>
              f.funnel_type !== "story_reply" &&
              f.funnel_type !== "story_mention" &&
              matchesTriggerText(triggerCandidate, String(f.keyword || ""))
          );
        }

        if (!matchingFunnel && !postbackPayload && !quickReplyPayload && dmText) {
          // Instagram often delivers Ice Breaker taps as plain message.text without postback.payload
          const ibRes = await manageIceBreakers({
            action: "get",
            pageId: targetPageOrIgId,
            accessToken: tokenForDm,
          }).catch(() => null);
          const iceBreakers: any[] = ibRes?.data?.[0]?.ice_breakers || [];
          const stripNoise = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();
          const normalizedText = stripNoise(dmText);
          const matchedIb = iceBreakers.find((ib) => {
            const q = stripNoise(String(ib?.question || ""));
            return Boolean(q) && (q === normalizedText || normalizedText.includes(q) || q.includes(normalizedText));
          });
          if (matchedIb?.payload) {
            matchedIbPayload = String(matchedIb.payload);
            matchingFunnel = funnels.find(
              (f) =>
                f.funnel_type !== "story_reply" &&
                f.funnel_type !== "story_mention" &&
                matchesTriggerText(matchedIbPayload, String(f.keyword || ""))
            );
          }
        }
        console.info(
          `[Meta Webhook] Messaging match sender=${senderId} ib=${matchedIbPayload || "none"} funnel=${matchingFunnel?.keyword || "none"}`
        );
        if (!matchingFunnel) continue;

        if (supabase && eventKey) {
          const { data: alreadyHandled } = await supabase
            .from("funnel_logs")
            .select("id")
            .eq("funnel_id", matchingFunnel.id)
            .eq("comment_id", eventKey)
            .limit(1)
            .maybeSingle();
          if (alreadyHandled) continue;
        }

        const needsFollowCheck = Boolean(matchingFunnel.require_follow);
        let isFollowing = !needsFollowCheck;
        let senderUsername: string | null = null;
        if (needsFollowCheck) {
          const check = await checkUserFollowsAccount(senderId, tokenForDm);
          isFollowing = check.isFollowing;
          senderUsername = check.username || null;
        }

        if (!isFollowing) {
          const gatePrompt =
            matchingFunnel.follow_gate_message ||
            "Hey! 👋 Follow our account first to unlock this resource! Once followed, reply DONE here 🎁";
          await sendInstagramDM({
            recipientId: senderId,
            messageText: gatePrompt.replace(/\{username\}/gi, senderUsername || "there"),
            pageId: targetPageOrIgId,
            accessToken: tokenForDm,
          });
        } else {
          await deliverFunnelDmToUser({
            funnel: matchingFunnel,
            recipientId: senderId,
            pageId: targetPageOrIgId,
            accessToken: tokenForDm,
          });
        }

        if (supabase && matchingFunnel.id && eventKey) {
          await supabase.from("funnel_logs").insert({
            funnel_id: matchingFunnel.id,
            comment_id: eventKey,
            commenter_username: senderUsername,
            commenter_id: senderId,
            status: isFollowing ? "UNLOCKED_CONTENT_SENT" : "FOLLOW_GATE_SENT",
            is_follower: isFollowing,
          });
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
