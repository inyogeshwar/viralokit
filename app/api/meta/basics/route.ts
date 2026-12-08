import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getUserInstagramCredentials } from "@/lib/meta/user-account";
import {
  manageIceBreakers,
  managePersistentMenu,
  generateIgMeLink,
} from "@/lib/meta/messaging";
import {
  getTagsAndMentions,
  replyToMention,
  moderateComment,
} from "@/lib/meta/interactions";
import { isSafePublicUrl, isValidMetaId, sanitizeErrorMessage } from "@/lib/security/sanitize";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required", code: "UNAUTHORIZED" }, { status: 401 });
  }

  const credentials = await getUserInstagramCredentials(user.id);
  const token = credentials?.pageAccessToken || credentials?.accessToken;
  const pageId = credentials?.pageId || credentials?.instagramUserId;

  if (!credentials || !token || !pageId) {
    return NextResponse.json({
      connected: false,
      iceBreakers: [],
      persistentMenu: [],
      tags: [],
      igMeLink: null,
    });
  }

  const { searchParams } = new URL(request.url);
  const includeTags = searchParams.get("tags") === "true";

  let iceBreakers: any[] = [];
  let persistentMenu: any[] = [];
  let tags: any[] = [];

  try {
    const ibRes = await manageIceBreakers({ action: "get", pageId, accessToken: token });
    iceBreakers = ibRes?.data?.[0]?.ice_breakers || [];
  } catch {
    iceBreakers = [];
  }

  try {
    const pmRes = await managePersistentMenu({ action: "get", pageId, accessToken: token });
    persistentMenu = pmRes?.data?.[0]?.persistent_menu?.[0]?.call_to_actions || [];
  } catch {
    persistentMenu = [];
  }

  if (includeTags) {
    try {
      tags = await getTagsAndMentions(credentials.instagramUserId, credentials.accessToken, 12);
    } catch {
      tags = [];
    }
  }

  return NextResponse.json({
    connected: true,
    username: credentials.username,
    igMeLink: credentials.username ? generateIgMeLink(credentials.username) : null,
    iceBreakers,
    persistentMenu,
    tags,
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required", code: "UNAUTHORIZED" }, { status: 401 });
  }

  const credentials = await getUserInstagramCredentials(user.id);
  const token = credentials?.pageAccessToken || credentials?.accessToken;
  const pageId = credentials?.pageId || credentials?.instagramUserId;

  if (!credentials || !token || !pageId) {
    return NextResponse.json(
      { error: "Connect your Instagram account first in Settings." },
      { status: 400 }
    );
  }

  try {
    const body = await request.json();
    const { action } = body;

    if (action === "set_ice_breakers") {
      const items = Array.isArray(body.iceBreakers)
        ? body.iceBreakers
            .filter((x: any) => x?.question?.trim())
            .slice(0, 4)
            .map((x: any) => ({
              question: String(x.question).trim().slice(0, 80),
              payload: String(x.payload || x.question).trim().slice(0, 200),
            }))
        : [];
      if (items.length === 0) {
        return NextResponse.json({ error: "Add at least one Ice Breaker question." }, { status: 400 });
      }
      const res = await manageIceBreakers({ action: "set", iceBreakers: items, pageId, accessToken: token });
      return NextResponse.json({ success: true, result: res });
    }

    if (action === "delete_ice_breakers") {
      const res = await manageIceBreakers({ action: "delete", pageId, accessToken: token });
      return NextResponse.json({ success: true, result: res });
    }

    if (action === "set_persistent_menu") {
      const rawItems = Array.isArray(body.menuItems) ? body.menuItems : [];
      const items: Array<{ title: string; type: "web_url" | "postback"; url?: string; payload?: string }> = [];
      for (const item of rawItems.slice(0, 5)) {
        const title = String(item?.title || "").trim().slice(0, 30);
        if (!title) continue;
        if (item?.type === "web_url" || item?.url) {
          const url = String(item.url || "").trim();
          if (!(await isSafePublicUrl(url))) {
            return NextResponse.json({ error: "Invalid menu URL. Only public HTTPS URLs are allowed." }, { status: 400 });
          }
          items.push({ title, type: "web_url", url });
        } else {
          items.push({ title, type: "postback", payload: String(item.payload || title).slice(0, 200) });
        }
      }
      if (items.length === 0) {
        return NextResponse.json({ error: "Add at least one DM menu button." }, { status: 400 });
      }
      const res = await managePersistentMenu({ action: "set", menuItems: items, pageId, accessToken: token });
      return NextResponse.json({ success: true, result: res });
    }

    if (action === "delete_persistent_menu") {
      const res = await managePersistentMenu({ action: "delete", pageId, accessToken: token });
      return NextResponse.json({ success: true, result: res });
    }

    if (action === "moderate_comment") {
      const { commentId, moderationAction } = body;
      if (!commentId || !isValidMetaId(String(commentId))) {
        return NextResponse.json({ error: "Valid commentId is required." }, { status: 400 });
      }
      if (!["hide", "unhide", "delete"].includes(moderationAction)) {
        return NextResponse.json({ error: "moderationAction must be hide, unhide, or delete." }, { status: 400 });
      }
      const res = await moderateComment({
        commentId: String(commentId),
        action: moderationAction,
        accessToken: token,
      });
      return NextResponse.json({ success: true, result: res });
    }

    if (action === "reply_mention") {
      const { mediaId, commentId, message } = body;
      if (!mediaId || !isValidMetaId(String(mediaId)) || !message?.trim()) {
        return NextResponse.json({ error: "mediaId and reply message are required." }, { status: 400 });
      }
      if (commentId !== undefined && commentId !== null && !isValidMetaId(String(commentId))) {
        return NextResponse.json({ error: "Invalid commentId format." }, { status: 400 });
      }
      const res = await replyToMention({
        instagramId: credentials.instagramUserId,
        mediaId: String(mediaId),
        commentId: commentId ? String(commentId) : undefined,
        message: String(message).trim(),
        accessToken: credentials.accessToken,
      });
      return NextResponse.json({ success: true, result: res });
    }

    return NextResponse.json({ error: `Unsupported action: ${action}` }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to update DM basics setting.") },
      { status: 500 }
    );
  }
}
