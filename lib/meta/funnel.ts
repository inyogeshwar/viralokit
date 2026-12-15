import {
  graphRequest,
  sendButtonTemplate,
  sendGenericTemplate,
  sendInstagramDM,
} from "./messaging";

export type FunnelAttachmentType = "audio" | "file" | "image" | "video";

export interface FunnelAttachment {
  type: FunnelAttachmentType;
  url: string;
  name?: string;
}

export interface FunnelOptions {
  mediaId?: string;
  keyword: string;
  excludedKeywords?: string;
  publicReplyTemplate?: string;
  publicReplyVariations?: string[];
  likeMatchingComments?: boolean;
  requireFollow?: boolean;
  followGateMessage?: string;
  unlockedContentText: string;
  buttonLabel?: string;
  buttonUrl?: string;
  attachmentType?: FunnelAttachmentType;
  attachmentUrl?: string;
  attachmentId?: string;
  attachments?: FunnelAttachment[];
  skipCommentIds?: Set<string>;
  pageId: string;
  instagramId: string;
  accessToken: string;
}

export interface FunnelResult {
  comment_id: string;
  username: string;
  comment_text: string;
  liked: boolean;
  public_reply_sent: boolean;
  dm_sent: boolean;
  status: string;
  is_follower?: boolean;
  error?: string;
}

const VALID_ATT_TYPES = new Set<FunnelAttachmentType>(["file", "image", "video", "audio"]);

export function inferAttachmentTypeFromUrl(url: string): FunnelAttachmentType {
  const clean = url.split("?")[0].toLowerCase();
  if (clean.endsWith(".pdf")) return "file";
  if (/\.(mp4|mov|m4v|webm)$/.test(clean)) return "video";
  if (/\.(m4a|mp3|wav|aac|ogg)$/.test(clean)) return "audio";
  if (/\.(jpg|jpeg|png|webp|gif|heic)$/.test(clean)) return "image";
  return "file";
}

export function normalizeFunnelAttachments(
  attachments?: unknown,
  legacyType?: string | null,
  legacyUrl?: string | null
): FunnelAttachment[] {
  const result: FunnelAttachment[] = [];
  const seenUrls = new Set<string>();

  const pushItem = (rawType: unknown, rawUrl: unknown, rawName?: unknown) => {
    const url = typeof rawUrl === "string" ? rawUrl.trim() : "";
    if (!url || seenUrls.has(url)) return;
    seenUrls.add(url);

    const candidateType = typeof rawType === "string" ? rawType.trim().toLowerCase() : "";
    const resolvedType: FunnelAttachmentType = VALID_ATT_TYPES.has(
      candidateType as FunnelAttachmentType
    )
      ? (candidateType as FunnelAttachmentType)
      : inferAttachmentTypeFromUrl(url);

    const name =
      typeof rawName === "string" && rawName.trim()
        ? rawName.trim().slice(0, 60)
        : undefined;

    result.push(name ? { type: resolvedType, url, name } : { type: resolvedType, url });
  };

  if (Array.isArray(attachments)) {
    for (const item of attachments) {
      if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>;
        pushItem(obj.type, obj.url, obj.name);
      }
    }
  }

  if (legacyUrl) {
    pushItem(legacyType, legacyUrl);
  }

  return result.slice(0, 5);
}

function makeFileButtonTitle(att: FunnelAttachment, index: number, totalFiles: number): string {
  if (att.name) {
    const clean = att.name.replace(/\.pdf$/i, "").trim();
    if (clean.length > 0) {
      return clean.slice(0, 20);
    }
  }
  return totalFiles > 1 ? `Open PDF ${index + 1}` : "Open PDF";
}

function isWindowError(err: any): boolean {
  const msg = String(err?.message || "").toLowerCase();
  return (
    msg.includes("outside of allowed window") ||
    msg.includes("2018278") ||
    msg.includes("(#10)")
  );
}

function chunkButtons<T>(items: T[], size = 3): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

