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
  sendInstagramDM,
  sendButtonTemplate,
  manageIceBreakers,
  managePersistentMenu,
} from "@/lib/meta/messaging";
import { getMediaComments, replyToComment } from "@/lib/meta/interactions";
import { runCommentGrowthFunnel } from "@/lib/meta/funnel";
import {
  discoverBusinessProfile,
  getContentPublishingLimit,
  moderateComment,
  searchHashtag,
  getHashtagTopMedia,
} from "@/lib/meta/discovery";
import { publishThreadsPost, getThreadsPosts } from "@/lib/meta/threads";
import { publishFacebookPost, publishFacebookPhoto } from "@/lib/meta/facebook";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { isSafePublicUrl, isValidMetaId, sanitizeErrorMessage } from "@/lib/security/sanitize";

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
      },
    },
  },
  {
    name: "publish_instagram_reel",
    description: "Publish an Instagram Reel from a public HTTPS MP4/MOV video URL.",
    inputSchema: {
      type: "object",
      required: ["videoUrl"],
      properties: { videoUrl: { type: "string" }, caption: { type: "string" } },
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
      return await publishSingleImage(
        String(args.imageUrl),
        String(args.caption || ""),
        credentials.instagramUserId,
        credentials.accessToken
      );
    }
    case "publish_instagram_carousel": {
      const urls: string[] = Array.isArray(args.imageUrls) ? args.imageUrls.map(String) : [];
      for (const u of urls) await assertPublicUrl(u, "imageUrl");
      return await publishCarousel(
        urls,
        String(args.caption || ""),
        credentials.instagramUserId,
        credentials.accessToken
      );
    }
    case "publish_instagram_reel": {
      await assertPublicUrl(String(args.videoUrl || ""), "videoUrl");
      return await publishReel(
        String(args.videoUrl),
        String(args.caption || ""),
        credentials.instagramUserId,
        credentials.accessToken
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
          keyword: String(args.keyword || "").trim().toUpperCase(),
          excluded_keywords: args.excludedKeywords ? String(args.excludedKeywords).trim() : null,
          public_reply_template: args.publicReply ? String(args.publicReply) : null,
          require_follow: args.requireFollow !== false,
          unlocked_content_text: String(args.dmText || ""),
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
      const ruleId = String(args.ruleId || "");
      const supabase = createServiceRoleClient();
      const { error } = await supabase
        .from("growth_funnels")
        .delete()
        .eq("id", ruleId)
        .eq("user_id", credentials.userId);
      if (error) throw new Error(error.message);
      return { success: true, deletedId: ruleId };
    }
    case "run_growth_funnel": {
      if (args.buttonUrl) await assertPublicUrl(String(args.buttonUrl), "buttonUrl");
      return await runCommentGrowthFunnel({
        mediaId: args.mediaId ? String(args.mediaId) : "latest",
        keyword: String(args.keyword || ""),
        publicReplyTemplate: args.publicReply ? String(args.publicReply) : undefined,
        requireFollow: args.requireFollow !== false,
        unlockedContentText: String(args.dmText || ""),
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
      if (!isValidMetaId(commentId)) throw new Error("Invalid commentId");
      return await replyToComment(commentId, String(args.message || ""), dmToken);
    }
    case "moderate_comment": {
      const commentId = String(args.commentId || "");
      if (!isValidMetaId(commentId)) throw new Error("Invalid commentId");
      return await moderateComment(credentials, commentId, args.action);
    }
    case "manage_ice_breakers":
      return await manageIceBreakers({
        action: args.action,
        iceBreakers: args.iceBreakers,
        pageId: dmPageId,
        accessToken: dmToken,
      });
    case "manage_persistent_menu":
      return await managePersistentMenu({
        action: args.action,
        menuItems: args.menuItems,
        pageId: dmPageId,
        accessToken: dmToken,
      });
    case "discover_business_profile":
      return await discoverBusinessProfile(credentials, String(args.username || ""));
    case "search_instagram_hashtag": {
      const tags = await searchHashtag(credentials, String(args.query || ""));
      if (!tags || tags.length === 0) return { tags: [], topMedia: [] };
      const topMedia = await getHashtagTopMedia(credentials, tags[0].id, Number(args.limit) || 10);
      return { tag: tags[0], topMedia };
    }
    case "get_content_publishing_limit":
      return await getContentPublishingLimit(credentials);
    case "publish_threads_post": {
      if (!credentials.threadsUserId || !credentials.threadsAccessToken) {
        throw new Error("No Threads account connected for this user. Connect Threads in ViraloKit Channels.");
      }
      if (args.imageUrl) await assertPublicUrl(String(args.imageUrl), "imageUrl");
      return await publishThreadsPost({
        userId: credentials.threadsUserId,
        text: String(args.text || ""),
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
        limit: Math.min(Number(args.limit) || 10, 25),
        accessToken: credentials.threadsAccessToken,
      });
    }
    case "publish_facebook_post": {
      if (!credentials.pageId || !credentials.pageAccessToken) {
        throw new Error("No Facebook Page connected for this user. Connect a Facebook Page in ViraloKit Channels.");
      }
      if (args.photoUrl) {
        await assertPublicUrl(String(args.photoUrl), "photoUrl");
        return await publishFacebookPhoto({
          pageId: credentials.pageId,
          photoUrl: String(args.photoUrl),
          caption: String(args.message || ""),
          accessToken: credentials.pageAccessToken,
        });
      }
      if (args.link) await assertPublicUrl(String(args.link), "link");
      return await publishFacebookPost({
        pageId: credentials.pageId,
        message: String(args.message || ""),
        link: args.link ? String(args.link) : undefined,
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

export async function POST(request: Request) {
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
    const id = rpc?.id ?? null;
    const method = rpc?.method;

    if (method === "notifications/initialized") {
      return new NextResponse(null, { status: 202 });
    }

    if (method === "initialize") {
      return NextResponse.json({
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
      });
    }

    if (method === "ping") {
      return NextResponse.json({ jsonrpc: "2.0", id, result: {} });
    }

    if (method === "tools/list") {
      return NextResponse.json({
        jsonrpc: "2.0",
        id,
        result: { tools: MCP_TOOLS },
      });
    }

    if (method === "tools/call") {
      const toolName = String(rpc?.params?.name || "");
      const args = (rpc?.params?.arguments || {}) as Record<string, any>;
      try {
        const result = await executeMcpTool(toolName, args, credentials);
        return NextResponse.json({
          jsonrpc: "2.0",
          id,
          result: {
            content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
          },
        });
      } catch (toolErr: any) {
        return NextResponse.json({
          jsonrpc: "2.0",
          id,
          result: {
            isError: true,
            content: [{ type: "text", text: sanitizeErrorMessage(toolErr, "Tool execution failed.") }],
          },
        });
      }
    }

    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: `Method not found: ${method}` },
      },
      { status: 400 }
    );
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
