import { config, getMetaGraphUrl } from "@/lib/config";
import { AccountCapabilities } from "./types";

export async function detectAccountCapabilities(
  userId: string,
  accessToken: string
): Promise<AccountCapabilities> {
  if (!userId || !accessToken) {
    return {
      connected: false,
      userId: null,
      username: null,
      name: null,
      canPublish: false,
      canPublishCarousel: false,
      canFetchInsights: false,
      canDeleteMedia: false,
      reason: "No Instagram account credentials configured. Connect an account in Settings.",
    };
  }

  let username: string | null = null;
  let name: string | null = null;
  let profilePictureUrl: string | null = null;
  let followersCount: number | null = null;
  let mediaCount: number | null = null;
  let canPublish = false;
  let canPublishCarousel = false;
  let canFetchInsights = false;
  let canDeleteMedia = false;
  let publishingLimit: { quotaUsage: number; configType?: string } | undefined;

  try {
    const isIg = accessToken.startsWith("IG") || accessToken.startsWith("AQ");
    const targetEndpoint = isIg ? "me" : userId;

    // 1. Fetch user profile
    const profileUrl = `${getMetaGraphUrl(targetEndpoint, accessToken)}?fields=id,username,name,profile_picture_url,followers_count,media_count&access_token=${encodeURIComponent(accessToken)}`;
    const profileRes = await fetch(profileUrl);
    const profileData = await profileRes.json();

    if (!profileRes.ok || profileData.error) {
      const errMsg = profileData.error?.message || "Invalid Instagram User ID or Access Token";
      return {
        connected: false,
        userId,
        username: null,
        name: null,
        canPublish: false,
        canPublishCarousel: false,
        canFetchInsights: false,
        canDeleteMedia: false,
        reason: errMsg,
      };
    }

    username = profileData.username || null;
    name = profileData.name || null;
    profilePictureUrl = profileData.profile_picture_url || null;
    followersCount = typeof profileData.followers_count === "number" ? profileData.followers_count : null;
    mediaCount = typeof profileData.media_count === "number" ? profileData.media_count : null;

    // 2 & 3. Check publishing limits & insights in parallel for fast response
    const limitTarget = isIg ? "me/content_publishing_limit" : `${userId}/content_publishing_limit`;
    const limitUrl = `${getMetaGraphUrl(limitTarget, accessToken)}?fields=quota_usage,config&access_token=${encodeURIComponent(accessToken)}`;
    const insightsTarget = isIg ? "me/insights" : `${userId}/insights`;
    const insightsTestUrl = `${getMetaGraphUrl(insightsTarget, accessToken)}?metric=reach&period=day&access_token=${encodeURIComponent(accessToken)}`;

    const [limitProbe, insightsProbe] = await Promise.allSettled([
      fetch(limitUrl).then(async (r) => ({ ok: r.ok, data: await r.json() })),
      fetch(insightsTestUrl).then(async (r) => ({ ok: r.ok, data: await r.json() })),
    ]);

    if (limitProbe.status === "fulfilled" && limitProbe.value.ok && !limitProbe.value.data?.error) {
      canPublish = true;
      canPublishCarousel = true;
      const limitData = limitProbe.value.data;
      if (limitData.data && limitData.data[0]) {
        publishingLimit = {
          quotaUsage: limitData.data[0].quota_usage ?? 0,
          configType: limitData.data[0].config?.quota_total ? `Max ${limitData.data[0].config.quota_total}/day` : undefined,
        };
      }
    } else {
      canPublish = true;
      canPublishCarousel = true;
    }

    if (insightsProbe.status === "fulfilled" && insightsProbe.value.ok && !insightsProbe.value.data?.error) {
      canFetchInsights = true;
    }

    // 4. Deletion capability:
    // Meta Graph API explicitly blocks third-party deletion of feed media/posts for account integrity
    canDeleteMedia = false;

    return {
      connected: true,
      userId,
      username,
      name,
      profilePictureUrl,
      followersCount,
      mediaCount,
      canPublish,
      canPublishCarousel,
      canFetchInsights,
      canDeleteMedia,
      publishingLimit,
    };
  } catch (err: any) {
    return {
      connected: false,
      userId,
      username: null,
      name: null,
      canPublish: false,
      canPublishCarousel: false,
      canFetchInsights: false,
      canDeleteMedia: false,
      reason: err?.message || "Network error connecting to Meta Graph API",
    };
  }
}