/**
 * Checks whether an Instagram user follows your account.
 */
export async function checkUserFollowsAccount(
  userId: string,
  accessToken: string
): Promise<{ isFollowing: boolean; username?: string; name?: string }> {
  try {
    const res = await graphRequest({
      endpoint: `/${userId}?fields=is_user_follow_business,is_business_follow_user,name,username`,
      accessToken,
    });
    return {
      isFollowing: Boolean(res.is_user_follow_business),
      username: res.username,
      name: res.name,
    };
  } catch (err: any) {
    console.warn(`[checkUserFollowsAccount] Could not query follow status for ${userId}:`, err?.message);
    return { isFollowing: false };
  }
}

/**
 * Like a comment on Instagram.
 * Note: Meta Instagram Graph API does not expose a comment-like write edge,
 * so this returns cleanly without issuing an invalid Graph request.
 */
export async function likeComment(_commentId: string, _instagramId: string, _accessToken: string) {
  return { unsupported: true };
}

/**
 * Delivers unlocked Auto-DM content (buttons, PDF links, images, videos, voice notes)
 * inside an open 24h DM conversation (Postback, Ice Breaker, or "DONE" follow-gate reply).
 */
export async function deliverFunnelDmToUser({
  funnel,
  recipientId,
  pageId,
  accessToken,
}: {
  funnel: any;
  recipientId: string;
  pageId: string;
  accessToken: string;
}) {
  const unlockedText = String(
    funnel.unlocked_content_text || funnel.unlockedContentText || ""
  ).replace(/\{username\}/gi, "there");

  const resolvedAttachments = normalizeFunnelAttachments(
    funnel.attachments,
    funnel.attachment_type || funnel.attachmentType,
    funnel.attachment_url || funnel.attachmentUrl
  );

  const fileAttachments = resolvedAttachments.filter((a) => a.type === "file");
  const mediaAttachments = resolvedAttachments.filter((a) => a.type !== "file");

  const buttons: Array<{ type: "web_url"; title: string; url: string }> = [];
  const btnLabel = funnel.button_label || funnel.buttonLabel;
  const btnUrl = funnel.button_url || funnel.buttonUrl;
  const seenButtonUrls = new Set<string>();

  if (btnLabel && btnUrl) {
    buttons.push({
      type: "web_url",
      title: String(btnLabel).trim().slice(0, 20),
      url: String(btnUrl).trim(),
    });
    seenButtonUrls.add(String(btnUrl).trim());
  }

  fileAttachments.forEach((att, idx) => {
    if (!seenButtonUrls.has(att.url)) {
      seenButtonUrls.add(att.url);
      buttons.push({
        type: "web_url",
        title: makeFileButtonTitle(att, idx, fileAttachments.length),
        url: att.url,
      });
    }
  });

  const buttonBatches = chunkButtons(buttons, 3);
  let consumedImageIndex = -1;

  // Use Meta Generic Template when we have 1 image + <=3 buttons + compact text (<=160 chars)
  if (
    buttonBatches.length === 1 &&
    mediaAttachments.length === 1 &&
    mediaAttachments[0].type === "image" &&
    unlockedText.length <= 160
  ) {
    try {
      await sendGenericTemplate({
        recipientId,
        elements: [
          {
            title: unlockedText.slice(0, 80) || "Here is your link!",
            subtitle: unlockedText.length > 80 ? unlockedText.slice(80, 160) : undefined,
            imageUrl: mediaAttachments[0].url,
            defaultActionUrl: buttonBatches[0][0]?.url,
            buttons: buttonBatches[0],
          },
        ],
        pageId,
        accessToken,
      });
      consumedImageIndex = 0;
    } catch {
      // Fallback smoothly to Button Template + separate image DM below
    }
  }

  if (consumedImageIndex === -1 && buttonBatches.length > 0) {
    for (let i = 0; i < buttonBatches.length; i++) {
      const batch = buttonBatches[i];
      const batchText = i === 0 ? unlockedText || "Here is your link!" : "Additional files:";
      try {
        await sendButtonTemplate({
          recipientId,
          text: batchText,
          buttons: batch,
          pageId,
          accessToken,
        });
      } catch {
        const lines = batch.map((b) => `🔗 ${b.title}: ${b.url}`).join("\n");
        const combined = i === 0 && unlockedText ? `${unlockedText}\n\n${lines}` : lines;
        await sendInstagramDM({ recipientId, messageText: combined, pageId, accessToken });
      }
    }
  } else if (consumedImageIndex === -1 && unlockedText) {
    await sendInstagramDM({ recipientId, messageText: unlockedText, pageId, accessToken });
  }

  for (let i = 0; i < mediaAttachments.length; i++) {
    if (i === consumedImageIndex) continue;
    const mediaAtt = mediaAttachments[i];
    try {
      await sendInstagramDM({
        recipientId,
        attachmentType: mediaAtt.type,
        attachmentUrl: mediaAtt.url,
        pageId,
        accessToken,
      });
    } catch (attErr: any) {
      if (isWindowError(attErr)) break;
      await sendInstagramDM({
        recipientId,
        messageText: `📎 Attachment: ${mediaAtt.url}`,
        pageId,
        accessToken,
      }).catch(() => {});
    }
  }
}

