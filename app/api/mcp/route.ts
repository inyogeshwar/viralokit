import { NextResponse } from "next/server";
import { getCredentialsByMcpApiKey, UserMetaCredentials } from "@/lib/meta/user-account";
import { INSTAGRAM_DATA_FIELDS } from "@/lib/mcp/windsor-instagram";
import {
  fetchAccountAnalytics,
  fetchRecentMedia,
  fetchMediaInsights,
} from "@/lib/meta/insights";
import {
  publishSingleImage,
  publishCarousel,
  publishReel,
  publishStory,
} from "@/lib/meta/publishing";
import {
  getConversations,
  getConversationMessages,
  sendInstagramDM,
  sendButtonTemplate,
  manageIceBreakers,
  managePersistentMenu,
} from "@/lib/meta/messaging";
import {
  getMediaComments,
  replyToComment,
  setInstagramCommentsEnabled,
  getTagsAndMentions,
} from "@/lib/meta/interactions";
import { runCommentGrowthFunnel } from "@/lib/meta/funnel";
import {
  discoverBusinessProfile,
  getContentPublishingLimit,
  moderateComment,
  searchHashtag,
  getHashtagTopMedia,
} from "@/lib/meta/discovery";
import { publishThreadsPost, getThreadsPosts, replyToThreadsPost } from "@/lib/meta/threads";
import {
  publishFacebookPost,
  publishFacebookPhoto,
  updateFacebookPost,
  updatePostAiDisclosure,
} from "@/lib/meta/facebook";
import { generateCaptionWithAi } from "@/lib/ai/caption-generator";
import { lintInstagramCaption } from "@/lib/ai/caption-linter";
import { createServiceRoleClient } from "@/lib/supabase/server";
import {
  isSafePublicUrl,
  isValidMetaId,
  isValidMetaUsername,
  sanitizeErrorMessage,
} from "@/lib/security/sanitize";
import { getClientIp, RATE_LIMIT_TIERS, rateLimiter } from "@/lib/security/rate-limit";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const dynamic = "force-dynamic";

interface McpToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, any>;
}

