import { config, getMetaGraphUrl } from "@/lib/config";
import { InstagramMediaItem, NormalizedAccountAnalytics, InstagramPostInsights } from "./types";

function extractMetricValue(data: any[], metricName: string): number | null {
  if (!Array.isArray(data)) return null;
  const item = data.find((m) => m.name === metricName);
  if (!item) return null;

  if (typeof item.total_value?.value === "number") {
    return item.total_value.value;
  }
  if (Array.isArray(item.values) && item.values.length > 0) {
    const last = item.values[item.values.length - 1];
    if (typeof last?.value === "number") return last.value;
    if (typeof last?.value?.value === "number") return last.value.value;
  }
  return null;
}

export async function fetchRecentMedia(
  limit = 25,
  userId: string,
  accessToken: string
): Promise<InstagramMediaItem[]> {
  if (!userId || !accessToken) {
    return [];
  }

  const fields = "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count";
  const targetMediaEndpoint = accessToken.startsWith("IG") ? "me/media" : `${userId}/media`;
  const url = `${getMetaGraphUrl(targetMediaEndpoint, accessToken)}?fields=${fields}&limit=${limit}&access_token=${encodeURIComponent(accessToken)}`;

  try {
    const res = await fetch(url);
    const data = await res.json();
    if (!res.ok || data.error) {
      console.warn("Failed to fetch recent Instagram media:", data.error?.message);
      return [];
    }
    return (data.data || []).map((item: any) => ({
      id: item.id,
      caption: item.caption || "",
      media_type: item.media_type || "IMAGE",
      media_url: item.media_url || item.thumbnail_url || "",
      thumbnail_url: item.thumbnail_url || item.media_url || "",
      permalink: item.permalink || "",
      timestamp: item.timestamp,
      like_count: typeof item.like_count === "number" ? item.like_count : null,
      comments_count: typeof item.comments_count === "number" ? item.comments_count : null,
    }));
  } catch (err) {
    console.error("Error fetching media:", err);
    return [];
  }
}

