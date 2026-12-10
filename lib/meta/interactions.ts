import { getMetaGraphUrl } from "@/lib/config";

export async function getMediaComments(mediaId: string, accessToken: string) {
  const base = getMetaGraphUrl(`${mediaId}/comments`, accessToken);
  const url = `${base}?fields=id,text,timestamp,username,from&access_token=${encodeURIComponent(accessToken)}`;
  const res = await fetch(url);

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Failed to fetch comments for media ${mediaId}: ${errorText}`);
  }

  const data = await res.json();
  return data.data || [];
}

/**
 * Turn comments on or off for one published Instagram media item.
 * Meta documents `comment_enabled` as the only update allowed on media after publish.
 */
export async function setInstagramCommentsEnabled(mediaId: string, enabled: boolean, accessToken: string) {
  const url = getMetaGraphUrl(mediaId, accessToken);
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ comment_enabled: enabled, access_token: accessToken }),
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Failed to update comments on media ${mediaId}: ${errorText}`);
  }

  return { success: true, mediaId, commentsEnabled: enabled, raw: await res.json() };
}

export async function replyToComment(commentId: string, message: string, accessToken: string) {
  const url = getMetaGraphUrl(`${commentId}/replies`, accessToken);
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message,
      access_token: accessToken,
    }),
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Failed to reply to comment ${commentId}: ${errorText}`);
  }

  return res.json();
}

export async function moderateComment({
  commentId,
  action,
  accessToken,
}: {
  commentId: string;
  action: "hide" | "unhide" | "delete";
  accessToken: string;
}) {
  if (action === "delete") {
    const url = getMetaGraphUrl(commentId, accessToken);
    const res = await fetch(`${url}?access_token=${encodeURIComponent(accessToken)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok || data?.error) {
      throw new Error(data?.error?.message || `Failed to delete comment ${commentId}`);
    }
    return data;
  }

  const url = getMetaGraphUrl(commentId, accessToken);
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      hide: action === "hide",
      access_token: accessToken,
    }),
  });
  const data = await res.json();
  if (!res.ok || data?.error) {
    throw new Error(data?.error?.message || `Failed to ${action} comment ${commentId}`);
  }
  return data;
}

export async function getTagsAndMentions(instagramId: string, accessToken: string, limit = 15) {
  const endpoint = accessToken.startsWith("IG") ? "me/tags" : `${instagramId}/tags`;
  const url = `${getMetaGraphUrl(endpoint, accessToken)}?fields=id,caption,media_type,media_url,permalink,timestamp,username,like_count,comments_count&limit=${limit}&access_token=${encodeURIComponent(accessToken)}`;
  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok || data?.error) {
    throw new Error(data?.error?.message || "Failed to fetch Instagram tags & mentions.");
  }
  return data.data || [];
}

export async function replyToMention({
  instagramId,
  mediaId,
  commentId,
  message,
  accessToken,
}: {
  instagramId: string;
  mediaId: string;
  commentId?: string;
  message: string;
  accessToken: string;
}) {
  const endpoint = accessToken.startsWith("IG") ? "me/mentions" : `${instagramId}/mentions`;
  const url = getMetaGraphUrl(endpoint, accessToken);
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      media_id: mediaId,
      ...(commentId ? { comment_id: commentId } : {}),
      message,
      access_token: accessToken,
    }),
  });
  const data = await res.json();
  if (!res.ok || data?.error) {
    throw new Error(data?.error?.message || "Failed to reply to Instagram mention.");
  }
  return data;
}