async function sendCommentPrivateMessages(params: {
  pageId: string;
  commentId: string;
  commenterId?: string | null;
  accessToken: string;
  text: string;
  buttonLabel?: string;
  buttonUrl?: string;
  attachmentType?: FunnelAttachmentType;
  attachmentUrl?: string;
  attachmentId?: string;
  attachments?: FunnelAttachment[];
}) {
  const sendPrivateReply = (message: any) =>
    graphRequest({
      endpoint: `/${params.pageId}/messages`,
      method: "POST",
      data: {
        recipient: { comment_id: params.commentId },
        message,
      },
      isJson: true,
      accessToken: params.accessToken,
    });

  const resolvedAttachments = normalizeFunnelAttachments(
    params.attachments,
    params.attachmentType,
    params.attachmentUrl
  );
  const fileAttachments = resolvedAttachments.filter((a) => a.type === "file");
  const mediaAttachments = resolvedAttachments.filter((a) => a.type !== "file");

  const buttons: Array<{ type: "web_url"; title: string; url: string }> = [];
  const seenButtonUrls = new Set<string>();
  if (params.buttonLabel && params.buttonUrl) {
    buttons.push({
      type: "web_url",
      title: params.buttonLabel.trim().slice(0, 20),
      url: params.buttonUrl.trim(),
    });
    seenButtonUrls.add(params.buttonUrl.trim());
  }
  fileAttachments.forEach((att, idx) => {
    if (!seenButtonUrls.has(att.url)) {
      seenButtonUrls.add(att.url);
      buttons.push({
        type: "web_url",
        title: makeFileButtonTitle(att, idx, fileAttachments.length),
        url: att.url,
      });
    }
  });

  // Instagram allows ONLY 1 Private Reply referencing `comment_id`.
  // Pack up to 3 Web URL buttons (CTA + PDFs) in that first guaranteed card.
  const firstBatch = buttons.slice(0, 3);
  const overflowButtons = buttons.slice(3);
  const overflowText =
    overflowButtons.length > 0
      ? "\n\n" + overflowButtons.map((b) => `📄 ${b.title}: ${b.url}`).join("\n")
      : "";
  const effectiveText = (params.text || "") + overflowText;

  let usedCommentReply = false;
  let consumedCommentImage = false;

  if (
    firstBatch.length > 0 &&
    overflowButtons.length === 0 &&
    mediaAttachments.length === 1 &&
    mediaAttachments[0].type === "image" &&
    effectiveText.length <= 160
  ) {
    try {
      await sendGenericTemplate({
        commentId: params.commentId,
        elements: [
          {
            title: effectiveText.slice(0, 80) || "Here is your link!",
            subtitle: effectiveText.length > 80 ? effectiveText.slice(80, 160) : undefined,
            imageUrl: mediaAttachments[0].url,
            defaultActionUrl: firstBatch[0]?.url,
            buttons: firstBatch,
          },
        ],
        pageId: params.pageId,
        accessToken: params.accessToken,
      });
      usedCommentReply = true;
      consumedCommentImage = true;
    } catch {
      // Fallback to Button Template below
    }
  }

  if (!usedCommentReply && firstBatch.length > 0) {
    try {
      await sendButtonTemplate({
        commentId: params.commentId,
        text: effectiveText || "Here are your files & links!",
        buttons: firstBatch,
        pageId: params.pageId,
        accessToken: params.accessToken,
      });
      usedCommentReply = true;
    } catch {
      const lines = firstBatch.map((b) => `🔗 ${b.title}: ${b.url}`).join("\n");
      const combinedText = effectiveText ? `${effectiveText}\n\n${lines}` : lines;
      await sendPrivateReply({ text: combinedText });
      usedCommentReply = true;
    }
  } else if (!usedCommentReply && effectiveText.trim()) {
    await sendPrivateReply({ text: effectiveText });
    usedCommentReply = true;
  }

  // Send native media attachments (image, video, audio) sequentially
  for (let i = 0; i < mediaAttachments.length; i++) {
    if (consumedCommentImage && i === 0) continue;
    const mediaAtt = mediaAttachments[i];
    if (!usedCommentReply && i === 0) {
      await sendPrivateReply({
        attachment: {
          type: mediaAtt.type,
          payload:
            params.attachmentId && mediaAttachments.length === 1
              ? { attachment_id: params.attachmentId }
              : { url: mediaAtt.url, is_reusable: true },
        },
      });
      usedCommentReply = true;
      continue;
    }

    if (!params.commenterId) continue;

    try {
      await sendInstagramDM({
        recipientId: params.commenterId,
        attachmentType: mediaAtt.type,
        attachmentUrl: mediaAtt.url,
        attachmentId: i === 0 ? params.attachmentId : undefined,
        pageId: params.pageId,
        accessToken: params.accessToken,
      });
    } catch (attErr: any) {
      if (isWindowError(attErr)) {
        console.warn("[funnel] Secondary media DM skipped (no 24h DM window yet):", attErr?.message);
        break;
      }
      await sendInstagramDM({
        recipientId: params.commenterId,
        messageText: `📎 Attachment: ${mediaAtt.url}`,
        pageId: params.pageId,
        accessToken: params.accessToken,
      }).catch(() => {
        console.warn("[funnel] Secondary attachment DM skipped:", attErr?.message);
      });
    }
  }
}