const MCP_TOOLS: McpToolDef[] = [
  {
    name: "get_instagram_data_fields",
    description: "List Windsor-style normalized Instagram analytics metrics and dimensions supported by ViraloKit.",
    inputSchema: {
      type: "object",
      properties: {
        scope: {
          type: "string",
          enum: ["all", "user_info", "account_insights", "media_info", "media_insights", "public_profile"],
        },
      },
    },
  },
  {
    name: "get_instagram_account_insights",
    description: "Fetch live Instagram profile metrics and 28-day account insights (followers, reach, views, interactions).",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "list_instagram_media",
    description: "List recent published Instagram posts, reels, and carousels with captions, likes, comments, and permalinks.",
    inputSchema: {
      type: "object",
      properties: { limit: { type: "number", minimum: 1, maximum: 50, default: 12 } },
    },
  },
  {
    name: "get_instagram_media_insights",
    description: "Fetch detailed reach, views, saves, likes, comments, and total interactions for a specific post or reel ID.",
    inputSchema: {
      type: "object",
      required: ["mediaId"],
      properties: { mediaId: { type: "string" } },
    },
  },
  {
    name: "publish_instagram_photo",
    description: "Publish a single public HTTPS image with caption to the connected Instagram account.",
    inputSchema: {
      type: "object",
      required: ["imageUrl"],
      properties: {
        imageUrl: { type: "string" },
        caption: { type: "string" },
        locationId: { type: "string", description: "Optional numeric Facebook Place ID for location tagging." },
        isAiGenerated: { type: "boolean", description: "Optional Meta v27.0 AI self-disclosure label." },
      },
    },
  },
  {
    name: "publish_instagram_carousel",
    description: "Publish a 2-10 slide carousel album to Instagram from public HTTPS image URLs.",
    inputSchema: {
      type: "object",
      required: ["imageUrls"],
      properties: {
        imageUrls: { type: "array", items: { type: "string" }, minItems: 2, maxItems: 10 },
        caption: { type: "string" },
        locationId: { type: "string", description: "Optional numeric Facebook Place ID for location tagging." },
        isAiGenerated: { type: "boolean", description: "Optional Meta v27.0 AI self-disclosure label." },
      },
    },
  },
  {
    name: "publish_instagram_reel",
    description: "Publish an Instagram Reel from a public HTTPS MP4/MOV video URL.",
    inputSchema: {
      type: "object",
      required: ["videoUrl"],
      properties: {
        videoUrl: { type: "string" },
        caption: { type: "string" },
        locationId: { type: "string", description: "Optional numeric Facebook Place ID for location tagging." },
        isAiGenerated: { type: "boolean", description: "Optional Meta v27.0 AI self-disclosure label." },
      },
    },
  },
  {
    name: "publish_instagram_story",
    description: "Publish an Instagram Story image or video from a public HTTPS media URL.",
    inputSchema: {
      type: "object",
      required: ["mediaUrl"],
      properties: { mediaUrl: { type: "string" }, isVideo: { type: "boolean" } },
    },
  },
  {
    name: "list_growth_funnels",
    description: "List all Auto-DM comment-to-DM funnel rules configured by the user along with trigger counts.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "create_growth_funnel",
    description: "Create a new Auto-DM comment funnel rule with optional follow-gate, rotating comment replies, and URL CTA button.",
    inputSchema: {
      type: "object",
      required: ["keyword", "dmText"],
      properties: {
        keyword: { type: "string" },
        dmText: { type: "string" },
        buttonLabel: { type: "string" },
        buttonUrl: { type: "string" },
        requireFollow: { type: "boolean" },
        publicReply: { type: "string" },
        excludedKeywords: { type: "string" },
        targetMediaId: { type: "string" },
      },
    },
  },
  {
    name: "delete_growth_funnel",
    description: "Delete a saved Auto-DM funnel rule by ID.",
    inputSchema: {
      type: "object",
      required: ["ruleId"],
      properties: { ruleId: { type: "string" } },
    },
  },
  {
    name: "run_growth_funnel",
    description: "Scan comments on a post ('latest' or mediaId) and execute a Follow-to-Unlock DM funnel.",
    inputSchema: {
      type: "object",
      required: ["keyword", "dmText"],
      properties: {
        mediaId: { type: "string" },
        keyword: { type: "string" },
        dmText: { type: "string" },
        buttonLabel: { type: "string" },
        buttonUrl: { type: "string" },
        requireFollow: { type: "boolean" },
        publicReply: { type: "string" },
      },
    },
  },
  {
    name: "list_instagram_conversations",
    description: "List recent Instagram Direct Message conversations for this account.",
    inputSchema: {
      type: "object",
      properties: { limit: { type: "number", minimum: 1, maximum: 25, default: 10 } },
    },
  },
  {
    name: "send_instagram_dm",
    description: "Send an Instagram DM (plain text or clickable URL button template) to a recipient IGSID.",
    inputSchema: {
      type: "object",
      required: ["recipientId", "messageText"],
      properties: {
        recipientId: { type: "string" },
        messageText: { type: "string" },
        buttonLabel: { type: "string" },
        buttonUrl: { type: "string" },
      },
    },
  },
  {
    name: "reply_to_comment",
    description: "Reply publicly to a specific Instagram comment ID.",
    inputSchema: {
      type: "object",
      required: ["commentId", "message"],
      properties: { commentId: { type: "string" }, message: { type: "string" } },
    },
  },
  {
    name: "moderate_comment",
    description: "Hide, unhide, or delete an Instagram comment by commentId.",
    inputSchema: {
      type: "object",
      required: ["commentId", "action"],
      properties: {
        commentId: { type: "string" },
        action: { type: "string", enum: ["hide", "unhide", "delete"] },
      },
    },
  },
  {
    name: "manage_ice_breakers",
    description: "Get, set, or delete Instagram DM Ice Breaker starter prompts.",
    inputSchema: {
      type: "object",
      required: ["action"],
      properties: {
        action: { type: "string", enum: ["get", "set", "delete"] },
        iceBreakers: {
          type: "array",
          items: {
            type: "object",
            required: ["question"],
            properties: { question: { type: "string" }, payload: { type: "string" } },
          },
        },
      },
    },
  },
  {
    name: "manage_persistent_menu",
    description: "Get, set, or delete the Instagram Persistent DM Menu links.",
    inputSchema: {
      type: "object",
      required: ["action"],
      properties: {
        action: { type: "string", enum: ["get", "set", "delete"] },
        menuItems: {
          type: "array",
          items: {
            type: "object",
            required: ["title", "type"],
            properties: {
              title: { type: "string" },
              type: { type: "string", enum: ["web_url", "postback"] },
              url: { type: "string" },
              payload: { type: "string" },
            },
          },
        },
      },
    },
  },
  {
    name: "discover_business_profile",
    description: "Inspect any public Instagram Business or Creator account metrics and recent posts.",
    inputSchema: {
      type: "object",
      required: ["username"],
      properties: { username: { type: "string" } },
    },
  },
  {
    name: "search_instagram_hashtag",
    description: "Search an Instagram hashtag and return top performing media posts.",
    inputSchema: {
      type: "object",
      required: ["query"],
      properties: { query: { type: "string" }, limit: { type: "number", default: 10 } },
    },
  },
  {
    name: "get_content_publishing_limit",
    description: "Check remaining 24-hour Meta Content Publishing API quota for this account.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "publish_threads_post",
    description: "Publish a text or image post to the user's connected Threads account.",
    inputSchema: {
      type: "object",
      required: ["text"],
      properties: { text: { type: "string" }, imageUrl: { type: "string" } },
    },
  },
  {
    name: "publish_facebook_post",
    description: "Publish a text/link status or photo post to the user's connected Facebook Page.",
    inputSchema: {
      type: "object",
      required: ["message"],
      properties: {
        message: { type: "string" },
        link: { type: "string" },
        photoUrl: { type: "string" },
      },
    },
  },
  {
    name: "list_threads_posts",
    description: "List recent Threads posts published on the user's connected Threads profile.",
    inputSchema: {
      type: "object",
      properties: { limit: { type: "number", default: 10 } },
    },
  },
  {
    name: "rewrite_instagram_caption",
    description:
      "Draft, rewrite, shorten, add a CTA, or add hashtags to an Instagram caption with AI. Instagram does not allow a caption edit after publishing, so run this before publish_instagram_* and show the result to the user first.",
    inputSchema: {
      type: "object",
      properties: {
        currentCaption: { type: "string", description: "Existing caption or draft to improve." },
        context: { type: "string", description: "What the post is about, product, or audience." },
        imageUrl: { type: "string", description: "Optional public HTTPS image URL for vision-based captions." },
        tone: {
          type: "string",
          enum: ["Creator", "Aesthetic", "Casual", "Minimal", "Professional", "Hinglish", "Hindi", "English"],
          default: "Creator",
        },
        action: {
          type: "string",
          enum: ["generate", "improve", "shorten", "add_cta", "add_hashtags"],
          default: "improve",
        },
      },
    },
  },
  {
    name: "lint_instagram_caption",
    description:
      "Check a caption against the 125-character feed window, hashtag limits, hook score, and AI-sounding words before publishing.",
    inputSchema: {
      type: "object",
      required: ["caption"],
      properties: { caption: { type: "string" } },
    },
  },
  {
    name: "set_instagram_comments_enabled",
    description:
      "Turn comments on or off for one published post or reel. This is the only media field Meta allows you to update after publishing.",
    inputSchema: {
      type: "object",
      required: ["mediaId", "enabled"],
      properties: { mediaId: { type: "string" }, enabled: { type: "boolean" } },
    },
  },
  {
    name: "list_instagram_comments",
    description: "List comments on a post or reel, with comment IDs you can use for replies or moderation.",
    inputSchema: {
      type: "object",
      required: ["mediaId"],
      properties: { mediaId: { type: "string" }, limit: { type: "number", default: 25 } },
    },
  },
  {
    name: "get_instagram_tags_and_mentions",
    description: "List posts where the connected account is tagged or @mentioned.",
    inputSchema: {
      type: "object",
      properties: { limit: { type: "number", default: 15 } },
    },
  },
  {
    name: "get_conversation_messages",
    description: "Read the messages inside one Instagram DM conversation.",
    inputSchema: {
      type: "object",
      required: ["conversationId"],
      properties: { conversationId: { type: "string" }, limit: { type: "number", default: 15 } },
    },
  },
  {
    name: "reply_to_threads_post",
    description: "Reply to an existing Threads post from the connected Threads account.",
    inputSchema: {
      type: "object",
      required: ["threadId", "text"],
      properties: { threadId: { type: "string" }, text: { type: "string" } },
    },
  },
  {
    name: "update_facebook_post",
    description:
      "Edit the message (caption) of an existing Facebook Page post. Facebook allows this; Instagram does not allow caption edits after publishing.",
    inputSchema: {
      type: "object",
      required: ["postId", "message"],
      properties: { postId: { type: "string" }, message: { type: "string" } },
    },
  },
  {
    name: "update_post_ai_disclosure",
    description:
      "Add or remove the Made-With-AI self-disclosure label (is_ai_generated) on a Facebook Page post (Graph API v27.0+).",
    inputSchema: {
      type: "object",
      required: ["postId", "isAiGenerated"],
      properties: {
        postId: { type: "string" },
        isAiGenerated: { type: "boolean" },
      },
    },
  },
];