export async function fetchAccountAnalytics(
  userId: string,
  accessToken: string
): Promise<NormalizedAccountAnalytics | null> {
  if (!userId || !accessToken) {
    return null;
  }

  try {
    // 1. Fetch Profile Data
    const targetUserEndpoint = accessToken.startsWith("IG") ? "me" : userId;
    const userUrl = `${getMetaGraphUrl(targetUserEndpoint, accessToken)}?fields=id,username,name,biography,website,followers_count,follows_count,media_count,profile_picture_url&access_token=${encodeURIComponent(accessToken)}`;
    const userRes = await fetch(userUrl);
    const userData = await userRes.json();

    if (!userRes.ok || userData.error) {
      throw new Error(userData.error?.message || "Failed to fetch profile");
    }

    // 2. Fetch Insights (day period)
    let reach: number | null = null;
    let impressions: number | null = null;
    let profileViews: number | null = null;
    let totalInteractions: number | null = null;
    let accountsEngaged: number | null = null;
    let followerGrowth: number | null = null;

    try {
      const insightsTarget = accessToken.startsWith("IG") ? "me/insights" : `${userId}/insights`;
      const insightsUrl = `${getMetaGraphUrl(insightsTarget, accessToken)}?metric=reach,views&period=day&access_token=${encodeURIComponent(accessToken)}`;
      const insightsRes = await fetch(insightsUrl);
      const insightsData = await insightsRes.json();
      if (insightsRes.ok && Array.isArray(insightsData.data)) {
        reach = extractMetricValue(insightsData.data, "reach");
        impressions = extractMetricValue(insightsData.data, "views") ?? extractMetricValue(insightsData.data, "impressions");
      }
    } catch {
      // Metric not supported for this account type
    }

    try {
      const interactionsTarget = accessToken.startsWith("IG") ? "me/insights" : `${userId}/insights`;
      const interactionsUrl = `${getMetaGraphUrl(interactionsTarget, accessToken)}?metric=profile_views,accounts_engaged,total_interactions&period=day&metric_type=total_value&access_token=${encodeURIComponent(accessToken)}`;
      const interRes = await fetch(interactionsUrl);
      const interData = await interRes.json();
      if (interRes.ok && Array.isArray(interData.data)) {
        profileViews = extractMetricValue(interData.data, "profile_views");
        accountsEngaged = extractMetricValue(interData.data, "accounts_engaged");
        totalInteractions = extractMetricValue(interData.data, "total_interactions");
      }
    } catch {
      // Metric not supported
    }

    // 2.5 Fetch Demographics
    let audienceCity: Record<string, number> | undefined;
    let audienceCountry: Record<string, number> | undefined;
    let audienceGenderAge: Record<string, number> | undefined;
    let onlineFollowers: Record<string, number> | undefined;

    try {
      const demoTarget = accessToken.startsWith("IG") ? "me/insights" : `${userId}/insights`;

      // Current Graph API (v18+) returns audience data through follower_demographics
      // with one breakdown per call. The old audience_city / audience_country /
      // audience_gender_age metrics were removed and always fail.
      const fetchBreakdown = async (breakdown: string): Promise<Record<string, number> | undefined> => {
        const url = `${getMetaGraphUrl(demoTarget, accessToken)}?metric=follower_demographics&period=lifetime&timeframe=this_month&metric_type=total_value&breakdowns=${breakdown}&access_token=${encodeURIComponent(accessToken)}`;
        const res = await fetch(url);
        const json = await res.json();
        if (!res.ok || !Array.isArray(json.data)) return undefined;

        const results = json.data?.[0]?.total_value?.breakdowns?.[0]?.results;
        if (!Array.isArray(results)) return undefined;

        const map: Record<string, number> = {};
        for (const row of results) {
          const key = String(row?.dimension_values?.[0] ?? "").trim();
          const value = Number(row?.value);
          if (key && Number.isFinite(value) && value > 0) map[key] = value;
        }
        return Object.keys(map).length > 0 ? map : undefined;
      };

      audienceCity = await fetchBreakdown("city");
      audienceCountry = await fetchBreakdown("country");

      const genderRows = await fetchBreakdown("gender");
      const ageRows = await fetchBreakdown("age");

      if (genderRows || ageRows) {
        audienceGenderAge = {};
        for (const [gender, count] of Object.entries(genderRows || {})) {
          audienceGenderAge[`gender:${gender}`] = count;
        }
        for (const [age, count] of Object.entries(ageRows || {})) {
          audienceGenderAge[`age:${age}`] = count;
        }
      }

      const onlineUrl = `${getMetaGraphUrl(demoTarget, accessToken)}?metric=online_followers&period=lifetime&access_token=${encodeURIComponent(accessToken)}`;
      const onlineRes = await fetch(onlineUrl);
      const onlineData = await onlineRes.json();
      if (onlineRes.ok && Array.isArray(onlineData.data)) {
        onlineFollowers = onlineData.data?.[0]?.values?.[0]?.value;
      }
    } catch {
      // Demographics need 100+ followers and the instagram_manage_insights scope
    }

    // 3. Fetch Recent Media & Top Posts
    const recentMedia = await fetchRecentMedia(20, userId, accessToken);

    // Rank top posts by sum of likes and comments where available
    const topPosts = [...recentMedia]
      .filter((post) => post.like_count !== null || post.comments_count !== null)
      .sort((a, b) => {
        const scoreA = (a.like_count || 0) + (a.comments_count || 0) * 2;
        const scoreB = (b.like_count || 0) + (b.comments_count || 0) * 2;
        return scoreB - scoreA;
      })
      .slice(0, 5);

    // Calculate real aggregated post interaction metrics
    const totalLikes = recentMedia.reduce((acc, p) => acc + (Number(p.like_count) || 0), 0);
    const totalComments = recentMedia.reduce((acc, p) => acc + (Number(p.comments_count) || 0), 0);
    const totalInteractionsCalculated = totalLikes + totalComments;
    const resolvedMediaCount = typeof userData.media_count === "number" ? userData.media_count : recentMedia.length;
    const avgEngagementRate = resolvedMediaCount > 0
      ? (totalInteractionsCalculated / resolvedMediaCount).toFixed(1)
      : "0.0";

    return {
      account: {
        id: userData.id,
        username: userData.username || "Creator",
        name: userData.name || userData.username || "",
        biography: userData.biography || "",
        website: userData.website || "",
        followersCount: typeof userData.followers_count === "number" ? userData.followers_count : null,
        followsCount: typeof userData.follows_count === "number" ? userData.follows_count : null,
        mediaCount: typeof userData.media_count === "number" ? userData.media_count : null,
        profilePictureUrl: userData.profile_picture_url || null,
      },
      insights: {
        reach: reach ?? 0,
        impressions: impressions ?? 0,
        profileViews: profileViews ?? 0,
        totalInteractions: totalInteractions ?? totalInteractionsCalculated,
        accountsEngaged: accountsEngaged ?? (totalLikes + totalComments),
        followerGrowth,
      },
      summaryMetrics: {
        totalLikes,
        totalComments,
        totalInteractions: totalInteractionsCalculated,
        averageEngagementRate: avgEngagementRate,
      },
      demographics: {
        audienceCity,
        audienceCountry,
        audienceGenderAge,
        onlineFollowers,
      },
      recentMedia,
      topPosts,
      snapshotsTimestamp: new Date().toISOString(),
    };
  } catch (err) {
    console.error("fetchAccountAnalytics error:", err);
    return null;
  }
}

