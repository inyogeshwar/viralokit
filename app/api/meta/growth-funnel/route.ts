import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getUserInstagramCredentials } from "@/lib/meta/user-account";
import { getMetaGraphUrl } from "@/lib/config";
import {
  FunnelAttachment,
  normalizeFunnelAttachments,
  runCommentGrowthFunnel,
} from "@/lib/meta/funnel";
import { createClient } from "@/lib/supabase/server";
import { deleteSupabaseAssetsByUrls } from "@/lib/storage/supabase-assets";
import { isSafePublicUrl, isValidMetaId, sanitizeErrorMessage } from "@/lib/security/sanitize";

export const dynamic = "force-dynamic";

function collectFunnelUrls(funnel: any): string[] {
  return normalizeFunnelAttachments(
    funnel?.attachments,
    funnel?.attachment_type,
    funnel?.attachment_url
  ).map((a) => a.url);
}

async function cleanupUnreferencedRuleAssets(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  candidateUrls: string[],
  excludeRuleId?: string
) {
  if (candidateUrls.length === 0) return;
  try {
    const { data: otherRules } = await supabase
      .from("growth_funnels")
      .select("id, attachment_url, attachments")
      .eq("user_id", userId);

    const stillInUse = new Set<string>();
    for (const rule of otherRules || []) {
      if (excludeRuleId && rule.id === excludeRuleId) continue;
      for (const u of collectFunnelUrls(rule)) {
        stillInUse.add(u);
      }
    }

    const toDelete = candidateUrls.filter((u) => !stillInUse.has(u));
    if (toDelete.length > 0) {
      await deleteSupabaseAssetsByUrls(toDelete, userId);
    }
  } catch (err) {
    console.warn("[Funnel Asset Cleanup] Non-fatal error:", err);
  }
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    let funnels: any[] = [];
    let dmsSent = 0;
    let followersGained = 0;
    let followGateSent = 0;
    let existingFollowers = 0;

    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("growth_funnels")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (data && data.length > 0) {
        funnels = data.map((row: any) => ({
          ...row,
          attachments: normalizeFunnelAttachments(
            row.attachments,
            row.attachment_type,
            row.attachment_url
          ),
        }));

        const funnelIds = data.map((f: any) => f.id);
        const { data: logs } = await supabase
          .from("funnel_logs")
          .select("funnel_id, commenter_id, commenter_username, status, is_follower, created_at")
          .in("funnel_id", funnelIds)
          .order("created_at", { ascending: true });

        if (logs && logs.length > 0) {
          // Track chronological Follow-Gate conversions per unique commenter:
          // Only users who were gated FIRST (non-followers) and then converted count as new followers gained.
          const gatedUsers = new Set<string>();
          const convertedUsers = new Set<string>();
          const preExistingUsers = new Set<string>();

          for (const entry of logs) {
            if (entry.status === "UNLOCKED_CONTENT_SENT" || entry.status === "FOLLOW_GATE_SENT") {
              dmsSent++;
            }
            if (entry.status === "FOLLOW_GATE_SENT") {
              followGateSent++;
            }

            const userKey = entry.commenter_id
              ? `id:${entry.commenter_id}`
              : entry.commenter_username
              ? `u:${String(entry.commenter_username).toLowerCase()}`
              : null;
            if (!userKey) continue;

            if (entry.status === "FOLLOW_GATE_SENT" || !entry.is_follower) {
              gatedUsers.add(userKey);
            } else if (entry.is_follower && entry.status === "UNLOCKED_CONTENT_SENT") {
              if (gatedUsers.has(userKey)) {
                convertedUsers.add(userKey);
              } else {
                preExistingUsers.add(userKey);
              }
            }
          }

          followersGained = convertedUsers.size;
          existingFollowers = preExistingUsers.size;
        }

        // Hydrate live thumbnails & captions for rules bound to specific posts
        const targetIds = Array.from(
          new Set(
            funnels
              .map((f) => f.target_media_id)
              .filter((id): id is string => Boolean(id && id !== "NEXT_POST" && isValidMetaId(id)))
          )
        ).slice(0, 20);

        if (targetIds.length > 0) {
          const creds = await getUserInstagramCredentials(user.id);
          if (creds?.accessToken) {
            const mediaMap = new Map<
              string,
              { id: string; mediaType?: string; thumbnailUrl?: string; caption?: string; permalink?: string }
            >();
            await Promise.allSettled(
              targetIds.map(async (mid) => {
                const url = `${getMetaGraphUrl(mid, creds.accessToken)}?fields=id,media_type,media_url,thumbnail_url,caption,permalink&access_token=${encodeURIComponent(
                  creds.accessToken
                )}`;
                const res = await fetch(url);
                const m = await res.json();
                if (res.ok && m?.id) {
                  const thumb =
                    m.media_type === "VIDEO" || m.media_type === "REELS"
                      ? m.thumbnail_url || m.media_url
                      : m.media_url || m.thumbnail_url;
                  mediaMap.set(String(mid), {
                    id: String(m.id),
                    mediaType: m.media_type,
                    thumbnailUrl: thumb || undefined,
                    caption: m.caption || undefined,
                    permalink: m.permalink || undefined,
                  });
                }
              })
            );
            funnels = funnels.map((f) =>
              f.target_media_id && mediaMap.has(String(f.target_media_id))
                ? { ...f, targetMedia: mediaMap.get(String(f.target_media_id)) }
                : f
            );
          }
        }
      }
    } catch (err) {
      console.warn("growth_funnels table read warning:", err);
    }

    return NextResponse.json({
      funnels,
      stats: { dmsSent, followersGained, followGateSent, existingFollowers },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to process growth funnel action.") },
      { status: 500 }
    );
  }
}