function extractBearerKey(request: Request): string | null {
  const auth = request.headers.get("authorization");
  if (auth && auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return request.headers.get("x-mcp-api-key")?.trim() || null;
}

async function assertPublicUrl(url: string, label: string) {
  if (!url || !(await isSafePublicUrl(url))) {
    throw new Error(`Invalid ${label}: only public HTTPS URLs are permitted.`);
  }
}

async function executeMcpTool(
  name: string,
  args: Record<string, any>,
  credentials: UserMetaCredentials
): Promise<any> {
  const dmToken = credentials.pageAccessToken || credentials.accessToken;
  const dmPageId = credentials.pageId || credentials.instagramUserId;

  switch (name) {
    case "get_instagram_data_fields": {
      const scope = args.scope || "all";
      const fields =
        scope === "all"
          ? INSTAGRAM_DATA_FIELDS
          : INSTAGRAM_DATA_FIELDS.filter((f) => f.scope === scope);
      return { count: fields.length, fields };
    }
    case "get_instagram_account_insights":
      return await fetchAccountAnalytics(credentials.instagramUserId, credentials.accessToken);
    case "list_instagram_media": {
      const limit = Math.min(Math.max(Number(args.limit) || 12, 1), 50);
      return await fetchRecentMedia(limit, credentials.instagramUserId, credentials.accessToken);
    }
    case "get_instagram_media_insights": {
      const mediaId = String(args.mediaId || "");
      if (!isValidMetaId(mediaId)) throw new Error("Invalid mediaId");
      return await fetchMediaInsights(mediaId, credentials.accessToken);
    }
    case "publish_instagram_photo": {
      await assertPublicUrl(String(args.imageUrl || ""), "imageUrl");
      const locationId = args.locationId && /^\d+$/.test(String(args.locationId)) ? String(args.locationId) : undefined;
      return await publishSingleImage(
        String(args.imageUrl),
        String(args.caption || ""),
        credentials.instagramUserId,
        credentials.accessToken,
        locationId,
        Boolean(args.isAiGenerated)
      );
    }
    case "publish_instagram_carousel": {
      const urls: string[] = Array.isArray(args.imageUrls) ? args.imageUrls.map(String) : [];
      for (const u of urls) await assertPublicUrl(u, "imageUrl");
      const locationId = args.locationId && /^\d+$/.test(String(args.locationId)) ? String(args.locationId) : undefined;
      return await publishCarousel(
        urls,
        String(args.caption || ""),
        credentials.instagramUserId,
        credentials.accessToken,
        locationId,
        Boolean(args.isAiGenerated)
      );
    }
    case "publish_instagram_reel": {
      await assertPublicUrl(String(args.videoUrl || ""), "videoUrl");
      const locationId = args.locationId && /^\d+$/.test(String(args.locationId)) ? String(args.locationId) : undefined;
      return await publishReel(
        String(args.videoUrl),
        String(args.caption || ""),
        credentials.instagramUserId,
        credentials.accessToken,
        locationId,
        Boolean(args.isAiGenerated)
      );
    }
    case "publish_instagram_story": {
      await assertPublicUrl(String(args.mediaUrl || ""), "mediaUrl");
      return await publishStory(
        String(args.mediaUrl),
        Boolean(args.isVideo),
        credentials.instagramUserId,
        credentials.accessToken
      );
    }
    case "list_growth_funnels": {
      if (!credentials.userId) throw new Error("Missing user context");
      const supabase = createServiceRoleClient();
      const { data, error } = await supabase
        .from("growth_funnels")
        .select("*")
        .eq("user_id", credentials.userId)
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return { funnels: data || [] };
    }
    case "create_growth_funnel": {
      if (!credentials.userId) throw new Error("Missing user context");
      const keyword = String(args.keyword || "").trim().toUpperCase();
      const dmText = String(args.dmText || "").trim();
      if (!keyword || !dmText) {
        throw new Error("keyword and dmText are required.");
      }
      if (args.buttonUrl) await assertPublicUrl(String(args.buttonUrl), "buttonUrl");
      if (args.targetMediaId && args.targetMediaId !== "NEXT_POST" && !isValidMetaId(String(args.targetMediaId))) {
        throw new Error("Invalid targetMediaId");
      }
      const supabase = createServiceRoleClient();
      const { data, error } = await supabase
        .from("growth_funnels")
        .insert({
          user_id: credentials.userId,
          instagram_account_id: credentials.instagramUserId,
          keyword,
          excluded_keywords: args.excludedKeywords ? String(args.excludedKeywords).trim() : null,
          public_reply_template: args.publicReply ? String(args.publicReply) : null,
          require_follow: args.requireFollow !== false,
          unlocked_content_text: dmText,
          button_label: args.buttonLabel ? String(args.buttonLabel).slice(0, 20) : null,
          button_url: args.buttonUrl ? String(args.buttonUrl) : null,
          target_media_id: args.targetMediaId ? String(args.targetMediaId) : null,
          funnel_type: args.targetMediaId ? "wishlink" : "keyword",
          is_active: true,
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return { success: true, rule: data };
    }
    case "delete_growth_funnel": {
      if (!credentials.userId) throw new Error("Missing user context");
      const ruleId = String(args.ruleId || "").trim();
      if (!UUID_REGEX.test(ruleId)) throw new Error("Invalid ruleId format");
      const supabase = createServiceRoleClient();
      const { data, error } = await supabase
        .from("growth_funnels")
        .delete()
        .eq("id", ruleId)
        .eq("user_id", credentials.userId)
        .select("id");
      if (error) throw new Error(error.message);
      if (!data || data.length === 0) {
        throw new Error("Automation rule not found or not owned by this user.");
      }
      return { success: true, deletedId: ruleId };
    }
    case "run_growth_funnel": {
      const keyword = String(args.keyword || "").trim();
      const dmText = String(args.dmText || "").trim();
      if (!keyword || !dmText) {
        throw new Error("keyword and dmText are required.");
      }
      const mediaId = args.mediaId ? String(args.mediaId).trim() : "latest";
      if (mediaId.toLowerCase() !== "latest" && !isValidMetaId(mediaId)) {
        throw new Error("Invalid mediaId");
      }
      if (args.buttonUrl) await assertPublicUrl(String(args.buttonUrl), "buttonUrl");
      return await runCommentGrowthFunnel({
        mediaId,
        keyword,
        publicReplyTemplate: args.publicReply ? String(args.publicReply) : undefined,
        requireFollow: args.requireFollow !== false,
        unlockedContentText: dmText,
        buttonLabel: args.buttonLabel ? String(args.buttonLabel) : undefined,
        buttonUrl: args.buttonUrl ? String(args.buttonUrl) : undefined,
        pageId: dmPageId,
        instagramId: credentials.instagramUserId,
        accessToken: dmToken,
      });
    }
    case "list_instagram_conversations":
      return await getConversations({
        limit: Math.min(Number(args.limit) || 10, 25),
        pageId: dmPageId,
        accessToken: dmToken,
      });
    case "send_instagram_dm": {
      const recipientId = String(args.recipientId || "");
      if (!isValidMetaId(recipientId)) throw new Error("Invalid recipientId");
      if (args.buttonLabel && args.buttonUrl) {
        await assertPublicUrl(String(args.buttonUrl), "buttonUrl");
        return await sendButtonTemplate({
          recipientId,
          text: String(args.messageText || ""),
          buttons: [{ type: "web_url", title: String(args.buttonLabel), url: String(args.buttonUrl) }],
          pageId: dmPageId,
          accessToken: dmToken,
        });
      }
      return await sendInstagramDM({
        recipientId,
        messageText: String(args.messageText || ""),
        pageId: dmPageId,
        accessToken: dmToken,
      });
    }
    case "reply_to_comment": {
      const commentId = String(args.commentId || "");
      const message = String(args.message || "").trim();
      if (!isValidMetaId(commentId)) throw new Error("Invalid commentId");
      if (!message) throw new Error("message is required");
      return await replyToComment(commentId, message, dmToken);
    }
    case "moderate_comment": {
      const commentId = String(args.commentId || "");
      const action = String(args.action || "");
      if (!isValidMetaId(commentId)) throw new Error("Invalid commentId");
      if (action !== "hide" && action !== "unhide" && action !== "delete") {
        throw new Error("Invalid action: must be hide, unhide, or delete.");
      }
      return await moderateComment(credentials, commentId, action);
    }
    case "manage_ice_breakers": {
      const action = String(args.action || "");
      if (action !== "get" && action !== "set" && action !== "delete") {
        throw new Error("Invalid action: must be get, set, or delete.");
      }
      if (action === "set" && (!Array.isArray(args.iceBreakers) || args.iceBreakers.length === 0)) {
        throw new Error("iceBreakers array is required for action 'set'.");
      }
      return await manageIceBreakers({
        action,
        iceBreakers: args.iceBreakers,
        pageId: dmPageId,
        accessToken: dmToken,
      });
    }
    case "manage_persistent_menu": {
      const action = String(args.action || "");
      if (action !== "get" && action !== "set" && action !== "delete") {
        throw new Error("Invalid action: must be get, set, or delete.");
      }
      if (action === "set") {
        if (!Array.isArray(args.menuItems) || args.menuItems.length === 0) {
          throw new Error("menuItems array is required for action 'set'.");
        }
        for (const item of args.menuItems) {
          if (item?.type === "web_url" || item?.url) {
            await assertPublicUrl(String(item?.url || ""), "menuItems[].url");
          }
        }
      }
      return await managePersistentMenu({
        action,
        menuItems: args.menuItems,
        pageId: dmPageId,
        accessToken: dmToken,
      });
    }
    case "discover_business_profile": {
      const username = String(args.username || "").trim();
      if (!isValidMetaUsername(username)) {
        throw new Error("Invalid Instagram username.");
      }
      return await discoverBusinessProfile(credentials, username);
    }
    case "search_instagram_hashtag": {
      const cleanQuery = String(args.query || "").replace(/^#/, "").trim();
      if (!cleanQuery || /[/?&#\s]/.test(cleanQuery)) {
        throw new Error("Invalid hashtag query.");
      }
      const limit = Math.min(Math.max(Number(args.limit) || 10, 1), 50);
      const tags = await searchHashtag(credentials, cleanQuery);
      if (!tags || tags.length === 0) return { tags: [], topMedia: [] };
      const topMedia = await getHashtagTopMedia(credentials, tags[0].id, limit);
      return { tag: tags[0], topMedia };
    }
    case "get_content_publishing_limit":
      return await getContentPublishingLimit(credentials);
    case "publish_threads_post": {
      if (!credentials.threadsUserId || !credentials.threadsAccessToken) {
        throw new Error("No Threads account connected for this user. Connect Threads in ViraloKit Channels.");
      }
      const text = String(args.text || "").trim();
      if (!text) throw new Error("text is required.");
      if (args.imageUrl) await assertPublicUrl(String(args.imageUrl), "imageUrl");
      return await publishThreadsPost({
        userId: credentials.threadsUserId,
        text,
        mediaType: args.imageUrl ? "IMAGE" : "TEXT",
        imageUrl: args.imageUrl ? String(args.imageUrl) : undefined,
        accessToken: credentials.threadsAccessToken,
      });
    }
    case "list_threads_posts": {
      if (!credentials.threadsUserId || !credentials.threadsAccessToken) {
        throw new Error("No Threads account connected for this user. Connect Threads in ViraloKit Channels.");
      }
      return await getThreadsPosts({
        userId: credentials.threadsUserId,
        limit: Math.min(Math.max(Number(args.limit) || 10, 1), 25),
        accessToken: credentials.threadsAccessToken,
      });
    }
    case "publish_facebook_post": {
      if (!credentials.pageId || !credentials.pageAccessToken) {
        throw new Error("No Facebook Page connected for this user. Connect a Facebook Page in ViraloKit Channels.");
      }
      const message = String(args.message || "").trim();
      if (args.photoUrl) {
        await assertPublicUrl(String(args.photoUrl), "photoUrl");
        return await publishFacebookPhoto({
          pageId: credentials.pageId,
          photoUrl: String(args.photoUrl),
          caption: message,
          accessToken: credentials.pageAccessToken,
        });
      }
      if (!message) throw new Error("message is required.");
      if (args.link) await assertPublicUrl(String(args.link), "link");
      return await publishFacebookPost({
        pageId: credentials.pageId,
        message,
        link: args.link ? String(args.link) : undefined,
        accessToken: credentials.pageAccessToken,
      });
    }
    case "rewrite_instagram_caption": {
      const currentCaption = String(args.currentCaption || "").trim();
      const allowedActions = ["generate", "improve", "shorten", "add_cta", "add_hashtags"];
      const allowedTones = [
        "Creator",
        "Aesthetic",
        "Casual",
        "Minimal",
        "Professional",
        "Hinglish",
        "Hindi",
        "English",
      ];
      const action = String(args.action || (currentCaption ? "improve" : "generate"));
      const tone = String(args.tone || "Creator");
      if (!allowedActions.includes(action)) {
        throw new Error(`Invalid action: must be one of ${allowedActions.join(", ")}.`);
      }
      if (!allowedTones.includes(tone)) {
        throw new Error(`Invalid tone: must be one of ${allowedTones.join(", ")}.`);
      }
      if (args.imageUrl) await assertPublicUrl(String(args.imageUrl), "imageUrl");
      const draft = await generateCaptionWithAi({
        context: args.context ? String(args.context) : "",
        tone: tone as any,
        action: action as any,
        currentCaption,
        imageUrl: args.imageUrl ? String(args.imageUrl) : undefined,
        apiKey: credentials.geminiApiKey || undefined,
      });
      return {
        caption: draft.caption,
        hashtags: draft.hashtags,
        cta: draft.cta,
        charCount: draft.charCount,
        hashtagCount: draft.hashtagCount,
        feedCutoffText: draft.feedCutoffText,
        hookScore: draft.hookScore,
        lint: draft.lintReport,
        note: "Instagram does not allow editing a caption after publishing. Check this text, then publish it with publish_instagram_photo, publish_instagram_carousel or publish_instagram_reel.",
      };
    }
    case "lint_instagram_caption": {
      const caption = String(args.caption || "").trim();
      if (!caption) throw new Error("caption is required");
      return lintInstagramCaption(caption);
    }
    case "set_instagram_comments_enabled": {
      const mediaId = String(args.mediaId || "");
      if (!isValidMetaId(mediaId)) throw new Error("Invalid mediaId");
      if (typeof args.enabled !== "boolean") throw new Error("enabled must be true or false");
      return await setInstagramCommentsEnabled(mediaId, args.enabled, credentials.accessToken);
    }
    case "list_instagram_comments": {
      const mediaId = String(args.mediaId || "");
      if (!isValidMetaId(mediaId)) throw new Error("Invalid mediaId");
      const limit = Math.min(Math.max(Number(args.limit) || 25, 1), 100);
      const comments = await getMediaComments(mediaId, credentials.accessToken);
      return { count: comments.length, comments: comments.slice(0, limit) };
    }
    case "get_instagram_tags_and_mentions": {
      const limit = Math.min(Math.max(Number(args.limit) || 15, 1), 50);
      return await getTagsAndMentions(credentials.instagramUserId, credentials.accessToken, limit);
    }
    case "get_conversation_messages": {
      const conversationId = String(args.conversationId || "");
      if (!conversationId || conversationId.length > 80) throw new Error("Invalid conversationId");
      return await getConversationMessages({
        conversationId,
        limit: Math.min(Math.max(Number(args.limit) || 15, 1), 50),
        accessToken: dmToken,
      });
    }
    case "reply_to_threads_post": {
      if (!credentials.threadsUserId || !credentials.threadsAccessToken) {
        throw new Error("No Threads account connected for this user. Connect Threads in ViraloKit Channels.");
      }
      const threadId = String(args.threadId || "").trim();
      const text = String(args.text || "").trim();
      if (!threadId || threadId.length > 120) throw new Error("Invalid threadId");
      if (!text) throw new Error("text is required.");
      return await replyToThreadsPost({
        userId: credentials.threadsUserId,
        threadId,
        text,
        accessToken: credentials.threadsAccessToken,
      });
    }
    case "update_facebook_post": {
      if (!credentials.pageAccessToken) {
        throw new Error("No Facebook Page connected for this user. Connect a Facebook Page in ViraloKit Channels.");
      }
      const postId = String(args.postId || "").trim();
      const message = String(args.message || "").trim();
      if (!/^[0-9_]+$/.test(postId)) throw new Error("Invalid postId");
      if (!message) throw new Error("message is required.");
      return await updateFacebookPost({
        postId,
        message,
        accessToken: credentials.pageAccessToken,
      });
    }
    case "update_post_ai_disclosure": {
      if (!credentials.pageAccessToken) {
        throw new Error("No Facebook Page connected for this user. Connect a Facebook Page in ViraloKit Channels.");
      }
      const postId = String(args.postId || "").trim();
      if (!/^[0-9_]+$/.test(postId)) throw new Error("Invalid postId");
      if (typeof args.isAiGenerated !== "boolean") throw new Error("isAiGenerated must be true or false.");
      return await updatePostAiDisclosure({
        postId,
        isAiGenerated: args.isAiGenerated,
        accessToken: credentials.pageAccessToken,
      });
    }
    default:
      throw new Error(`Unknown ViraloKit MCP tool: ${name}`);
  }
}

export async function GET() {
  return NextResponse.json({
    name: "viralokit-mcp",
    version: "1.0.0",
    transport: "streamable-http",
    protocolVersion: "2025-03-26",
    authentication: "Bearer vk_mcp_<your_personal_key>",
    toolsCount: MCP_TOOLS.length,
    tools: MCP_TOOLS.map((t) => ({ name: t.name, description: t.description })),
  });
}

async function handleSingleRpc(rpc: any, credentials: UserMetaCredentials): Promise<any | null> {
  const id = rpc?.id ?? null;
  const method = rpc?.method;

  if (typeof method !== "string") {
    return {
      jsonrpc: "2.0",
      id,
      error: { code: -32600, message: "Invalid JSON-RPC request: missing method." },
    };
  }

  // Notifications carry no response in JSON-RPC / MCP
  if (method.startsWith("notifications/") || (rpc?.id === undefined && method !== "initialize")) {
    return null;
  }

  if (method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2025-03-26",
        capabilities: { tools: { listChanged: false } },
        serverInfo: {
          name: "viralokit-mcp",
          version: "1.0.0",
        },
        instructions: `Connected to ViraloKit workspace for @${credentials.username || credentials.instagramUserId}. All calls execute strictly against this creator's connected channels.`,
      },
    };
  }

  if (method === "ping") {
    return { jsonrpc: "2.0", id, result: {} };
  }

  if (method === "tools/list") {
    return {
      jsonrpc: "2.0",
      id,
      result: { tools: MCP_TOOLS },
    };
  }

  if (method === "tools/call") {
    const toolName = String(rpc?.params?.name || "");
    const args = (rpc?.params?.arguments || {}) as Record<string, any>;
    try {
      const result = await executeMcpTool(toolName, args, credentials);
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        },
      };
    } catch (toolErr: any) {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          isError: true,
          content: [{ type: "text", text: sanitizeErrorMessage(toolErr, "Tool execution failed.") }],
        },
      };
    }
  }

  return {
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}

