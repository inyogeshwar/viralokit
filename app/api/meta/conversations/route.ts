import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getUserInstagramCredentials } from "@/lib/meta/user-account";
import { getConversations, getConversationMessages } from "@/lib/meta/messaging";
import { isValidMetaId, sanitizeErrorMessage } from "@/lib/security/sanitize";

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
        { error: "Meta credentials or Page ID not configured." },
        { status: 400 }
      );
    }

    const { searchParams } = new URL(request.url);
    const conversationId = searchParams.get("conversationId");
    const rawLimit = parseInt(searchParams.get("limit") || "20", 10);
    const limit = Math.min(Math.max(Number.isFinite(rawLimit) ? rawLimit : 20, 1), 100);

    if (conversationId) {
      if (!isValidMetaId(conversationId)) {
        return NextResponse.json({ error: "Invalid conversationId format." }, { status: 400 });
      }

      const messages = await getConversationMessages({
        conversationId,
        limit,
        accessToken: credentials.pageAccessToken,
      });
      return NextResponse.json({
        messages,
        myId: credentials.instagramUserId,
        myUsername: credentials.username,
      });
    }

    const conversations = await getConversations({
      limit,
      pageId: credentials.pageId,
      accessToken: credentials.pageAccessToken,
    });

    return NextResponse.json({
      conversations,
      myId: credentials.instagramUserId,
      myUsername: credentials.username,
      pageId: credentials.pageId,
    });
  } catch (err: any) {
    console.error("[Conversations API Error]:", err);
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to fetch conversations.") },
      { status: 500 }
    );
  }
}