async function validateAttachmentsInput(
  attachments: unknown,
  legacyType?: string | null,
  legacyUrl?: string | null
): Promise<{ ok: true; list: FunnelAttachment[] } | { ok: false; error: string }> {
  const normalized = normalizeFunnelAttachments(attachments, legacyType, legacyUrl);
  for (const att of normalized) {
    if (!(await isSafePublicUrl(att.url))) {
      return { ok: false, error: "Invalid attachment URL. Only public HTTPS URLs are allowed." };
    }
  }
  return { ok: true, list: normalized };
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }
    const credentials = await getUserInstagramCredentials(user.id);
    const token = credentials?.pageAccessToken || credentials?.accessToken;
    const targetPageOrIgId = credentials?.pageId || credentials?.instagramUserId;

    if (!credentials || !token || !targetPageOrIgId) {
      return NextResponse.json(
        { error: "Meta credentials not configured. Please connect your Instagram account in Settings." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { action = "run_manual" } = body;

    if (action === "run_manual") {
      const {
        mediaId,
        keyword,
        excludedKeywords,
        publicReplyTemplate,
        publicReplyVariations,
        likeMatchingComments = true,
        requireFollow = true,
        followGateMessage,
        unlockedContentText,
        buttonLabel,
        buttonUrl,
        attachmentType,
        attachmentUrl,
        attachments,
      } = body;

      if (!keyword || !unlockedContentText) {
        return NextResponse.json(
          { error: "keyword and unlockedContentText are required." },
          { status: 400 }
        );
      }
      if (mediaId && String(mediaId).toLowerCase() !== "latest" && !isValidMetaId(mediaId)) {
        return NextResponse.json({ error: "Invalid mediaId format." }, { status: 400 });
      }
      const checkedAtts = await validateAttachmentsInput(attachments, attachmentType, attachmentUrl);
      if (!checkedAtts.ok) {
        return NextResponse.json({ error: checkedAtts.error }, { status: 400 });
      }
      if (buttonUrl && !(await isSafePublicUrl(buttonUrl))) {
        return NextResponse.json({ error: "Invalid buttonUrl. Only public HTTPS URLs are allowed." }, { status: 400 });
      }

      const supabase = await createClient();
      const skipCommentIds = new Set<string>();
      const { data: userFunnels } = await supabase
        .from("growth_funnels")
        .select("id")
        .eq("user_id", user.id);
      const funnelIds = (userFunnels || []).map((f: any) => f.id);
      if (funnelIds.length > 0) {
        const { data: loggedComments } = await supabase
          .from("funnel_logs")
          .select("comment_id")
          .in("funnel_id", funnelIds);
        for (const row of loggedComments || []) {
          if (row?.comment_id) skipCommentIds.add(String(row.comment_id));
        }
      }

      const results = await runCommentGrowthFunnel({
        mediaId,
        keyword,
        excludedKeywords,
        publicReplyTemplate,
        publicReplyVariations: Array.isArray(publicReplyVariations) ? publicReplyVariations : undefined,
        likeMatchingComments,
        requireFollow,
        followGateMessage,
        unlockedContentText,
        buttonLabel,
        buttonUrl,
        attachmentType: checkedAtts.list[0]?.type,
        attachmentUrl: checkedAtts.list[0]?.url,
        attachments: checkedAtts.list,
        skipCommentIds,
        pageId: targetPageOrIgId,
        instagramId: credentials.instagramUserId,
        accessToken: token,
      });

      return NextResponse.json({ success: true, ...results });
    }

    if (action === "save_rule") {
      const {
        keyword,
        excludedKeywords,
        publicReplyTemplate,
        publicReplyVariations,
        requireFollow = true,
        followGateMessage,
        unlockedContentText,
        buttonLabel,
        buttonUrl,
        attachmentType,
        attachmentUrl,
        attachments,
        targetMediaId,
        targetMediaCaption,
        targetMediaPermalink,
        funnelType = "keyword",
      } = body;

      if (!keyword || !unlockedContentText) {
        return NextResponse.json(
          { error: "Trigger keyword and DM message are required." },
          { status: 400 }
        );
      }
      const isAllowedTarget =
        !targetMediaId ||
        targetMediaId === "NEXT_POST" ||
        targetMediaId === "ALL_STORIES" ||
        targetMediaId === "STORY_MENTION" ||
        isValidMetaId(targetMediaId);
      if (!isAllowedTarget) {
        return NextResponse.json({ error: "Invalid targetMediaId format." }, { status: 400 });
      }
      const checkedAtts = await validateAttachmentsInput(attachments, attachmentType, attachmentUrl);
      if (!checkedAtts.ok) {
        return NextResponse.json({ error: checkedAtts.error }, { status: 400 });
      }
      if (buttonUrl && !(await isSafePublicUrl(buttonUrl))) {
        return NextResponse.json({ error: "Invalid buttonUrl. Only public HTTPS URLs are allowed." }, { status: 400 });
      }

      const cleanVariations = Array.isArray(publicReplyVariations)
        ? publicReplyVariations.map((v: any) => String(v || "").trim()).filter(Boolean).slice(0, 3)
        : [];

      const supabase = await createClient();
      const insertData: any = {
        user_id: user.id,
        instagram_account_id: credentials.instagramUserId,
        keyword: keyword.trim().toUpperCase(),
        excluded_keywords: excludedKeywords ? String(excludedKeywords).trim() : null,
        public_reply_template: cleanVariations[0] || publicReplyTemplate || null,
        public_reply_variations: cleanVariations,
        require_follow: requireFollow,
        follow_gate_message: followGateMessage,
        unlocked_content_text: unlockedContentText,
        button_label: buttonLabel ? String(buttonLabel).trim().slice(0, 20) : null,
        button_url: buttonUrl ? String(buttonUrl).trim() : null,
        attachment_type: checkedAtts.list[0]?.type || null,
        attachment_url: checkedAtts.list[0]?.url || null,
        attachments: checkedAtts.list,
        target_media_id:
          targetMediaId === "ALL_STORIES" || targetMediaId === "STORY_MENTION"
            ? targetMediaId
            : targetMediaId || null,
        target_media_caption: targetMediaCaption || null,
        target_media_permalink: targetMediaPermalink || null,
        funnel_type:
          funnelType ||
          (targetMediaId === "STORY_MENTION"
            ? "story_mention"
            : targetMediaId === "ALL_STORIES"
              ? "story_reply"
              : targetMediaId
                ? "wishlink"
                : "keyword"),
        is_active: true,
      };

      const { data, error } = await supabase
        .from("growth_funnels")
        .insert(insertData)
        .select()
        .single();

      if (error || !data) {
        return NextResponse.json(
          { error: sanitizeErrorMessage(error, "Failed to save automation rule to database.") },
          { status: 500 }
        );
      }

      return NextResponse.json({ success: true, rule: data });
    }

    if (action === "update_rule") {
      const {
        ruleId,
        keyword,
        excludedKeywords,
        publicReplyTemplate,
        publicReplyVariations,
        requireFollow = true,
        followGateMessage,
        unlockedContentText,
        buttonLabel,
        buttonUrl,
        attachmentType,
        attachmentUrl,
        attachments,
        targetMediaId,
        targetMediaCaption,
        targetMediaPermalink,
        funnelType = "keyword",
      } = body;

      if (!ruleId || typeof ruleId !== "string") {
        return NextResponse.json({ error: "ruleId is required." }, { status: 400 });
      }
      if (!keyword || !unlockedContentText) {
        return NextResponse.json(
          { error: "Trigger keyword and DM message are required." },
          { status: 400 }
        );
      }
      const isAllowedTarget =
        !targetMediaId ||
        targetMediaId === "NEXT_POST" ||
        targetMediaId === "ALL_STORIES" ||
        targetMediaId === "STORY_MENTION" ||
        isValidMetaId(targetMediaId);
      if (!isAllowedTarget) {
        return NextResponse.json({ error: "Invalid targetMediaId format." }, { status: 400 });
      }
      const checkedAtts = await validateAttachmentsInput(attachments, attachmentType, attachmentUrl);
      if (!checkedAtts.ok) {
        return NextResponse.json({ error: checkedAtts.error }, { status: 400 });
      }
      if (buttonUrl && !(await isSafePublicUrl(buttonUrl))) {
        return NextResponse.json({ error: "Invalid buttonUrl. Only public HTTPS URLs are allowed." }, { status: 400 });
      }

      const cleanVariations = Array.isArray(publicReplyVariations)
        ? publicReplyVariations.map((v: any) => String(v || "").trim()).filter(Boolean).slice(0, 3)
        : [];

      const supabase = await createClient();
      const { data: existingRule } = await supabase
        .from("growth_funnels")
        .select("attachment_type, attachment_url, attachments")
        .eq("id", ruleId)
        .eq("user_id", user.id)
        .maybeSingle();

      const updateData: any = {
        keyword: keyword.trim().toUpperCase(),
        excluded_keywords: excludedKeywords ? String(excludedKeywords).trim() : null,
        public_reply_template: cleanVariations[0] || publicReplyTemplate || null,
        public_reply_variations: cleanVariations,
        require_follow: requireFollow,
        follow_gate_message: followGateMessage,
        unlocked_content_text: unlockedContentText,
        button_label: buttonLabel ? String(buttonLabel).trim().slice(0, 20) : null,
        button_url: buttonUrl ? String(buttonUrl).trim() : null,
        attachment_type: checkedAtts.list[0]?.type || null,
        attachment_url: checkedAtts.list[0]?.url || null,
        attachments: checkedAtts.list,
        target_media_id:
          targetMediaId === "ALL_STORIES" || targetMediaId === "STORY_MENTION"
            ? targetMediaId
            : targetMediaId || null,
        target_media_caption: targetMediaCaption || null,
        target_media_permalink: targetMediaPermalink || null,
        funnel_type:
          funnelType ||
          (targetMediaId === "STORY_MENTION"
            ? "story_mention"
            : targetMediaId === "ALL_STORIES"
              ? "story_reply"
              : targetMediaId
                ? "wishlink"
                : "keyword"),
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from("growth_funnels")
        .update(updateData)
        .eq("id", ruleId)
        .eq("user_id", user.id)
        .select()
        .single();

      if (error || !data) {
        return NextResponse.json(
          { error: sanitizeErrorMessage(error, "Failed to update automation rule.") },
          { status: 500 }
        );
      }

      // Clean up any PDF/assets removed from this rule if no other rule uses them
      if (existingRule) {
        const nextUrlSet = new Set(checkedAtts.list.map((a) => a.url));
        const removedUrls = collectFunnelUrls(existingRule).filter((u) => !nextUrlSet.has(u));
        await cleanupUnreferencedRuleAssets(supabase, user.id, removedUrls, ruleId);
      }

      return NextResponse.json({ success: true, rule: data });
    }

    if (action === "toggle_rule") {
      const { ruleId, isActive } = body;
      if (!ruleId || typeof ruleId !== "string" || typeof isActive !== "boolean") {
        return NextResponse.json({ error: "ruleId and boolean isActive are required." }, { status: 400 });
      }
      const supabase = await createClient();
      const { error } = await supabase
        .from("growth_funnels")
        .update({ is_active: isActive, updated_at: new Date().toISOString() })
        .eq("id", ruleId)
        .eq("user_id", user.id);

      if (error) {
        return NextResponse.json(
          { error: sanitizeErrorMessage(error, "Failed to update automation state.") },
          { status: 500 }
        );
      }
      return NextResponse.json({ success: true, ruleId, isActive });
    }

    if (action === "delete_rule") {
      const { ruleId } = body;
      if (!ruleId || typeof ruleId !== "string") {
        return NextResponse.json({ error: "ruleId is required." }, { status: 400 });
      }
      if (ruleId.startsWith("default-")) {
        return NextResponse.json(
          { error: "Built-in starter templates cannot be deleted." },
          { status: 400 }
        );
      }

      const supabase = await createClient();
      const { data: existingRule } = await supabase
        .from("growth_funnels")
        .select("attachment_type, attachment_url, attachments")
        .eq("id", ruleId)
        .eq("user_id", user.id)
        .maybeSingle();

      const { error } = await supabase
        .from("growth_funnels")
        .delete()
        .eq("id", ruleId)
        .eq("user_id", user.id);

      if (error) {
        return NextResponse.json(
          { error: sanitizeErrorMessage(error, "Failed to delete automation rule.") },
          { status: 500 }
        );
      }

      if (existingRule) {
        await cleanupUnreferencedRuleAssets(
          supabase,
          user.id,
          collectFunnelUrls(existingRule),
          ruleId
        );
      }

      return NextResponse.json({ success: true, deletedId: ruleId });
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (err: any) {
    console.error("[Growth Funnel API Error]:", err);
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to process growth funnel action.") },
      { status: 500 }
    );
  }
}
