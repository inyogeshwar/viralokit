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
    const dmToken = credentials?.pageAccessToken || credentials?.accessToken;
    const dmPageOrIgId = credentials?.pageId || credentials?.instagramUserId;

    if (!credentials || !dmToken || !dmPageOrIgId) {
      return NextResponse.json(
        { error: "No Instagram account connected. Connect your account first." },
        { status: 400 }
      );
    }

    const accountIds = Array.from(
      new Set(
        [credentials.instagramUserId, credentials.igProfessionalId, credentials.igScopedId].filter(
          (id): id is string => Boolean(id)
        )
      )
    );

    const { searchParams } = new URL(request.url);
    const conversationId = searchParams.get("conversationId");
    const rawLimit = parseInt(searchParams.get("limit") || "20", 10);
    const limit = Math.min(Math.max(Number.isFinite(rawLimit) ? rawLimit : 20, 1), 100);

    if (conversationId) {
      if (!/^[a-zA-Z0-9_=-]{6,220}$/.test(conversationId)) {
        return NextResponse.json({ error: "Invalid conversationId format." }, { status: 400 });
      }

      const messages = await getConversationMessages({
        conversationId,
        limit,
        accessToken: dmToken,
      });
      return NextResponse.json({
        messages,
        myId: credentials.instagramUserId,
        accountIds,
        myUsername: credentials.username,
      });
    }

    const conversations = await getConversations({
      limit,
      pageId: dmPageOrIgId,
      accessToken: dmToken,
    });

    return NextResponse.json({
      conversations,
      myId: credentials.instagramUserId,
      accountIds,
      myUsername: credentials.username,
      pageId: dmPageOrIgId,
    });
  } catch (err: any) {
    console.error("[Conversations API Error]:", err);
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to fetch conversations.") },
      { status: 500 }
    );
  }
}
