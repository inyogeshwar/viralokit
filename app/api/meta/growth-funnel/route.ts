import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getUserInstagramCredentials } from "@/lib/meta/user-account";
import { runCommentGrowthFunnel } from "@/lib/meta/funnel";
import { createClient } from "@/lib/supabase/server";
import { isSafePublicUrl, isValidMetaId, sanitizeErrorMessage } from "@/lib/security/sanitize";

export const dynamic = "force-dynamic";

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

    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("growth_funnels")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (data && data.length > 0) {
        funnels = data;
        const funnelIds = data.map((f: any) => f.id);
        const { data: logs } = await supabase
          .from("funnel_logs")
          .select("funnel_id, status, is_follower")
          .in("funnel_id", funnelIds);
        if (logs && logs.length > 0) {
          for (const entry of logs) {
            if (entry.status === "UNLOCKED_CONTENT_SENT" || entry.status === "FOLLOW_GATE_SENT") {
              dmsSent++;
            }
            if (entry.is_follower) followersGained++;
            if (entry.status === "FOLLOW_GATE_SENT") followGateSent++;
          }
        }
      }
    } catch (err) {
      console.warn("growth_funnels table read warning:", err);
    }

    return NextResponse.json({
      funnels,
      stats: { dmsSent, followersGained, followGateSent },
    });
  } catch (err: any) {
    return NextResponse.json({ error: sanitizeErrorMessage(err, "Failed to process growth funnel action.") }, { status: 500 });
  }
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
      if (attachmentUrl && !(await isSafePublicUrl(attachmentUrl))) {
        return NextResponse.json({ error: "Invalid attachmentUrl. Only public HTTPS URLs are allowed." }, { status: 400 });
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
        attachmentType,
        attachmentUrl,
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
      if (targetMediaId && targetMediaId !== "NEXT_POST" && !isValidMetaId(targetMediaId)) {
        return NextResponse.json({ error: "Invalid targetMediaId format." }, { status: 400 });
      }
      if (attachmentUrl && !(await isSafePublicUrl(attachmentUrl))) {
        return NextResponse.json({ error: "Invalid attachmentUrl. Only public HTTPS URLs are allowed." }, { status: 400 });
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
        attachment_type: attachmentType || null,
        attachment_url: attachmentUrl || null,
        target_media_id: targetMediaId || null,
        target_media_caption: targetMediaCaption || null,
        target_media_permalink: targetMediaPermalink || null,
        funnel_type: funnelType || (targetMediaId ? "wishlink" : "keyword"),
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
      if (targetMediaId && targetMediaId !== "NEXT_POST" && !isValidMetaId(targetMediaId)) {
        return NextResponse.json({ error: "Invalid targetMediaId format." }, { status: 400 });
      }
      if (attachmentUrl && !(await isSafePublicUrl(attachmentUrl))) {
        return NextResponse.json({ error: "Invalid attachmentUrl. Only public HTTPS URLs are allowed." }, { status: 400 });
      }
      if (buttonUrl && !(await isSafePublicUrl(buttonUrl))) {
        return NextResponse.json({ error: "Invalid buttonUrl. Only public HTTPS URLs are allowed." }, { status: 400 });
      }

      const cleanVariations = Array.isArray(publicReplyVariations)
        ? publicReplyVariations.map((v: any) => String(v || "").trim()).filter(Boolean).slice(0, 3)
        : [];

      const supabase = await createClient();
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
        attachment_type: attachmentType || null,
        attachment_url: attachmentUrl || null,
        target_media_id: targetMediaId || null,
        target_media_caption: targetMediaCaption || null,
        target_media_permalink: targetMediaPermalink || null,
        funnel_type: funnelType || (targetMediaId ? "wishlink" : "keyword"),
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
