import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getUserInstagramCredentials } from "@/lib/meta/user-account";
import { isSafePublicUrl, isValidMetaId, sanitizeErrorMessage } from "@/lib/security/sanitize";
import {
  sendInstagramDM,
  reactToMessage,
  sendSenderAction,
  sendQuickReplies,
} from "@/lib/meta/messaging";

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
    const dmToken = credentials?.pageAccessToken || credentials?.accessToken;
    const dmPageOrIgId = credentials?.pageId || credentials?.instagramUserId;

    if (!credentials || !dmToken || !dmPageOrIgId) {
      return NextResponse.json(
        { error: "No Instagram account connected. Connect your account first." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { action = "send_dm" } = body;

    if (action === "send_dm") {
      const {
        recipientId,
        messageText,
        attachmentType,
        attachmentUrl,
        attachmentId,
        replyToMessageId,
      } = body;

      if (!isValidMetaId(recipientId)) {
        return NextResponse.json({ error: "Valid recipientId is required." }, { status: 400 });
      }
      if (attachmentUrl && !(await isSafePublicUrl(attachmentUrl))) {
        return NextResponse.json({ error: "Invalid attachmentUrl. Must be a public HTTPS URL." }, { status: 400 });
      }

      const res = await sendInstagramDM({
        recipientId,
        messageText,
        attachmentType,
        attachmentUrl,
        attachmentId,
        replyToMessageId,
        pageId: dmPageOrIgId,
        accessToken: dmToken,
      });

      return NextResponse.json({ success: true, result: res });
    }

    if (action === "react") {
      const { recipientId, messageId, reaction = "❤️", reactionAction = "react" } = body;

      if (!isValidMetaId(recipientId) || !messageId || typeof messageId !== "string") {
        return NextResponse.json(
          { error: "Valid recipientId and messageId are required for reactions." },
          { status: 400 }
        );
      }

      const res = await reactToMessage({
        recipientId,
        messageId,
        reaction,
        action: reactionAction,
        pageId: dmPageOrIgId,
        accessToken: dmToken,
      });

      return NextResponse.json({ success: true, result: res });
    }

    if (action === "sender_action") {
      const { recipientId, senderAction } = body;

      if (!isValidMetaId(recipientId) || !senderAction) {
        return NextResponse.json(
          { error: "Valid recipientId and senderAction are required." },
          { status: 400 }
        );
      }

      const res = await sendSenderAction({
        recipientId,
        action: senderAction,
        pageId: dmPageOrIgId,
        accessToken: dmToken,
      });

      return NextResponse.json({ success: true, result: res });
    }

    if (action === "quick_replies") {
      const { recipientId, messageText, quickReplies } = body;

      const res = await sendQuickReplies({
        recipientId,
        messageText,
        quickReplies,
        pageId: dmPageOrIgId,
        accessToken: dmToken,
      });

      return NextResponse.json({ success: true, result: res });
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (err: any) {
    console.error("[DM API Error]:", err);
    return NextResponse.json({ error: sanitizeErrorMessage(err, "Failed to process DM request.") }, { status: 500 });
  }
}