export async function DELETE() {
  return new NextResponse(null, { status: 204 });
}

export async function POST(request: Request) {
  const ip = getClientIp(request.headers);
  const rateCheck = rateLimiter.check(
    `mcp:${ip}`,
    RATE_LIMIT_TIERS.GENERAL_API.limit,
    RATE_LIMIT_TIERS.GENERAL_API.windowMs
  );
  if (!rateCheck.success) {
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32002, message: "Rate limit exceeded. Slow down and retry later." },
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateCheck.resetInSeconds) },
      }
    );
  }

  const apiKey = extractBearerKey(request);
  const credentials = await getCredentialsByMcpApiKey(apiKey);

  if (!credentials) {
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: {
          code: -32001,
          message: "Unauthorized. Provide a valid ViraloKit MCP Bearer key (generate one in ViraloKit -> Agent Connect).",
        },
      },
      { status: 401 }
    );
  }

  try {
    const rpc = await request.json();

    if (Array.isArray(rpc)) {
      if (rpc.length === 0) {
        return NextResponse.json(
          { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Empty JSON-RPC batch." } },
          { status: 400 }
        );
      }
      const responses = [];
      for (const msg of rpc) {
        const resp = await handleSingleRpc(msg, credentials);
        if (resp !== null) responses.push(resp);
      }
      if (responses.length === 0) {
        return new NextResponse(null, { status: 202 });
      }
      return NextResponse.json(responses);
    }

    const single = await handleSingleRpc(rpc, credentials);
    if (single === null) {
      return new NextResponse(null, { status: 202 });
    }
    return NextResponse.json(single);
  } catch (err: any) {
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: sanitizeErrorMessage(err, "Invalid JSON-RPC payload.") },
      },
      { status: 400 }
    );
  }
}