function hasExcludedKeyword(commentText: string, excludedKeywords?: string): boolean {
  if (!excludedKeywords) return false;
  const lower = commentText.toLowerCase();
  const excludedList = excludedKeywords
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return excludedList.some((word) => lower.includes(word));
}

function pickPublicReply(template?: string, variations?: string[]): string | null {
  const cleanVariations = (variations || []).map((v) => v?.trim()).filter(Boolean);
  if (cleanVariations.length > 0) {
    return cleanVariations[Math.floor(Math.random() * cleanVariations.length)];
  }
  return template?.trim() || null;
}

/**
 * Reply to a comment on Instagram
 */
export async function replyToComment(commentId: string, message: string, accessToken: string) {
  return graphRequest({
    endpoint: `/${commentId}/replies`,
    method: "POST",
    data: { message },
    accessToken,
  });
}

/**
 * Executes a Follow-to-Unlock Growth Funnel across comments of a post or Reel.
 */
export async function runCommentGrowthFunnel(opts: FunnelOptions): Promise<{
  mediaId: string;
  keyword: string;
  totalCommentsChecked: number;
  matchingCommentsFound: number;
  processedCount: number;
  results: FunnelResult[];
}> {
  let targetMediaId: string = opts.mediaId || "";
  if (!targetMediaId || targetMediaId.toLowerCase() === "latest") {
    const mediaRes = await graphRequest({
      endpoint: `/${opts.instagramId}/media?fields=id&limit=1`,
      accessToken: opts.accessToken,
    });
    if (!mediaRes.data || mediaRes.data.length === 0) {
      throw new Error("No media posts found on the Instagram account.");
    }
    targetMediaId = String(mediaRes.data[0].id);
  }

  const keywordLower = opts.keyword.trim().toLowerCase();
  const commentsRes = await graphRequest({
    endpoint: `/${targetMediaId}/comments?fields=id,text,timestamp,username,from&limit=30`,
    accessToken: opts.accessToken,
  });

  const allComments: any[] = commentsRes.data || [];
  const matchingComments = allComments.filter((c) => {
    if (opts.skipCommentIds && c?.id && opts.skipCommentIds.has(String(c.id))) {
      return false;
    }
    const text = (c.text || "").toLowerCase();
    return text.includes(keywordLower) && !hasExcludedKeyword(text, opts.excludedKeywords);
  });

  const processed: FunnelResult[] = [];
  const followGatePrompt =
    opts.followGateMessage ||
    `Hey @{username}! 👋 Thanks for commenting! To unlock your exclusive resource, please follow our account first! Once followed, reply 'DONE' here to get it 🎁`;

  for (const comment of matchingComments) {
    const commentId = comment.id;
    const commenterUsername = comment.username || (comment.from ? comment.from.username : "there");
    const commenterId = comment.from ? comment.from.id : null;

    const log: FunnelResult = {
      comment_id: commentId,
      username: commenterUsername,
      comment_text: comment.text,
      liked: false,
      public_reply_sent: false,
      dm_sent: false,
      status: "",
    };

    // 1. Auto-like matching comment (skipped cleanly if Graph edge is unsupported)
    if (opts.likeMatchingComments !== false) {
      const likeRes = await likeComment(commentId, opts.instagramId, opts.accessToken);
      log.liked = !Boolean((likeRes as any)?.unsupported);
    }

    // 2. Post public reply (randomly rotated across up to 3 variations if supplied)
    const selectedPublicReply = pickPublicReply(opts.publicReplyTemplate, opts.publicReplyVariations);
    if (selectedPublicReply) {
      try {
        const replyText = selectedPublicReply.replace(/\{username\}/gi, commenterUsername);
        await replyToComment(commentId, replyText, opts.accessToken);
        log.public_reply_sent = true;
      } catch (e: any) {
        log.error = (log.error ? `${log.error}; ` : "") + `Public reply error: ${e.message}`;
      }
    }

    // 3. Follow Verification Gate
    let isFollowing = false;
    if (opts.requireFollow !== false && commenterId) {
      const check = await checkUserFollowsAccount(commenterId, opts.accessToken);
      isFollowing = check.isFollowing;
    } else {
      isFollowing = true;
    }
    log.is_follower = isFollowing;

    // 4. Send Direct Message (Follow Gate or Unlocked Resource)
    try {
      if (!isFollowing && opts.requireFollow !== false) {
        const gateText = followGatePrompt.replace(/\{username\}/gi, commenterUsername);
        await graphRequest({
          endpoint: `/${opts.pageId}/messages`,
          method: "POST",
          data: {
            recipient: { comment_id: commentId },
            message: { text: gateText },
          },
          isJson: true,
          accessToken: opts.accessToken,
        });
        log.dm_sent = true;
        log.status = "FOLLOW_GATE_SENT";
      } else {
        const unlockedText = opts.unlockedContentText.replace(/\{username\}/gi, commenterUsername);
        await sendCommentPrivateMessages({
          pageId: opts.pageId,
          commentId,
          commenterId,
          accessToken: opts.accessToken,
          text: unlockedText,
          buttonLabel: opts.buttonLabel,
          buttonUrl: opts.buttonUrl,
          attachmentType: opts.attachmentType,
          attachmentUrl: opts.attachmentUrl,
          attachmentId: opts.attachmentId,
          attachments: opts.attachments,
        });
        log.dm_sent = true;
        log.status = "UNLOCKED_CONTENT_SENT";
      }
    } catch (e: any) {
      log.error = (log.error ? `${log.error}; ` : "") + `DM delivery error: ${e.message}`;
      log.status = "DM_FAILED";
    }

    processed.push(log);
  }

  return {
    mediaId: targetMediaId,
    keyword: opts.keyword,
    totalCommentsChecked: allComments.length,
    matchingCommentsFound: matchingComments.length,
    processedCount: processed.length,
    results: processed,
  };
}