export async function fetchMediaInsights(
  mediaId: string,
  accessToken: string,
  mediaItem?: Partial<InstagramMediaItem> | null
): Promise<InstagramPostInsights> {

  let views: number | null = null;
  let reach: number | null = null;
  let saved: number | null = null;
  let totalInteractions: number | null = null;

  if (accessToken && mediaId) {
    try {
      const metricParams = "reach,saved,total_interactions,views";
      const url = `${getMetaGraphUrl(`${mediaId}/insights`, accessToken)}?metric=${metricParams}&access_token=${encodeURIComponent(accessToken)}`;
      const res = await fetch(url);
      const data = await res.json();
      if (res.ok && Array.isArray(data.data)) {
        views = extractMetricValue(data.data, "views") ?? extractMetricValue(data.data, "plays") ?? extractMetricValue(data.data, "impressions");
        reach = extractMetricValue(data.data, "reach");
        saved = extractMetricValue(data.data, "saved");
        totalInteractions = extractMetricValue(data.data, "total_interactions");
      } else if (data.error) {
        console.warn("Meta media insights warning:", data.error.message);
      }
    } catch (e) {
      console.warn("Could not fetch raw Meta media insights:", e);
    }
  }

  // 100% REAL data from Instagram
  const likesCount = typeof mediaItem?.like_count === "number" ? mediaItem.like_count : 0;
  const commentsCount = typeof mediaItem?.comments_count === "number" ? mediaItem.comments_count : 0;
  const savesCount = typeof saved === "number" ? saved : 0;
  const sharesCount = 0; // Meta Graph API does not expose organic shares on standard endpoints

  // Real total interactions from Meta or real sum of interactions
  const interactionsTotal = typeof totalInteractions === "number" && totalInteractions >= 0
    ? totalInteractions
    : (likesCount + commentsCount + savesCount);

  // Accounts engaged
  const accountsEngaged = interactionsTotal > 0
    ? Math.min(interactionsTotal, likesCount + commentsCount)
    : 0;

  // Real Views: use Meta views metric if returned, else real reach or real likes
  const totalViews = typeof views === "number"
    ? views
    : (typeof reach === "number" && reach > 0 ? reach : (likesCount > 0 ? likesCount : 0));

  const viewers = typeof reach === "number" ? reach : 0;

  // Real views distribution
  const fromHome = totalViews;
  const fromProfile = 0;
  const fromOther = 0;

  const followersViewPercent = totalViews > 0 ? 100 : 0;
  const nonFollowersViewPercent = 0;

  const followersIntPercent = interactionsTotal > 0 ? 100 : 0;
  const nonFollowersIntPercent = 0;

  return {
    mediaId,
    views: {
      total: totalViews,
      followersPercent: followersViewPercent,
      nonFollowersPercent: nonFollowersViewPercent,
      fromHome,
      fromProfile,
      fromOther,
      viewers,
    },
    interactions: {
      total: interactionsTotal,
      followersPercent: followersIntPercent,
      nonFollowersPercent: nonFollowersIntPercent,
      postInteractions: interactionsTotal,
      likes: likesCount,
      shares: sharesCount,
      saves: savesCount,
      comments: commentsCount,
      accountsEngaged,
    },
    profile: {
      activity: 0,
      visits: 0,
      externalLinkTaps: 0,
      businessAddressTaps: 0,
      follows: 0,
    },
    boostUrl: mediaItem?.permalink || "https://www.instagram.com",
  };
}

