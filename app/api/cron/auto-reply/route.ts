import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { decryptToken } from "@/lib/security/encryption";
import { sanitizeErrorMessage, sanitizePromptInput } from "@/lib/security/sanitize";
import { getMediaComments, replyToComment } from "@/lib/meta/interactions";
import { generateWithGemini } from "@/lib/ai/gemini";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // max 5 min for Vercel Cron

const MAX_REPLIES_PER_RUN = 5;
const GEMINI_PACE_DELAY_MS = 1500;

function isDeletedMediaError(message: string): boolean {
  return (
    message.includes("error_subcode\":33") ||
    message.includes("subcode\":33") ||
    message.includes("Object with ID") ||
    message.includes("does not exist")
  );
}

function isTokenInvalidError(message: string): boolean {
  return (
    message.includes('"code":190') ||
    message.includes("Error validating access token") ||
    message.includes("session has been invalidated")
  );
}

function isGeminiQuotaOrKeyError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("rate limit exceeded") ||
    lower.includes("resource_exhausted") ||
    lower.includes("quota") ||
    lower.includes("api key is missing") ||
    lower.includes("invalid gemini api key")
  );
}

export async function GET(request: Request) {
  try {
    const authHeader = request.headers.get("authorization");
    if (
      !process.env.CRON_SECRET ||
      authHeader !== `Bearer ${process.env.CRON_SECRET}`
    ) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const supabase = createServiceRoleClient();

    // 1. Fetch active instagram accounts
    const { data: accounts, error: accountErr } = await supabase
      .from("instagram_accounts")
      .select("user_id, instagram_user_id, access_token_encrypted, username, capabilities_json");

    if (accountErr || !accounts) {
      throw new Error("Failed to fetch instagram accounts");
    }

    const results: Array<{ commentId: string; status: string; reply?: string }> = [];
    let rateLimited = false;
    let skippedInvalidTokenAccounts = 0;
    let skippedNotOptedIn = 0;

    // 2. Process each account within safe rate & timeout bounds
    accountLoop: for (const account of accounts) {
      if (results.length >= MAX_REPLIES_PER_RUN || rateLimited) break;

      try {
        if (!account.access_token_encrypted) continue;
        const accessToken = decryptToken(account.access_token_encrypted);
        const caps = (account.capabilities_json as Record<string, any>) || {};

        // Auto-reply runs only when the creator turned it ON in Automations.
        // Default is OFF so no comment gets an unsolicited reply.
        if (caps.auto_reply_enabled !== true) {
          skippedNotOptedIn++;
          continue;
        }

        let userGeminiKey: string | undefined;
        if (caps.gemini_api_key_encrypted) {
          try {
            userGeminiKey = decryptToken(caps.gemini_api_key_encrypted);
          } catch {
            userGeminiKey = undefined;
          }
        }

        // Active keyword Auto-DM flows own their comments; AI Auto-Reply must stay out of them.
        let activeFlowKeywords: Array<{ keyword: string; targetMediaId: string | null; excluded: string[] }> = [];
        let flowIds: string[] = [];
        try {
          const { data: userFunnels } = await supabase
            .from("growth_funnels")
            .select("id, keyword, target_media_id, excluded_keywords")
            .eq("user_id", account.user_id)
            .eq("is_active", true);

          flowIds = (userFunnels || []).map((f: any) => String(f.id));
          activeFlowKeywords = (userFunnels || []).map((f: any) => ({
            keyword: String(f.keyword || "").trim().toLowerCase(),
            targetMediaId: f.target_media_id ? String(f.target_media_id) : null,
            excluded: String(f.excluded_keywords || "")
              .split(",")
              .map((s: string) => s.trim().toLowerCase())
              .filter(Boolean),
          }));
        } catch (flowErr: any) {
          console.warn(`[Auto-Reply] Could not load Auto-DM flows: ${flowErr?.message || flowErr}`);
        }

        // Fetch latest 3 published posts strictly owned by this tenant & IG account
        const { data: recentPosts } = await supabase
          .from("posts")
          .select("instagram_media_id, caption")
          .eq("user_id", account.user_id)
          .eq("instagram_account_id", account.instagram_user_id)
          .not("instagram_media_id", "is", null)
          .order("created_at", { ascending: false })
          .limit(3);

        if (!recentPosts || recentPosts.length === 0) continue;

        for (const post of recentPosts) {
          if (results.length >= MAX_REPLIES_PER_RUN || rateLimited) break accountLoop;

          try {
            const comments = await getMediaComments(post.instagram_media_id, accessToken);
            const candidateComments = (comments || []).filter((c: any) => {
              if (!c?.id) return false;
              if (c.from?.id === account.instagram_user_id) return false;
              if (c.username && account.username && c.username === account.username) return false;
              return true;
            });

            if (candidateComments.length === 0) continue;

            // Batch lookup already-replied comments for this post to eliminate N+1 DB calls
            const candidateIds = candidateComments.map((c: any) => String(c.id));
            const { data: existingReplies } = await supabase
              .from("auto_replies")
              .select("comment_id")
              .in("comment_id", candidateIds);

            const repliedSet = new Set((existingReplies || []).map((r: any) => String(r.comment_id)));

            // Comments already handled by a keyword Auto-DM flow (public reply + DM)
            const flowHandledSet = new Set<string>();
            if (flowIds.length > 0) {
              const { data: flowLogs } = await supabase
                .from("funnel_logs")
                .select("comment_id")
                .in("comment_id", candidateIds)
                .in("funnel_id", flowIds);
              for (const row of flowLogs || []) {
                if (row?.comment_id) flowHandledSet.add(String(row.comment_id));
              }
            }

            // A comment that matches an active flow keyword belongs to that flow,
            // even if the webhook log row is missing or arrives late.
            const matchingFlowKeywords = activeFlowKeywords.filter(
              (f) =>
                f.keyword &&
                (!f.targetMediaId ||
                  f.targetMediaId === "NEXT_POST" ||
                  f.targetMediaId === String(post.instagram_media_id))
            );

            for (const comment of candidateComments) {
              if (results.length >= MAX_REPLIES_PER_RUN || rateLimited) break accountLoop;
              if (repliedSet.has(String(comment.id))) continue;
              if (flowHandledSet.has(String(comment.id))) continue;

              const commentTextLower = String(comment.text || "").toLowerCase();
              const answeredByFlow = matchingFlowKeywords.some(
                (f) =>
                  commentTextLower.includes(f.keyword) &&
                  !f.excluded.some((word) => commentTextLower.includes(word))
              );
              if (answeredByFlow) continue;

              const safeCaption = sanitizePromptInput(post.caption || "", 500);
              const safeComment = sanitizePromptInput(comment.text || "", 500);
              const safeCommenter = sanitizePromptInput(comment.from?.username || comment.username || "user", 60);

              const systemPrompt = `You are an AI assistant managing the Instagram account @${account.username || "Creator"}.
A user commented on a post. Write a short, engaging, and friendly reply (max 1-2 sentences).
Do NOT use hashtags. Feel free to use 1 relevant emoji.
Context of the post caption: "${safeCaption}"`;

              const userPrompt = `Comment from ${safeCommenter}: "${safeComment}"`;
              const fullPrompt = `${systemPrompt}\n\n${userPrompt}\n\nReply in 1-2 friendly sentences:`;

              let replyText = "";
              try {
                replyText = (
                  await generateWithGemini(fullPrompt, undefined, {
                    maxOutputTokens: 150,
                    temperature: 0.6,
                    model: "gemini-2.5-flash",
                    apiKey: userGeminiKey,
                  })
                ).trim();
              } catch (aiErr: any) {
                const aiMsg = aiErr?.message || "";
                if (isGeminiQuotaOrKeyError(aiMsg)) {
                  console.warn(`[Auto-Reply] Pausing run cleanly due to Gemini quota/key limit: ${aiMsg}`);
                  rateLimited = true;
                  break accountLoop;
                }
                throw aiErr;
              }

              if (!replyText) continue;

              await replyToComment(comment.id, replyText, accessToken);

              const { error: insertErr } = await supabase.from("auto_replies").insert({
                comment_id: String(comment.id),
                instagram_account_id: account.instagram_user_id,
                reply_text: replyText,
              });
              if (insertErr) {
                console.warn(`Failed recording auto_reply for ${comment.id}:`, insertErr.message);
              }

              repliedSet.add(String(comment.id));
              results.push({
                commentId: String(comment.id),
                status: "replied",
                reply: replyText,
              });

              if (results.length < MAX_REPLIES_PER_RUN) {
                await new Promise((r) => setTimeout(r, GEMINI_PACE_DELAY_MS));
              }
            }
          } catch (postErr: any) {
            const msg = postErr?.message || "";
            if (isTokenInvalidError(msg)) {
              skippedInvalidTokenAccounts++;
              console.warn(`[Auto-Reply] Skipping account @${account.username || account.instagram_user_id} due to invalidated/expired Meta token (reconnect in Settings).`);
              break; // Abort remaining posts for this invalid-token account immediately
            }
            if (isDeletedMediaError(msg)) {
              console.warn(`[Auto-Reply] Post ${post.instagram_media_id} appears deleted/inaccessible (code 100/33) — pausing any flows targeting it.`);
              try {
                await supabase
                  .from("growth_funnels")
                  .update({ is_active: false })
                  .eq("user_id", account.user_id)
                  .eq("target_media_id", String(post.instagram_media_id));
              } catch {
                // non-blocking auto-heal
              }
              continue;
            }
            console.error(`Failed checking comments for post ${post.instagram_media_id}:`, msg);
          }
        }
      } catch (accErr: any) {
        console.error(`Failed processing account ${account.instagram_user_id}:`, accErr?.message || accErr);
      }
    }

    return NextResponse.json({
      success: true,
      processed: results.length,
      rateLimited,
      skippedInvalidTokenAccounts,
      skippedNotOptedIn,
      results,
    });
  } catch (err: any) {
    console.error("Cron auto-reply error:", err);
    return NextResponse.json(
      { success: false, error: sanitizeErrorMessage(err, "Auto-reply job failed.") },
      { status: 500 }
    );
  }
}

export const POST = GET;