/**
 * Handles a single real-time comment event received via Meta Webhooks in <1s.
 */
export async function processWebhookComment({
  commentId,
  commentText,
  commenterId,
  commenterUsername,
  funnel,
  pageId,
  instagramId,
  accessToken,
}: {
  commentId: string;
  commentText: string;
  commenterId?: string;
  commenterUsername: string;
  funnel: {
    keyword: string;
    excludedKeywords?: string;
    publicReplyTemplate?: string;
    publicReplyVariations?: string[];
    requireFollow?: boolean;
    followGateMessage?: string;
    unlockedContentText: string;
    buttonLabel?: string;
    buttonUrl?: string;
    attachmentType?: FunnelAttachmentType;
    attachmentUrl?: string;
    attachments?: FunnelAttachment[];
  };
  pageId: string;
  instagramId: string;
  accessToken: string;
}) {
  const keywordLower = funnel.keyword.trim().toLowerCase();
  if (!commentText.toLowerCase().includes(keywordLower) || hasExcludedKeyword(commentText, funnel.excludedKeywords)) {
    return { matched: false };
  }

  // 1. Auto-like
  try {
    await likeComment(commentId, instagramId, accessToken);
  } catch (err) {
    console.warn("[webhook] likeComment failed:", err);
  }

  // 2. Public reply (randomly rotated across variations if configured)
  const selectedReply = pickPublicReply(funnel.publicReplyTemplate, funnel.publicReplyVariations);
  if (selectedReply) {
    try {
      const reply = selectedReply.replace(/\{username\}/gi, commenterUsername);
      await replyToComment(commentId, reply, accessToken);
    } catch (err) {
      console.warn("[webhook] replyToComment failed:", err);
    }
  }

  // 3. Follow check
  let isFollowing = false;
  if (funnel.requireFollow !== false && commenterId) {
    const check = await checkUserFollowsAccount(commenterId, accessToken);
    isFollowing = check.isFollowing;
  } else {
    isFollowing = true;
  }

  // 4. Send DM
  if (!isFollowing && funnel.requireFollow !== false) {
    const gateText = (
      funnel.followGateMessage ||
      `Hey @{username}! 👋 Follow our account first to unlock this exclusive resource! Once followed, reply 'DONE' 🎁`
    ).replace(/\{username\}/gi, commenterUsername);

    await graphRequest({
      endpoint: `/${pageId}/messages`,
      method: "POST",
      data: {
        recipient: { comment_id: commentId },
        message: { text: gateText },
      },
      isJson: true,
      accessToken,
    });
    return { matched: true, status: "FOLLOW_GATE_SENT", isFollower: false };
  } else {
    const unlockedText = funnel.unlockedContentText.replace(/\{username\}/gi, commenterUsername);
    await sendCommentPrivateMessages({
      pageId,
      commentId,
      commenterId,
      accessToken,
      text: unlockedText,
      buttonLabel: funnel.buttonLabel,
      buttonUrl: funnel.buttonUrl,
      attachmentType: funnel.attachmentType,
      attachmentUrl: funnel.attachmentUrl,
      attachments: funnel.attachments,
    });
    return { matched: true, status: "UNLOCKED_CONTENT_SENT", isFollower: isFollowing };
  }
}
