import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getUserInstagramCredentials } from "@/lib/meta/user-account";
import { isSafePublicUrl, isValidMetaId, sanitizeErrorMessage } from "@/lib/security/sanitize";
import { transcodeAudioUrlToM4a } from "@/lib/cloudinary/upload";
import { deleteCloudinaryAssetsByUrls } from "@/lib/cloudinary/delete";
import { getUserCloudinaryFolder } from "@/lib/cloudinary/user-folder";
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

      let resolvedAttachmentUrl = attachmentUrl;
      if (
        attachmentType === "audio" &&
        resolvedAttachmentUrl &&
        !/\.(m4a|wav|aac|mp4)(\?.*)?$/i.test(resolvedAttachmentUrl)
      ) {
        try {
          resolvedAttachmentUrl = await transcodeAudioUrlToM4a(resolvedAttachmentUrl);
        } catch (transcodeErr: any) {
          console.warn("[DM Audio Transcode] Falling back cleanly:", transcodeErr?.message);
          return NextResponse.json(
            {
              error:
                "Voice notes require M4A, AAC, or WAV audio. Upload or record your voice note directly in the inbox to auto-convert.",
            },
            { status: 400 }
          );
        }
      }

      const res = await sendInstagramDM({
        recipientId,
        messageText,
        attachmentType,
        attachmentUrl: resolvedAttachmentUrl,
        attachmentId,
        replyToMessageId,
        pageId: dmPageOrIgId,
        accessToken: dmToken,
      });

      // Clean up temporary Cloudinary media once Meta has received the message
      const cleanupUrls = [attachmentUrl, resolvedAttachmentUrl].filter(
        (u): u is string => typeof u === "string" && u.length > 0
      );
      if (cleanupUrls.length > 0) {
        try {
          const userFolder = await getUserCloudinaryFolder(user);
          await deleteCloudinaryAssetsByUrls(cleanupUrls, userFolder.prefix);
        } catch (cleanupErr) {
          console.warn("[DM Auto-Cleanup] Non-fatal error:", cleanupErr);
        }
      }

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
    const msg = String(err?.message || "");
    if (msg.toLowerCase().includes("outside of allowed window") || msg.includes("2018278")) {
      return NextResponse.json(
        {
          error:
            "24-hour DM reply period has ended for this user. Meta only allows replies within 24 hours of their last message — once they message or comment again, the window reopens.",
          code: "WINDOW_EXPIRED",
        },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: sanitizeErrorMessage(err, "Failed to process DM request.") }, { status: 500 });
  }
}
