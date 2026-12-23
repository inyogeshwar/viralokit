import { graphRequest } from "./messaging";

export interface FacebookPageProfile {
  id: string;
  name: string;
  fan_count?: number;
  followers_count?: number;
  category?: string;
  link?: string;
  about?: string;
}

export interface FacebookPost {
  id: string;
  message?: string;
  created_time: string;
  permalink_url?: string;
  full_picture?: string;
  reactions?: { summary?: { total_count?: number } };
  comments?: { summary?: { total_count?: number } };
  shares?: { count?: number };
}

/**
 * Get Facebook Page profile details and follower counts
 */
export async function getFacebookPageProfile({
  pageId,
  accessToken,
}: {
  pageId: string;
  accessToken: string;
}): Promise<FacebookPageProfile> {
  return graphRequest({
    endpoint: `/${pageId}?fields=id,name,fan_count,followers_count,category,link,about`,
    accessToken,
  });
}

/**
 * Publish a text status or announcement to a Facebook Page
 */
export async function publishFacebookPost({
  pageId,
  message,
  link,
  accessToken,
}: {
  pageId: string;
  message: string;
  link?: string;
  accessToken: string;
}) {
  const data: Record<string, string> = { message };
  if (link) data.link = link;

  const res = await graphRequest({
    endpoint: `/${pageId}/feed`,
    method: "POST",
    data,
    accessToken,
  });

  return {
    success: true,
    postId: res.id,
    message: "Facebook post published successfully!",
  };
}

/**
 * Publish a photo with caption to a Facebook Page
 */
export async function publishFacebookPhoto({
  pageId,
  photoUrl,
  caption,
  accessToken,
}: {
  pageId: string;
  photoUrl: string;
  caption?: string;
  accessToken: string;
}) {
  const data: Record<string, string> = { url: photoUrl };
  if (caption) data.caption = caption;

  const res = await graphRequest({
    endpoint: `/${pageId}/photos`,
    method: "POST",
    data,
    accessToken,
  });

  return {
    success: true,
    photoId: res.id,
    message: "Facebook photo published successfully!",
  };
}

/**
 * Edit the message (caption) of an existing Facebook Page post.
 * Meta allows this update for page posts; Instagram posts do not allow caption edits.
 */
export async function updateFacebookPost({
  postId,
  message,
  accessToken,
}: {
  postId: string;
  message: string;
  accessToken: string;
}): Promise<{ success: boolean; postId: string }> {
  await graphRequest({
    endpoint: `/${postId}`,
    method: "POST",
    data: { message },
    accessToken,
  });
  return { success: true, postId };
}

/**
 * Add or remove the Meta Graph API v27.0 AI self-disclosure flag on a Facebook Page post
 */
export async function updatePostAiDisclosure({
  postId,
  isAiGenerated,
  accessToken,
}: {
  postId: string;
  isAiGenerated: boolean;
  accessToken: string;
}): Promise<{ success: boolean; postId: string; isAiGenerated: boolean }> {
  await graphRequest({
    endpoint: `/${postId}`,
    method: "POST",
    data: { is_ai_generated: isAiGenerated ? "true" : "false" },
    accessToken,
  });
  return { success: true, postId, isAiGenerated };
}

/**
 * Publish a video with optional description to a Facebook Page
 */
export async function publishFacebookVideo({
  pageId,
  videoUrl,
  description,
  title,
  accessToken,
}: {
  pageId: string;
  videoUrl: string;
  description?: string;
  title?: string;
  accessToken: string;
}) {
  const data: Record<string, string> = { file_url: videoUrl };
  if (description) data.description = description;
  if (title) data.title = title;

  const res = await graphRequest({
    endpoint: `/${pageId}/videos`,
    method: "POST",
    data,
    accessToken,
  });

  return {
    success: true,
    videoId: res.id,
    message: "Facebook video published successfully!",
  };
}

/**
 * Delete a Facebook Page post (supported by Meta Graph API)
 */
export async function deleteFacebookPost({
  postId,
  accessToken,
}: {
  postId: string;
  accessToken: string;
}): Promise<{ success: boolean; postId: string }> {
  await graphRequest({
    endpoint: `/${postId}`,
    method: "DELETE",
    accessToken,
  });
  return { success: true, postId };
}

/**
 * Create a Facebook Live Video broadcast and return its RTMPS ingest URL.
 */
export async function createFacebookLiveVideo({
  pageId,
  title,
  description,
  status = "LIVE_NOW",
  accessToken,
}: {
  pageId: string;
  title?: string;
  description?: string;
  status?: "LIVE_NOW" | "UNPUBLISHED";
  accessToken: string;
}): Promise<{
  success: boolean;
  id: string;
  status: string;
  secureStreamUrl: string;
  serverUrl: string;
  streamKey: string;
  permalinkUrl?: string;
}> {
  const data: Record<string, string> = { status };
  if (title) data.title = title;
  if (description) data.description = description;

  const res = await graphRequest({
    endpoint: `/${pageId}/live_videos`,
    method: "POST",
    data,
    accessToken,
  });

  const fullUrl = String(res.secure_stream_url || res.stream_url || "");
  let serverUrl = fullUrl;
  let streamKey = "";
  const splitIdx = fullUrl.lastIndexOf("/rtmp/");
  if (splitIdx !== -1) {
    serverUrl = fullUrl.slice(0, splitIdx + 6);
    streamKey = fullUrl.slice(splitIdx + 6);
  }

  return {
    success: true,
    id: String(res.id),
    status: String(res.status || status),
    secureStreamUrl: fullUrl,
    serverUrl,
    streamKey,
    permalinkUrl: res.permalink_url,
  };
}

/**
 * List active & recent Facebook Live Videos for a Page.
 */
export async function getFacebookLiveVideos({
  pageId,
  limit = 10,
  accessToken,
}: {
  pageId: string;
  limit?: number;
  accessToken: string;
}) {
  const res = await graphRequest({
    endpoint: `/${pageId}/live_videos?fields=id,title,description,status,live_views,permalink_url,creation_time&limit=${limit}`,
    accessToken,
  });
  return res.data || [];
}

/**
 * End an active Facebook Live Video broadcast.
 */
export async function endFacebookLiveVideo({
  liveVideoId,
  accessToken,
}: {
  liveVideoId: string;
  accessToken: string;
}): Promise<{ success: boolean; liveVideoId: string }> {
  await graphRequest({
    endpoint: `/${liveVideoId}`,
    method: "POST",
    data: { end_live_video: "true" },
    accessToken,
  });
  return { success: true, liveVideoId };
}

/**
 * Fetch recent Facebook Page posts with thumbnails and engagement counts
 */
export async function getFacebookPosts({
  pageId,
  limit = 10,
  accessToken,
}: {
  pageId: string;
  limit?: number;
  accessToken: string;
}): Promise<FacebookPost[]> {
  const res = await graphRequest({
    endpoint: `/${pageId}/posts?fields=id,message,created_time,permalink_url,full_picture,shares,reactions.summary(true).limit(0),comments.summary(true).limit(0)&limit=${limit}`,
    accessToken,
  });
  return res.data || [];
}
