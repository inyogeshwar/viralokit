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

    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("growth_funnels")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (data && data.length > 0) funnels = data;
    } catch (err) {
      console.warn("growth_funnels table read warning:", err);
    }

    // Default smart funnels if none in DB
    if (funnels.length === 0) {
      funnels = [
        {
          id: "default-link",
          keyword: "link",
          funnel_type: "keyword",
          public_reply_template: "Sent you the link in DM! 📩 Check your inbox @{username}!",
          require_follow: true,
          follow_gate_message: "Hey @{username}! 👋 Follow our account first to unlock this link! Once followed, reply 'DONE' 🚀",
          unlocked_content_text: "Here is your exclusive link: https://viralokit.vercel.app 🚀 Enjoy!",
          is_active: true,
          created_at: new Date().toISOString(),
        },
        {
          id: "default-guide",
          keyword: "guide",
          funnel_type: "keyword",
          public_reply_template: "I just sent the guide to your DM @{username}! 🎁",
          require_follow: true,
          follow_gate_message: "Hey @{username}! 👋 Follow our account first to unlock the free guide! Once followed, reply 'DONE' 🎁",
          unlocked_content_text: "Here is your guide: https://viralokit.vercel.app 🚀 Enjoy!",
          is_active: true,
          created_at: new Date().toISOString(),
        },
      ];
    }

    return NextResponse.json({ funnels });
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
        publicReplyTemplate,
        likeMatchingComments = true,
        requireFollow = true,
        followGateMessage,
        unlockedContentText,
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

      const results = await runCommentGrowthFunnel({
        mediaId,
        keyword,
        publicReplyTemplate,
        likeMatchingComments,
        requireFollow,
        followGateMessage,
        unlockedContentText,
        attachmentType,
        attachmentUrl,
        pageId: targetPageOrIgId,
        instagramId: credentials.instagramUserId,
        accessToken: token,
      });

      return NextResponse.json({ success: true, ...results });
    }

    if (action === "save_rule") {
      const {
        keyword,
        publicReplyTemplate,
        requireFollow = true,
        followGateMessage,
        unlockedContentText,
        attachmentType,
        attachmentUrl,
        targetMediaId,
        targetMediaCaption,
        targetMediaPermalink,
        funnelType = "keyword",
      } = body;

      if (!keyword || !unlockedContentText) {
        return NextResponse.json(
          { error: "Trigger keyword and unlocked content are required." },
          { status: 400 }
        );
      }
      if (targetMediaId && !isValidMetaId(targetMediaId)) {
        return NextResponse.json({ error: "Invalid targetMediaId format." }, { status: 400 });
      }
      if (attachmentUrl && !(await isSafePublicUrl(attachmentUrl))) {
        return NextResponse.json({ error: "Invalid attachmentUrl. Only public HTTPS URLs are allowed." }, { status: 400 });
      }

      const supabase = await createClient();
      const insertData: any = {
        user_id: user.id,
        instagram_account_id: credentials.instagramUserId,
        keyword: keyword.trim().toUpperCase(),
        public_reply_template: publicReplyTemplate,
        require_follow: requireFollow,
        follow_gate_message: followGateMessage,
        unlocked_content_text: unlockedContentText,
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
