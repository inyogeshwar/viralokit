import { graphRequest, sendButtonTemplate, sendInstagramDM } from "./messaging";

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
  attachmentType?: "audio" | "file" | "image" | "video";
  attachmentUrl?: string;
  attachmentId?: string;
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

async function sendCommentPrivateMessages(params: {
  pageId: string;
  commentId: string;
  commenterId?: string | null;
  accessToken: string;
  text: string;
  buttonLabel?: string;
  buttonUrl?: string;
  attachmentType?: "audio" | "file" | "image" | "video";
  attachmentUrl?: string;
  attachmentId?: string;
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

  const isFileAttachment = params.attachmentType === "file" && Boolean(params.attachmentUrl);
  const effectiveButtonLabel = params.buttonLabel || (isFileAttachment ? "Open PDF / File" : undefined);
  const effectiveButtonUrl = params.buttonUrl || (isFileAttachment ? params.attachmentUrl : undefined);
  let effectiveText = params.text || "";
  if (isFileAttachment && params.buttonUrl && params.attachmentUrl && params.attachmentUrl !== params.buttonUrl) {
    effectiveText = effectiveText
      ? `${effectiveText}\n\n📄 File: ${params.attachmentUrl}`
      : `📄 File: ${params.attachmentUrl}`;
  }

  let usedCommentReply = false;

  if (effectiveButtonLabel && effectiveButtonUrl) {
    try {
      await sendButtonTemplate({
        commentId: params.commentId,
        text: effectiveText || "Here is your link!",
        buttons: [{ type: "web_url", title: effectiveButtonLabel, url: effectiveButtonUrl }],
        pageId: params.pageId,
        accessToken: params.accessToken,
      });
      usedCommentReply = true;
    } catch {
      const combinedText = effectiveText
        ? `${effectiveText}\n\n🔗 ${effectiveButtonLabel}: ${effectiveButtonUrl}`
        : `${effectiveButtonLabel}: ${effectiveButtonUrl}`;
      await sendPrivateReply({ text: combinedText });
      usedCommentReply = true;
    }
  } else if (effectiveText) {
    await sendPrivateReply({ text: effectiveText });
    usedCommentReply = true;
  }

  // Instagram DM only supports image, video, audio attachments (not "file"/PDF) and only 1 comment_id Private Reply per comment.
  if (!isFileAttachment && params.attachmentType && (params.attachmentId || params.attachmentUrl)) {
    if (!usedCommentReply) {
      await sendPrivateReply({
        attachment: {
          type: params.attachmentType,
          payload: params.attachmentId
            ? { attachment_id: params.attachmentId }
            : { url: params.attachmentUrl, is_reusable: true },
        },
      });
    } else if (params.commenterId) {
      try {
        await sendInstagramDM({
          recipientId: params.commenterId,
          attachmentType: params.attachmentType,
          attachmentUrl: params.attachmentUrl,
          attachmentId: params.attachmentId,
          pageId: params.pageId,
          accessToken: params.accessToken,
        });
      } catch (attErr: any) {
        // Fallback: send direct URL text if media attachment or 24h DM window rejects
        if (params.attachmentUrl) {
          await sendInstagramDM({
            recipientId: params.commenterId,
            messageText: `📎 Attachment: ${params.attachmentUrl}`,
            pageId: params.pageId,
            accessToken: params.accessToken,
          }).catch(() => {
            console.warn("[funnel] Secondary attachment DM skipped:", attErr?.message);
          });
        }
      }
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
 * Executes a ManyChat/Superprofile-style Follow-to-Unlock Growth Funnel
 * across comments of a post or Reel.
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
    attachmentType?: "audio" | "file" | "image" | "video";
    attachmentUrl?: string;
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
    });
    return { matched: true, status: "UNLOCKED_CONTENT_SENT", isFollower: isFollowing };
  }
}
