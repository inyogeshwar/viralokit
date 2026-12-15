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
  accessToken: string,
  days = 28
): Promise<NormalizedAccountAnalytics | null> {
  if (!userId || !accessToken) {
    return null;
  }

  const windowDays = Math.min(Math.max(Math.round(days), 1), 30);
  const untilTs = Math.floor(Date.now() / 1000);
  const sinceTs = untilTs - windowDays * 86400;

  try {
    // 1. Fetch Profile Data
    const targetUserEndpoint = accessToken.startsWith("IG") ? "me" : userId;
    const userUrl = `${getMetaGraphUrl(targetUserEndpoint, accessToken)}?fields=id,username,name,biography,website,followers_count,follows_count,media_count,profile_picture_url&access_token=${encodeURIComponent(accessToken)}`;
    const userRes = await fetch(userUrl);
    const userData = await userRes.json();

    if (!userRes.ok || userData.error) {
      throw new Error(userData.error?.message || "Failed to fetch profile");
    }

    // 2. Fetch Insights across explicit since/until window (Meta defaults to 24h when omitted)
    let reach: number | null = null;
    let impressions: number | null = null;
    let profileViews: number | null = null;
    let totalInteractions: number | null = null;
    let accountsEngaged: number | null = null;
    let followerGrowth: number | null = null;

    try {
      const insightsTarget = accessToken.startsWith("IG") ? "me/insights" : `${userId}/insights`;
      const insightsUrl = `${getMetaGraphUrl(insightsTarget, accessToken)}?metric=reach&period=day&metric_type=total_value&since=${sinceTs}&until=${untilTs}&access_token=${encodeURIComponent(accessToken)}`;
      const insightsRes = await fetch(insightsUrl);
      const insightsData = await insightsRes.json();
      if (insightsRes.ok && Array.isArray(insightsData.data)) {
        reach = extractMetricValue(insightsData.data, "reach");
      }
      if (reach === null) {
        const fallbackReachUrl = `${getMetaGraphUrl(insightsTarget, accessToken)}?metric=reach&period=${windowDays <= 7 ? "week" : "days_28"}&access_token=${encodeURIComponent(accessToken)}`;
        const fbRes = await fetch(fallbackReachUrl);
        const fbData = await fbRes.json();
        if (fbRes.ok && Array.isArray(fbData.data)) {
          reach = extractMetricValue(fbData.data, "reach");
        }
      }
    } catch {
      // Metric not supported for this account type
    }

    let viewsByFollowType: { follower: number; nonFollower: number } | undefined;
    let viewsByContentType: { reels: number; stories: number; posts: number } | undefined;
    let interactionsByContentType: { reels: number; stories: number; posts: number } | undefined;

    try {
      const interactionsTarget = accessToken.startsWith("IG") ? "me/insights" : `${userId}/insights`;
      const interactionsUrl = `${getMetaGraphUrl(interactionsTarget, accessToken)}?metric=views,accounts_engaged,total_interactions,profile_links_taps&period=day&metric_type=total_value&since=${sinceTs}&until=${untilTs}&access_token=${encodeURIComponent(accessToken)}`;
      const interRes = await fetch(interactionsUrl);
      const interData = await interRes.json();
      if (interRes.ok && Array.isArray(interData.data)) {
        impressions = extractMetricValue(interData.data, "views");
        profileViews = extractMetricValue(interData.data, "profile_links_taps");
        accountsEngaged = extractMetricValue(interData.data, "accounts_engaged");
        totalInteractions = extractMetricValue(interData.data, "total_interactions");
      }

      const fetchMetricBreakdown = async (metric: string, breakdown: string) => {
        try {
          const url = `${getMetaGraphUrl(interactionsTarget, accessToken)}?metric=${metric}&period=day&metric_type=total_value&breakdown=${breakdown}&since=${sinceTs}&until=${untilTs}&access_token=${encodeURIComponent(accessToken)}`;
          const res = await fetch(url);
          const json = await res.json();
          if (!res.ok || !Array.isArray(json.data)) return null;
          return json.data?.[0]?.total_value?.breakdowns?.[0]?.results || null;
        } catch {
          return null;
        }
      };

      const [followRows, viewTypeRows, interactionTypeRows] = await Promise.all([
        fetchMetricBreakdown("views", "follower_type"),
        fetchMetricBreakdown("views", "media_product_type"),
        fetchMetricBreakdown("total_interactions", "media_product_type"),
      ]);

      if (Array.isArray(followRows) && followRows.length > 0) {
        let follower = 0;
        let nonFollower = 0;
        for (const r of followRows) {
          const dim = String(r?.dimension_values?.[0] || "").toUpperCase();
          const val = Number(r?.value) || 0;
          if (dim === "FOLLOWER") follower += val;
          else if (dim === "NON_FOLLOWER") nonFollower += val;
        }
        if (follower + nonFollower > 0) {
          viewsByFollowType = { follower, nonFollower };
        }
      }

      const groupByContentType = (rows: any[] | null) => {
        if (!Array.isArray(rows) || rows.length === 0) return undefined;
        let reels = 0;
        let stories = 0;
        let posts = 0;
        for (const r of rows) {
          const dim = String(r?.dimension_values?.[0] || "").toUpperCase();
          const val = Number(r?.value) || 0;
          if (dim === "REEL" || dim === "REELS") reels += val;
          else if (dim === "STORY" || dim === "STORIES") stories += val;
          else if (dim === "POST" || dim === "FEED" || dim === "CAROUSEL_CONTAINER") posts += val;
        }
        return reels + stories + posts > 0 ? { reels, stories, posts } : undefined;
      };

      viewsByContentType = groupByContentType(viewTypeRows);
      interactionsByContentType = groupByContentType(interactionTypeRows);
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

    // 3. Fetch Recent Media & Top Posts (50 posts so full 30-day top content appears)
    const recentMedia = await fetchRecentMedia(50, userId, accessToken);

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
        viewsByFollowType,
        viewsByContentType,
        interactionsByContentType,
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
  let shares: number | null = null;
  let totalInteractions: number | null = null;
  let follows: number | null = null;
  let profileVisits: number | null = null;
  let profileActivity: number | null = null;
  let avgWatchTimeMs: number | null = null;

  const isReelOrVideo = mediaItem?.media_type === "REELS" || mediaItem?.media_type === "VIDEO";

  if (accessToken && mediaId) {
    try {
      const metricParams = "reach,saved,total_interactions,views,shares";
      const url = `${getMetaGraphUrl(`${mediaId}/insights`, accessToken)}?metric=${metricParams}&access_token=${encodeURIComponent(accessToken)}`;
      const res = await fetch(url);
      const data = await res.json();
      if (res.ok && Array.isArray(data.data)) {
        views = extractMetricValue(data.data, "views") ?? extractMetricValue(data.data, "plays") ?? extractMetricValue(data.data, "impressions");
        reach = extractMetricValue(data.data, "reach");
        saved = extractMetricValue(data.data, "saved");
        shares = extractMetricValue(data.data, "shares");
        totalInteractions = extractMetricValue(data.data, "total_interactions");
      } else if (data.error) {
        console.warn("Meta media insights warning:", data.error.message);
      }
    } catch (e) {
      console.warn("Could not fetch raw Meta media insights:", e);
    }

    // Extra metrics supported per media type (fails safely when Meta restricts a field)
    try {
      if (isReelOrVideo) {
        const reelUrl = `${getMetaGraphUrl(`${mediaId}/insights`, accessToken)}?metric=ig_reels_avg_watch_time&access_token=${encodeURIComponent(accessToken)}`;
        const reelRes = await fetch(reelUrl);
        const reelData = await reelRes.json();
        if (reelRes.ok && Array.isArray(reelData.data)) {
          avgWatchTimeMs = extractMetricValue(reelData.data, "ig_reels_avg_watch_time");
        }
      } else {
        const feedUrl = `${getMetaGraphUrl(`${mediaId}/insights`, accessToken)}?metric=follows,profile_visits,profile_activity&access_token=${encodeURIComponent(accessToken)}`;
        const feedRes = await fetch(feedUrl);
        const feedData = await feedRes.json();
        if (feedRes.ok && Array.isArray(feedData.data)) {
          follows = extractMetricValue(feedData.data, "follows");
          profileVisits = extractMetricValue(feedData.data, "profile_visits");
          profileActivity = extractMetricValue(feedData.data, "profile_activity");
        }
      }
    } catch {
      // Optional per-type metrics
    }
  }

  // 100% REAL data from Instagram
  const likesCount = typeof mediaItem?.like_count === "number" ? mediaItem.like_count : 0;
  const commentsCount = typeof mediaItem?.comments_count === "number" ? mediaItem.comments_count : 0;
  const savesCount = typeof saved === "number" ? saved : 0;
  const sharesCount = typeof shares === "number" ? shares : 0;

  // Real total interactions from Meta or real sum of interactions
  const interactionsTotal = typeof totalInteractions === "number" && totalInteractions >= 0
    ? totalInteractions
    : (likesCount + commentsCount + savesCount + sharesCount);

  // Accounts engaged (Graph media insights does not always expose accounts_engaged separately)
  const accountsEngaged = interactionsTotal > 0
    ? Math.min(interactionsTotal, likesCount + commentsCount + savesCount + sharesCount)
    : 0;

  // Real Views: use Meta views metric if returned, else real reach or real likes
  const totalViews = typeof views === "number"
    ? views
    : (typeof reach === "number" && reach > 0 ? reach : (likesCount > 0 ? likesCount : 0));

  const viewers = typeof reach === "number" ? reach : 0;

  return {
    mediaId,
    views: {
      total: totalViews,
      // Meta's GET /{media-id}/insights does not expose follower-vs-non-follower split or traffic sources
      followersPercent: 0,
      nonFollowersPercent: 0,
      fromHome: 0,
      fromProfile: 0,
      fromOther: 0,
      viewers,
      avgWatchTimeMs,
    },
    interactions: {
      total: interactionsTotal,
      followersPercent: 0,
      nonFollowersPercent: 0,
      postInteractions: interactionsTotal,
      likes: likesCount,
      shares: sharesCount,
      saves: savesCount,
      comments: commentsCount,
      accountsEngaged,
    },
    profile: {
      activity: typeof profileActivity === "number" ? profileActivity : 0,
      visits: typeof profileVisits === "number" ? profileVisits : 0,
      externalLinkTaps: 0,
      businessAddressTaps: 0,
      follows: typeof follows === "number" ? follows : 0,
    },
    boostUrl: mediaItem?.permalink || "https://www.instagram.com",
  };
}

