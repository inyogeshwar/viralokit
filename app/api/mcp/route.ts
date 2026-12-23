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
  sendGenericTemplate,
  manageIceBreakers,
  managePersistentMenu,
} from "@/lib/meta/messaging";
import {
  getMediaComments,
  replyToComment,
  setInstagramCommentsEnabled,
  getTagsAndMentions,
} from "@/lib/meta/interactions";
import {
  FunnelAttachment,
  normalizeFunnelAttachments,
  runCommentGrowthFunnel,
} from "@/lib/meta/funnel";
import { transcodeAudioUrlToM4a } from "@/lib/cloudinary/upload";
import { deleteSupabaseAssetsByUrls } from "@/lib/storage/supabase-assets";
import { config as appConfig, getMetaGraphUrl, getMetaGraphVersion } from "@/lib/config";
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
  publishFacebookVideo,
  updateFacebookPost,
  updatePostAiDisclosure,
  deleteFacebookPost,
  createFacebookLiveVideo,
  getFacebookLiveVideos,
  endFacebookLiveVideo,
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
    description:
      "Fetch live Instagram profile metrics (exact followers, media count) and account insights (reach, views, interactions, content breakdowns) for 7, 14, 28, or 30 days.",
    inputSchema: {
      type: "object",
      properties: {
        days: { type: "number", enum: [7, 14, 28, 30], default: 28 },
      },
    },
  },
  {
    name: "list_instagram_stories",
    description: "List currently live 24-hour Instagram Stories on the connected account with Story IDs and media URLs for Story Automation.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "search_instagram_locations",
    description:
      "Search physical Facebook Place IDs or resolve a Facebook Place URL for Instagram post/reel location_id tagging (Make.com method).",
    inputSchema: {
      type: "object",
      required: ["query"],
      properties: {
        query: { type: "string", description: "Place name/city, numeric Page ID, or Facebook Place URL." },
      },
    },
  },
  {
    name: "search_instagram_audio",
    description:
      "Search official Meta Reels Audio Library (/ig_audio) for trending songs or original sounds (Facebook Login connected accounts only).",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Optional song/artist query; leave empty for trending audio." },
        audioType: { type: "string", enum: ["music", "original_sound"], default: "music" },
      },
    },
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
    description:
      "Publish an Instagram Reel from a public HTTPS MP4/MOV video URL, with optional locationId, AI disclosure, and official Meta Reels audioId.",
    inputSchema: {
      type: "object",
      required: ["videoUrl"],
      properties: {
        videoUrl: { type: "string" },
        caption: { type: "string" },
        locationId: { type: "string", description: "Optional numeric Facebook Place ID for location tagging." },
        isAiGenerated: { type: "boolean", description: "Optional Meta v27.0 AI self-disclosure label." },
        audioId: { type: "string", description: "Optional Reels audio_id from search_instagram_audio (Facebook Login only)." },
        audioVolume: { type: "number", minimum: 1, maximum: 100, default: 100 },
        videoVolume: { type: "number", minimum: 1, maximum: 100, default: 100 },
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
    description:
      "List all Auto-DM funnel rules (Posts, Reels, Story Replies, Story Mentions) and accurate Follow-Gate conversion stats.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "create_growth_funnel",
    description:
      "Create an Auto-DM rule for Post/Reel comments, Story Replies ('ALL_STORIES' or storyId), or Story @Mentions ('STORY_MENTION'), supporting follow-gate and multiple attachments.",
    inputSchema: {
      type: "object",
      required: ["keyword", "dmText"],
      properties: {
        keyword: { type: "string", description: "Trigger word, '*' for any Story reply, or 'STORY_MENTION' for mentions." },
        dmText: { type: "string" },
        buttonLabel: { type: "string" },
        buttonUrl: { type: "string" },
        attachments: {
          type: "array",
          maxItems: 5,
          items: {
            type: "object",
            required: ["type", "url"],
            properties: {
              type: { type: "string", enum: ["file", "image", "video", "audio"] },
              url: { type: "string" },
              name: { type: "string" },
            },
          },
        },
        requireFollow: { type: "boolean" },
        followGateMessage: { type: "string" },
        publicReply: { type: "string" },
        publicReplyVariations: { type: "array", items: { type: "string" }, maxItems: 3 },
        excludedKeywords: { type: "string" },
        targetMediaId: {
          type: "string",
          description: "Numeric post/story ID, 'NEXT_POST', 'ALL_STORIES', or 'STORY_MENTION'.",
        },
        funnelType: { type: "string", enum: ["keyword", "wishlink", "story_reply", "story_mention"] },
      },
    },
  },
  {
    name: "update_growth_funnel",
    description: "Update an existing Auto-DM rule by ruleId (keyword, DM text, active status, Story scope, attachments).",
    inputSchema: {
      type: "object",
      required: ["ruleId"],
      properties: {
        ruleId: { type: "string" },
        keyword: { type: "string" },
        dmText: { type: "string" },
        buttonLabel: { type: "string" },
        buttonUrl: { type: "string" },
        attachments: {
          type: "array",
          maxItems: 5,
          items: {
            type: "object",
            required: ["type", "url"],
            properties: {
              type: { type: "string", enum: ["file", "image", "video", "audio"] },
              url: { type: "string" },
              name: { type: "string" },
            },
          },
        },
        requireFollow: { type: "boolean" },
        followGateMessage: { type: "string" },
        publicReply: { type: "string" },
        publicReplyVariations: { type: "array", items: { type: "string" }, maxItems: 3 },
        excludedKeywords: { type: "string" },
        targetMediaId: { type: "string" },
        funnelType: { type: "string", enum: ["keyword", "wishlink", "story_reply", "story_mention"] },
        isActive: { type: "boolean" },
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
        attachments: {
          type: "array",
          maxItems: 5,
          items: {
            type: "object",
            required: ["type", "url"],
            properties: {
              type: { type: "string", enum: ["file", "image", "video", "audio"] },
              url: { type: "string" },
              name: { type: "string" },
            },
          },
        },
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
    description:
      "Send an Instagram DM (text, Button Template, Generic Card Template, or multiple PDF/image/video/audio attachments) to a recipient IGSID inside the active 24h messaging window.",
    inputSchema: {
      type: "object",
      required: ["recipientId"],
      properties: {
        recipientId: { type: "string" },
        messageText: { type: "string" },
        buttonLabel: { type: "string" },
        buttonUrl: { type: "string" },
        cardTitle: { type: "string", description: "Optional Generic Card headline (max 80 chars)." },
        cardSubtitle: { type: "string", description: "Optional Generic Card subtitle (max 80 chars)." },
        cardImageUrl: { type: "string", description: "Optional Generic Card HTTPS image URL." },
        attachments: {
          type: "array",
          maxItems: 6,
          items: {
            type: "object",
            required: ["type", "url"],
            properties: {
              type: { type: "string", enum: ["file", "image", "video", "audio"] },
              url: { type: "string" },
              name: { type: "string" },
            },
          },
        },
        attachmentType: { type: "string", enum: ["file", "image", "video", "audio"] },
        attachmentUrl: { type: "string" },
        replyToMessageId: { type: "string" },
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
  {
    name: "publish_facebook_video",
    description: "Publish a video (HTTPS .mp4 URL) to the connected Facebook Page (requires publish_video scope).",
    inputSchema: {
      type: "object",
      required: ["videoUrl"],
      properties: {
        videoUrl: { type: "string" },
        title: { type: "string" },
        description: { type: "string" },
      },
    },
  },
  {
    name: "delete_facebook_post",
    description: "Delete a published Facebook Page post by postId.",
    inputSchema: {
      type: "object",
      required: ["postId"],
      properties: { postId: { type: "string" } },
    },
  },
  {
    name: "manage_facebook_live",
    description:
      "Create, list, or end Facebook Page Live Video broadcasts (returns RTMPS server URL & stream key on create; requires publish_video scope).",
    inputSchema: {
      type: "object",
      required: ["action"],
      properties: {
        action: { type: "string", enum: ["create", "list", "end"] },
        title: { type: "string" },
        description: { type: "string" },
        liveVideoId: { type: "string" },
        limit: { type: "number", default: 10 },
      },
    },
  },
  {
    name: "list_short_links",
    description: "List tracked /r/[code] short links and their click counts for this ViraloKit workspace.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "create_short_link",
    description: "Create a new tracked /r/[code] short link for Auto-DM buttons or Stories.",
    inputSchema: {
      type: "object",
      required: ["title", "targetUrl"],
      properties: {
        title: { type: "string" },
        targetUrl: { type: "string" },
        code: { type: "string" },
      },
    },
  },
  {
    name: "list_creator_leads",
    description: "List captured email/phone leads from Instagram DMs and manual entries in the ViraloKit CRM.",
    inputSchema: {
      type: "object",
      properties: { limit: { type: "number", default: 50 } },
    },
  },
  {
    name: "get_webhook_event_logs",
    description: "Inspect recent live Instagram/Meta webhook delivery logs for debugging Auto-DM and Story flows.",
    inputSchema: {
      type: "object",
      properties: { limit: { type: "number", default: 50 } },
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
    case "get_instagram_account_insights": {
      const allowedDays = [7, 14, 28, 30];
      const requested = Number(args.days || 28);
      const days = allowedDays.includes(requested) ? requested : 28;
      return await fetchAccountAnalytics(credentials.instagramUserId, credentials.accessToken, days);
    }
    case "list_instagram_stories": {
      const token = credentials.accessToken;
      const isIg = token.startsWith("IG") || token.startsWith("AQ");
      const endpoint = isIg ? "me/stories" : `${credentials.instagramUserId}/stories`;
      const url = `${getMetaGraphUrl(
        endpoint,
        token
      )}?fields=id,media_type,media_url,thumbnail_url,caption,timestamp,permalink&limit=20&access_token=${encodeURIComponent(
        token
      )}`;
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data?.error?.message || "Failed to fetch live Instagram stories.");
      }
      return { stories: Array.isArray(data.data) ? data.data : [] };
    }
    case "search_instagram_locations": {
      const q = String(args.query || "").trim();
      if (q.length < 2) throw new Error("query must be at least 2 characters.");
      const version = getMetaGraphVersion();
      const isIgToken = (tk?: string | null) => !tk || tk.startsWith("IG") || tk.startsWith("AQ");
      const tokens: string[] = [];
      if (!isIgToken(credentials.accessToken)) tokens.push(credentials.accessToken);
      if (!isIgToken(credentials.pageAccessToken) && credentials.pageAccessToken) tokens.push(credentials.pageAccessToken);
      if (appConfig.meta.appId && appConfig.meta.appSecret) tokens.push(`${appConfig.meta.appId}|${appConfig.meta.appSecret}`);

      if (/^\d{5,}$/.test(q)) {
        return { places: [{ id: q, name: `Facebook Place ID ${q}`, hasCoordinates: true }] };
      }

      if (q.startsWith("http://") || q.startsWith("https://")) {
        const u = new URL(q);
        if (u.hostname.includes("facebook.com") || u.hostname.includes("fb.com")) {
          const idFromQuery = u.searchParams.get("id");
          const parts = u.pathname.split("/").filter(Boolean);
          const digits = idFromQuery || parts[parts.length - 1]?.match(/(\d{6,})$/)?.[1];
          if (digits) return { places: [{ id: digits, name: `Facebook Place ID ${digits}`, hasCoordinates: true }] };
        }
      }

      for (const tk of tokens) {
        const res = await fetch(
          `https://graph.facebook.com/${version}/pages/search?q=${encodeURIComponent(
            q
          )}&fields=id,name,location,link&limit=15&access_token=${encodeURIComponent(tk)}`
        );
        const data = await res.json();
        if (res.ok && !data.error) {
          const places = (data.data || [])
            .filter((p: any) => Boolean(p?.id && (p?.location?.latitude != null || p?.location?.city || p?.location?.country)))
            .map((p: any) => ({
              id: String(p.id),
              name: String(p.name || "Place"),
              city: p.location?.city || "",
              country: p.location?.country || "",
              hasCoordinates: Boolean(p.location?.latitude && p.location?.longitude),
            }));
          return { places };
        }
      }
      return {
        places: [],
        note: "Meta requires 'Page Public Content Access' for live pages/search or pass a numeric Facebook Place ID / URL directly (Make.com method).",
      };
    }
    case "search_instagram_audio": {
      const fbToken =
        !credentials.accessToken.startsWith("IG") && !credentials.accessToken.startsWith("AQ")
          ? credentials.accessToken
          : credentials.pageAccessToken && !credentials.pageAccessToken.startsWith("IG")
            ? credentials.pageAccessToken
            : null;
      if (!fbToken) {
        return {
          tracks: [],
          requiresFacebookLogin: true,
          note: "Meta /ig_audio requires Facebook Login for Business (not Instagram-only login).",
        };
      }
      const version = getMetaGraphVersion();
      const targetIg = credentials.igProfessionalId || credentials.instagramUserId;
      const audioType = args.audioType === "original_sound" ? "original_sound" : "music";
      const url = new URL(`https://graph.facebook.com/${version}/ig_audio`);
      url.searchParams.set("audio_type", audioType);
      url.searchParams.set("user_id", targetIg);
      if (args.query) url.searchParams.set("search_query", String(args.query).trim());
      url.searchParams.set("access_token", fbToken);
      const res = await fetch(url.toString());
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data?.error?.message || "Failed to fetch /ig_audio tracks.");
      return { tracks: Array.isArray(data.audio) ? data.audio : [] };
    }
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
      const audioConfig =
        args.audioId && /^\d+$/.test(String(args.audioId))
          ? {
              audioId: String(args.audioId),
              audioVolume: Number(args.audioVolume) || 100,
              videoVolume: Number(args.videoVolume) || 100,
            }
          : undefined;
      return await publishReel(
        String(args.videoUrl),
        String(args.caption || ""),
        credentials.instagramUserId,
        credentials.accessToken,
        locationId,
        Boolean(args.isAiGenerated),
        audioConfig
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

      const funnels = (data || []).map((row: any) => ({
        ...row,
        attachments: normalizeFunnelAttachments(row.attachments, row.attachment_type, row.attachment_url),
      }));

      let dmsSent = 0;
      let followersGained = 0;
      let followGateSent = 0;
      if (funnels.length > 0) {
        const { data: logs } = await supabase
          .from("funnel_logs")
          .select("commenter_id, commenter_username, status, is_follower, created_at")
          .in(
            "funnel_id",
            funnels.map((f: any) => f.id)
          )
          .order("created_at", { ascending: true });
        const gated = new Set<string>();
        const converted = new Set<string>();
        for (const entry of logs || []) {
          if (entry.status === "UNLOCKED_CONTENT_SENT" || entry.status === "FOLLOW_GATE_SENT") dmsSent++;
          if (entry.status === "FOLLOW_GATE_SENT") followGateSent++;
          const uk = entry.commenter_id
            ? `id:${entry.commenter_id}`
            : entry.commenter_username
              ? `u:${String(entry.commenter_username).toLowerCase()}`
              : null;
          if (!uk) continue;
          if (entry.status === "FOLLOW_GATE_SENT" || !entry.is_follower) gated.add(uk);
          else if (entry.is_follower && entry.status === "UNLOCKED_CONTENT_SENT" && gated.has(uk)) converted.add(uk);
        }
        followersGained = converted.size;
      }

      return { funnels, stats: { dmsSent, followersGained, followGateSent } };
    }
    case "create_growth_funnel": {
      if (!credentials.userId) throw new Error("Missing user context");
      const keyword = String(args.keyword || "").trim().toUpperCase();
      const dmText = String(args.dmText || "").trim();
      if (!keyword || !dmText) {
        throw new Error("keyword and dmText are required.");
      }
      if (args.buttonUrl) await assertPublicUrl(String(args.buttonUrl), "buttonUrl");
      const targetId = args.targetMediaId ? String(args.targetMediaId).trim() : null;
      const isAllowedTarget =
        !targetId ||
        targetId === "NEXT_POST" ||
        targetId === "ALL_STORIES" ||
        targetId === "STORY_MENTION" ||
        isValidMetaId(targetId);
      if (!isAllowedTarget) {
        throw new Error("Invalid targetMediaId");
      }

      const normalizedAtts = normalizeFunnelAttachments(args.attachments, args.attachmentType, args.attachmentUrl);
      for (const att of normalizedAtts) {
        await assertPublicUrl(att.url, "attachments[].url");
      }
      const cleanVariations = Array.isArray(args.publicReplyVariations)
        ? args.publicReplyVariations.map((v: any) => String(v || "").trim()).filter(Boolean).slice(0, 3)
        : args.publicReply
          ? [String(args.publicReply).trim()]
          : [];

      const funnelType =
        args.funnelType ||
        (targetId === "STORY_MENTION"
          ? "story_mention"
          : targetId === "ALL_STORIES"
            ? "story_reply"
            : targetId
              ? "wishlink"
              : "keyword");

      const supabase = createServiceRoleClient();
      const { data, error } = await supabase
        .from("growth_funnels")
        .insert({
          user_id: credentials.userId,
          instagram_account_id: credentials.instagramUserId,
          keyword,
          excluded_keywords: args.excludedKeywords ? String(args.excludedKeywords).trim() : null,
          public_reply_template: cleanVariations[0] || null,
          public_reply_variations: cleanVariations,
          require_follow: args.requireFollow !== false,
          follow_gate_message: args.followGateMessage ? String(args.followGateMessage) : null,
          unlocked_content_text: dmText,
          button_label: args.buttonLabel ? String(args.buttonLabel).slice(0, 20) : null,
          button_url: args.buttonUrl ? String(args.buttonUrl) : null,
          attachment_type: normalizedAtts[0]?.type || null,
          attachment_url: normalizedAtts[0]?.url || null,
          attachments: normalizedAtts,
          target_media_id: targetId,
          funnel_type: funnelType,
          is_active: true,
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return { success: true, rule: data };
    }
    case "update_growth_funnel": {
      if (!credentials.userId) throw new Error("Missing user context");
      const ruleId = String(args.ruleId || "").trim();
      if (!UUID_REGEX.test(ruleId)) throw new Error("Invalid ruleId format");

      const supabase = createServiceRoleClient();
      const { data: existing, error: readErr } = await supabase
        .from("growth_funnels")
        .select("*")
        .eq("id", ruleId)
        .eq("user_id", credentials.userId)
        .maybeSingle();
      if (readErr || !existing) throw new Error("Automation rule not found or not owned by this user.");

      const patch: Record<string, any> = { updated_at: new Date().toISOString() };
      if (args.keyword !== undefined) patch.keyword = String(args.keyword).trim().toUpperCase();
      if (args.dmText !== undefined) patch.unlocked_content_text = String(args.dmText).trim();
      if (args.excludedKeywords !== undefined) patch.excluded_keywords = args.excludedKeywords ? String(args.excludedKeywords).trim() : null;
      if (args.requireFollow !== undefined) patch.require_follow = Boolean(args.requireFollow);
      if (args.followGateMessage !== undefined) patch.follow_gate_message = args.followGateMessage ? String(args.followGateMessage) : null;
      if (args.buttonLabel !== undefined) patch.button_label = args.buttonLabel ? String(args.buttonLabel).slice(0, 20) : null;
      if (args.buttonUrl !== undefined) {
        if (args.buttonUrl) await assertPublicUrl(String(args.buttonUrl), "buttonUrl");
        patch.button_url = args.buttonUrl ? String(args.buttonUrl) : null;
      }
      if (args.isActive !== undefined) patch.is_active = Boolean(args.isActive);
      if (args.funnelType !== undefined) patch.funnel_type = String(args.funnelType);
      if (args.targetMediaId !== undefined) {
        const tid = args.targetMediaId ? String(args.targetMediaId).trim() : null;
        if (tid && tid !== "NEXT_POST" && tid !== "ALL_STORIES" && tid !== "STORY_MENTION" && !isValidMetaId(tid)) {
          throw new Error("Invalid targetMediaId");
        }
        patch.target_media_id = tid;
      }
      if (args.publicReplyVariations !== undefined || args.publicReply !== undefined) {
        const cleanVars = Array.isArray(args.publicReplyVariations)
          ? args.publicReplyVariations.map((v: any) => String(v || "").trim()).filter(Boolean).slice(0, 3)
          : args.publicReply
            ? [String(args.publicReply).trim()]
            : [];
        patch.public_reply_variations = cleanVars;
        patch.public_reply_template = cleanVars[0] || null;
      }

      let removedUrls: string[] = [];
      if (args.attachments !== undefined) {
        const normalizedAtts = normalizeFunnelAttachments(args.attachments);
        for (const att of normalizedAtts) {
          await assertPublicUrl(att.url, "attachments[].url");
        }
        patch.attachments = normalizedAtts;
        patch.attachment_type = normalizedAtts[0]?.type || null;
        patch.attachment_url = normalizedAtts[0]?.url || null;
        const oldUrls = normalizeFunnelAttachments(existing.attachments, existing.attachment_type, existing.attachment_url).map((a) => a.url);
        const nextSet = new Set(normalizedAtts.map((a) => a.url));
        removedUrls = oldUrls.filter((u) => !nextSet.has(u));
      }

      const { data: updated, error: updErr } = await supabase
        .from("growth_funnels")
        .update(patch)
        .eq("id", ruleId)
        .eq("user_id", credentials.userId)
        .select()
        .single();
      if (updErr) throw new Error(updErr.message);

      if (removedUrls.length > 0) {
        await deleteSupabaseAssetsByUrls(removedUrls, credentials.userId).catch(() => 0);
      }

      return { success: true, rule: updated };
    }
    case "delete_growth_funnel": {
      if (!credentials.userId) throw new Error("Missing user context");
      const ruleId = String(args.ruleId || "").trim();
      if (!UUID_REGEX.test(ruleId)) throw new Error("Invalid ruleId format");
      const supabase = createServiceRoleClient();
      const { data: existingRule } = await supabase
        .from("growth_funnels")
        .select("attachment_type, attachment_url, attachments")
        .eq("id", ruleId)
        .eq("user_id", credentials.userId)
        .maybeSingle();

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

      if (existingRule) {
        const candidateUrls = normalizeFunnelAttachments(
          existingRule.attachments,
          existingRule.attachment_type,
          existingRule.attachment_url
        ).map((a) => a.url);
        if (candidateUrls.length > 0) {
          const { data: otherRules } = await supabase
            .from("growth_funnels")
            .select("id, attachment_type, attachment_url, attachments")
            .eq("user_id", credentials.userId);
          const stillUsed = new Set<string>();
          for (const r of otherRules || []) {
            for (const a of normalizeFunnelAttachments(r.attachments, r.attachment_type, r.attachment_url)) {
              stillUsed.add(a.url);
            }
          }
          const toDelete = candidateUrls.filter((u) => !stillUsed.has(u));
          if (toDelete.length > 0) {
            await deleteSupabaseAssetsByUrls(toDelete, credentials.userId).catch(() => 0);
          }
        }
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
      const normalizedAtts: FunnelAttachment[] = normalizeFunnelAttachments(
        args.attachments,
        args.attachmentType,
        args.attachmentUrl
      );
      for (const att of normalizedAtts) {
        await assertPublicUrl(att.url, "attachments[].url");
      }
      return await runCommentGrowthFunnel({
        mediaId,
        keyword,
        publicReplyTemplate: args.publicReply ? String(args.publicReply) : undefined,
        requireFollow: args.requireFollow !== false,
        unlockedContentText: dmText,
        buttonLabel: args.buttonLabel ? String(args.buttonLabel) : undefined,
        buttonUrl: args.buttonUrl ? String(args.buttonUrl) : undefined,
        attachments: normalizedAtts,
        attachmentType: normalizedAtts[0]?.type,
        attachmentUrl: normalizedAtts[0]?.url,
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

      const msgText = String(args.messageText || "").trim();
      const normalizedAtts = normalizeFunnelAttachments(
        args.attachments,
        args.attachmentType,
        args.attachmentUrl
      );
      for (const att of normalizedAtts) {
        await assertPublicUrl(att.url, "attachments[].url");
      }

      if (args.cardImageUrl) {
        await assertPublicUrl(String(args.cardImageUrl), "cardImageUrl");
      }
      if (args.buttonUrl) {
        await assertPublicUrl(String(args.buttonUrl), "buttonUrl");
      }

      const buttons =
        args.buttonLabel && args.buttonUrl
          ? [{ type: "web_url" as const, title: String(args.buttonLabel), url: String(args.buttonUrl) }]
          : [];

      const results: any[] = [];
      if (args.cardTitle || args.cardImageUrl) {
        results.push(
          await sendGenericTemplate({
            recipientId,
            elements: [
              {
                title: String(args.cardTitle || msgText || "Instagram Card"),
                subtitle: args.cardSubtitle ? String(args.cardSubtitle) : undefined,
                imageUrl: args.cardImageUrl ? String(args.cardImageUrl) : undefined,
                defaultActionUrl: args.buttonUrl ? String(args.buttonUrl) : undefined,
                buttons: buttons.length > 0 ? buttons : undefined,
              },
            ],
            pageId: dmPageId,
            accessToken: dmToken,
          })
        );
      } else if (buttons.length > 0) {
        results.push(
          await sendButtonTemplate({
            recipientId,
            text: msgText || "Here is your link!",
            buttons,
            pageId: dmPageId,
            accessToken: dmToken,
          })
        );
      } else if (msgText) {
        results.push(
          await sendInstagramDM({
            recipientId,
            messageText: msgText,
            replyToMessageId: args.replyToMessageId ? String(args.replyToMessageId) : undefined,
            pageId: dmPageId,
            accessToken: dmToken,
          })
        );
      }

      for (const att of normalizedAtts) {
        let urlToSend = att.url;
        if (att.type === "audio" && !/\.(m4a|wav|aac|mp4)(\?.*)?$/i.test(urlToSend)) {
          urlToSend = await transcodeAudioUrlToM4a(urlToSend);
        }
        if (att.type === "file") {
          try {
            results.push(
              await sendInstagramDM({
                recipientId,
                attachmentType: "file",
                attachmentUrl: urlToSend,
                pageId: dmPageId,
                accessToken: dmToken,
              })
            );
          } catch {
            results.push(
              await sendButtonTemplate({
                recipientId,
                text: att.name ? `PDF: ${att.name}` : "Open your PDF document:",
                buttons: [{ type: "web_url", title: att.name?.replace(/\.pdf$/i, "").slice(0, 20) || "Open PDF", url: urlToSend }],
                pageId: dmPageId,
                accessToken: dmToken,
              })
            );
          }
        } else {
          results.push(
            await sendInstagramDM({
              recipientId,
              attachmentType: att.type,
              attachmentUrl: urlToSend,
              pageId: dmPageId,
              accessToken: dmToken,
            })
          );
        }
      }

      if (results.length === 0) {
        throw new Error("Provide messageText, cardTitle, buttonUrl, or attachments.");
      }

      return results.length === 1 ? results[0] : { success: true, sent: results.length, results };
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
    case "publish_facebook_video": {
      if (!credentials.pageId || !credentials.pageAccessToken) {
        throw new Error("No Facebook Page connected for this user. Connect a Facebook Page in ViraloKit Channels.");
      }
      const videoUrl = String(args.videoUrl || "").trim();
      if (!videoUrl || !(await isSafePublicUrl(videoUrl))) throw new Error("Valid public HTTPS videoUrl is required.");
      return await publishFacebookVideo({
        pageId: credentials.pageId,
        videoUrl,
        title: args.title ? String(args.title) : undefined,
        description: args.description ? String(args.description) : undefined,
        accessToken: credentials.pageAccessToken,
      });
    }
    case "delete_facebook_post": {
      if (!credentials.pageAccessToken) {
        throw new Error("No Facebook Page connected for this user. Connect a Facebook Page in ViraloKit Channels.");
      }
      const postId = String(args.postId || "").trim();
      if (!/^[0-9_]+$/.test(postId)) throw new Error("Invalid postId");
      return await deleteFacebookPost({
        postId,
        accessToken: credentials.pageAccessToken,
      });
    }
    case "manage_facebook_live": {
      if (!credentials.pageId || !credentials.pageAccessToken) {
        throw new Error("No Facebook Page connected for this user. Connect a Facebook Page in ViraloKit Channels.");
      }
      const action = String(args.action || "").trim();
      if (action === "list") {
        const liveVideos = await getFacebookLiveVideos({
          pageId: credentials.pageId,
          limit: Number(args.limit || 10),
          accessToken: credentials.pageAccessToken,
        });
        return { liveVideos };
      }
      if (action === "create") {
        return await createFacebookLiveVideo({
          pageId: credentials.pageId,
          title: args.title ? String(args.title) : undefined,
          description: args.description ? String(args.description) : undefined,
          accessToken: credentials.pageAccessToken,
        });
      }
      if (action === "end") {
        const liveVideoId = String(args.liveVideoId || "").trim();
        if (!/^[0-9_]+$/.test(liveVideoId)) throw new Error("Valid liveVideoId is required.");
        return await endFacebookLiveVideo({
          liveVideoId,
          accessToken: credentials.pageAccessToken,
        });
      }
      throw new Error(`Invalid manage_facebook_live action: ${action}`);
    }
    case "list_short_links": {
      const supabase = createServiceRoleClient();
      const { data, error } = await supabase
        .from("short_links")
        .select("id, code, title, target_url, clicks, last_clicked_at, created_at")
        .eq("user_id", credentials.userId)
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return { links: data || [] };
    }
    case "create_short_link": {
      const title = String(args.title || "").trim().slice(0, 120);
      const targetUrl = String(args.targetUrl || "").trim();
      if (!title || !(await isSafePublicUrl(targetUrl))) {
        throw new Error("Provide a title and valid public HTTPS targetUrl.");
      }
      const customCode = String(args.code || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "")
        .slice(0, 32);
      const code = customCode || Math.random().toString(36).slice(2, 8);
      const supabase = createServiceRoleClient();
      const { data, error } = await supabase
        .from("short_links")
        .insert({ user_id: credentials.userId, code, title, target_url: targetUrl })
        .select("id, code, title, target_url, clicks, created_at")
        .single();
      if (error) throw new Error(error.message);
      return { link: data, shortUrl: `${appConfig.app.url}/r/${data.code}` };
    }
    case "list_creator_leads": {
      const supabase = createServiceRoleClient();
      const { data, error } = await supabase
        .from("creator_leads")
        .select("id, username, email, phone, source_type, source_keyword, notes, created_at")
        .eq("user_id", credentials.userId)
        .order("created_at", { ascending: false })
        .limit(Math.min(200, Math.max(1, Number(args.limit || 50))));
      if (error) throw new Error(error.message);
      return { leads: data || [] };
    }
    case "get_webhook_event_logs": {
      const supabase = createServiceRoleClient();
      const { data, error } = await supabase
        .from("webhook_event_logs")
        .select("id, event_type, sender_username, media_id, keyword_matched, status, detail, created_at")
        .eq("user_id", credentials.userId)
        .order("created_at", { ascending: false })
        .limit(Math.min(200, Math.max(1, Number(args.limit || 50))));
      if (error) throw new Error(error.message);
      return { logs: data || [] };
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
