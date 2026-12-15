import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getUserInstagramCredentials } from "@/lib/meta/user-account";
import { isSafePublicUrl, isValidMetaId, sanitizeErrorMessage } from "@/lib/security/sanitize";
import { transcodeAudioUrlToM4a } from "@/lib/cloudinary/upload";
import { deleteCloudinaryAssetsByUrls } from "@/lib/cloudinary/delete";
import { getUserCloudinaryFolder } from "@/lib/cloudinary/user-folder";
import {
  sendButtonTemplate,
  sendInstagramDM,
  reactToMessage,
  sendSenderAction,
  sendQuickReplies,
} from "@/lib/meta/messaging";

interface DmAttachmentItem {
  attachmentType: "audio" | "file" | "image" | "video";
  attachmentUrl?: string;
  attachmentId?: string;
  name?: string;
}

function isWindowExpiredError(err: any): boolean {
  const msg = String(err?.message || "").toLowerCase();
  return msg.includes("outside of allowed window") || msg.includes("2018278");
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
        attachments,
        replyToMessageId,
      } = body;

      if (!isValidMetaId(recipientId)) {
        return NextResponse.json({ error: "Valid recipientId is required." }, { status: 400 });
      }

      const queue: DmAttachmentItem[] = [];
      if (Array.isArray(attachments)) {
        for (const item of attachments.slice(0, 6)) {
          const type = item?.attachmentType || item?.type;
          const url = typeof (item?.attachmentUrl ?? item?.url) === "string"
            ? String(item?.attachmentUrl ?? item?.url).trim()
            : "";
          if (type && (url || item?.attachmentId)) {
            queue.push({
              attachmentType: type,
              attachmentUrl: url || undefined,
              attachmentId: item?.attachmentId,
              name: typeof item?.name === "string" ? item.name.trim().slice(0, 40) : undefined,
            });
          }
        }
      }
      if (queue.length === 0 && attachmentType && (attachmentUrl || attachmentId)) {
        queue.push({
          attachmentType,
          attachmentUrl: typeof attachmentUrl === "string" ? attachmentUrl.trim() : undefined,
          attachmentId,
        });
      }

      for (const att of queue) {
        if (att.attachmentUrl && !(await isSafePublicUrl(att.attachmentUrl))) {
          return NextResponse.json(
            { error: "Invalid attachmentUrl. Must be a public HTTPS URL." },
            { status: 400 }
          );
        }
      }

      const trimmedText = typeof messageText === "string" ? messageText.trim() : "";
      if (!trimmedText && queue.length === 0) {
        return NextResponse.json(
          { error: "Message text or attachment is required." },
          { status: 400 }
        );
      }

      const results: any[] = [];
      const cloudinaryCleanupUrls: string[] = [];
      let textDelivered = false;

      // Send text first if there is text + attachments (or if no attachments)
      if (trimmedText) {
        const resText = await sendInstagramDM({
          recipientId,
          messageText: trimmedText,
          replyToMessageId,
          pageId: dmPageOrIgId,
          accessToken: dmToken,
        });
        results.push(resText);
        textDelivered = true;
      }

      for (let i = 0; i < queue.length; i++) {
        const att = queue[i];
        let resolvedUrl = att.attachmentUrl;

        if (
          att.attachmentType === "audio" &&
          resolvedUrl &&
          !/\.(m4a|wav|aac|mp4)(\?.*)?$/i.test(resolvedUrl)
        ) {
          try {
            resolvedUrl = await transcodeAudioUrlToM4a(resolvedUrl);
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

        const itemReplyTo = !textDelivered && i === 0 ? replyToMessageId : undefined;

        if (att.attachmentType === "file" && resolvedUrl) {
          // Instagram DM often restricts raw `file` attachments depending on login surface:
          // Try native file attachment first; on non-window rejection fall back to a clickable Button Template.
          let sentNativeFile = false;
          try {
            const fileRes = await sendInstagramDM({
              recipientId,
              attachmentType: "file",
              attachmentUrl: resolvedUrl,
              attachmentId: att.attachmentId,
              replyToMessageId: itemReplyTo,
              pageId: dmPageOrIgId,
              accessToken: dmToken,
            });
            results.push(fileRes);
            sentNativeFile = true;
          } catch (fileErr: any) {
            if (isWindowExpiredError(fileErr)) throw fileErr;
            const btnTitle = att.name ? att.name.replace(/\.pdf$/i, "").slice(0, 20) || "Open PDF" : "Open PDF";
            try {
              const btnRes = await sendButtonTemplate({
                recipientId,
                text: att.name ? `PDF: ${att.name}` : "Open your PDF document below:",
                buttons: [{ type: "web_url", title: btnTitle, url: resolvedUrl }],
                pageId: dmPageOrIgId,
                accessToken: dmToken,
              });
              results.push(btnRes);
            } catch (btnErr: any) {
              if (isWindowExpiredError(btnErr)) throw btnErr;
              const txtRes = await sendInstagramDM({
                recipientId,
                messageText: `📄 ${btnTitle}: ${resolvedUrl}`,
                pageId: dmPageOrIgId,
                accessToken: dmToken,
              });
              results.push(txtRes);
            }
          }
          // Only delete temporary Cloudinary files if Meta accepted native binary upload;
          // if delivered as a clickable URL/button, keep Supabase/Cloudinary URL alive so recipient can open it.
          if (sentNativeFile) {
            if (att.attachmentUrl) cloudinaryCleanupUrls.push(att.attachmentUrl);
            if (resolvedUrl) cloudinaryCleanupUrls.push(resolvedUrl);
          }
        } else {
          const mediaRes = await sendInstagramDM({
            recipientId,
            attachmentType: att.attachmentType,
            attachmentUrl: resolvedUrl,
            attachmentId: att.attachmentId,
            replyToMessageId: itemReplyTo,
            pageId: dmPageOrIgId,
            accessToken: dmToken,
          });
          results.push(mediaRes);
          if (att.attachmentUrl) cloudinaryCleanupUrls.push(att.attachmentUrl);
          if (resolvedUrl) cloudinaryCleanupUrls.push(resolvedUrl);
        }
      }

      // Clean up temporary Cloudinary media once Meta has received the message
      if (cloudinaryCleanupUrls.length > 0) {
        try {
          const userFolder = await getUserCloudinaryFolder(user);
          await deleteCloudinaryAssetsByUrls(cloudinaryCleanupUrls, userFolder.prefix);
        } catch (cleanupErr) {
          console.warn("[DM Auto-Cleanup] Non-fatal error:", cleanupErr);
        }
      }

      return NextResponse.json({ success: true, result: results.length === 1 ? results[0] : results });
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
    if (isWindowExpiredError(err)) {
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
