import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getUserInstagramCredentials } from "@/lib/meta/user-account";
import { sanitizeErrorMessage } from "@/lib/security/sanitize";
import {
  getFacebookPageProfile,
  publishFacebookPost,
  publishFacebookPhoto,
  publishFacebookVideo,
  updateFacebookPost,
  updatePostAiDisclosure,
  deleteFacebookPost,
  createFacebookLiveVideo,
  getFacebookLiveVideos,
  endFacebookLiveVideo,
  getFacebookPosts,
} from "@/lib/meta/facebook";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }
    const credentials = await getUserInstagramCredentials(user.id);

    if (!credentials || !credentials.pageAccessToken || !credentials.pageId) {
      return NextResponse.json(
        { error: "Facebook Page credentials or Page ID not configured." },
        { status: 400 }
      );
    }

    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type") || "profile";
    const limit = parseInt(searchParams.get("limit") || "10", 10);

    if (type === "posts") {
      const posts = await getFacebookPosts({
        pageId: credentials.pageId,
        limit,
        accessToken: credentials.pageAccessToken,
      });
      return NextResponse.json({ posts });
    }

    if (type === "live") {
      const liveVideos = await getFacebookLiveVideos({
        pageId: credentials.pageId,
        limit,
        accessToken: credentials.pageAccessToken,
      });
      return NextResponse.json({ liveVideos });
    }

    const profile = await getFacebookPageProfile({
      pageId: credentials.pageId,
      accessToken: credentials.pageAccessToken,
    });

    return NextResponse.json({ profile });
  } catch (err: any) {
    console.error("[Facebook API Error]:", err);
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to fetch Facebook data.") },
      { status: 500 }
    );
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

    if (!credentials || !credentials.pageAccessToken || !credentials.pageId) {
      return NextResponse.json(
        { error: "Facebook Page credentials or Page ID not configured." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { action = "post" } = body;

    if (action === "post") {
      const { message, link } = body;
      if (!message) {
        return NextResponse.json({ error: "Post message is required." }, { status: 400 });
      }

      const res = await publishFacebookPost({
        pageId: credentials.pageId,
        message,
        link,
        accessToken: credentials.pageAccessToken,
      });

      return NextResponse.json(res);
    }

    if (action === "photo") {
      const { photoUrl, caption } = body;
      if (!photoUrl) {
        return NextResponse.json({ error: "photoUrl is required." }, { status: 400 });
      }

      const res = await publishFacebookPhoto({
        pageId: credentials.pageId,
        photoUrl,
        caption,
        accessToken: credentials.pageAccessToken,
      });

      return NextResponse.json(res);
    }

    if (action === "video") {
      const { videoUrl, title, description } = body;
      if (!videoUrl) {
        return NextResponse.json({ error: "videoUrl is required." }, { status: 400 });
      }

      const res = await publishFacebookVideo({
        pageId: credentials.pageId,
        videoUrl,
        title,
        description,
        accessToken: credentials.pageAccessToken,
      });

      return NextResponse.json(res);
    }

    if (action === "edit") {
      const { postId, message } = body;
      if (!postId || !message) {
        return NextResponse.json({ error: "postId and message are required." }, { status: 400 });
      }

      const res = await updateFacebookPost({
        postId: String(postId),
        message: String(message),
        accessToken: credentials.pageAccessToken,
      });

      return NextResponse.json(res);
    }

    if (action === "ai_disclosure") {
      const { postId, isAiGenerated } = body;
      if (!postId) {
        return NextResponse.json({ error: "postId is required." }, { status: 400 });
      }

      const res = await updatePostAiDisclosure({
        postId: String(postId),
        isAiGenerated: Boolean(isAiGenerated),
        accessToken: credentials.pageAccessToken,
      });

      return NextResponse.json(res);
    }

    if (action === "delete") {
      const { postId } = body;
      if (!postId) {
        return NextResponse.json({ error: "postId is required." }, { status: 400 });
      }

      const res = await deleteFacebookPost({
        postId: String(postId),
        accessToken: credentials.pageAccessToken,
      });

      return NextResponse.json(res);
    }

    if (action === "live_create") {
      const { title, description, status } = body;
      const res = await createFacebookLiveVideo({
        pageId: credentials.pageId,
        title: title ? String(title) : undefined,
        description: description ? String(description) : undefined,
        status: status === "UNPUBLISHED" ? "UNPUBLISHED" : "LIVE_NOW",
        accessToken: credentials.pageAccessToken,
      });
      return NextResponse.json(res);
    }

    if (action === "live_end") {
      const { liveVideoId } = body;
      if (!liveVideoId) {
        return NextResponse.json({ error: "liveVideoId is required." }, { status: 400 });
      }
      const res = await endFacebookLiveVideo({
        liveVideoId: String(liveVideoId),
        accessToken: credentials.pageAccessToken,
      });
      return NextResponse.json(res);
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (err: any) {
    console.error("[Facebook Publish Error]:", err);
    const rawMsg = String(err?.message || "");
    const isPermErr =
      rawMsg.toLowerCase().includes("permission") || rawMsg.includes('"code":200') || rawMsg.includes('"code":10');
    return NextResponse.json(
      {
        error: isPermErr
          ? "Missing Facebook permission ('publish_video'). Disconnect & reconnect Facebook Page via OAuth in Channels to grant Video & Live permissions."
          : sanitizeErrorMessage(err, "Failed to publish to Facebook."),
      },
      { status: isPermErr ? 403 : 500 }
    );
  }
}
