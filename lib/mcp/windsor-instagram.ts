/**
 * Windsor.ai-inspired structured Instagram data fields & metrics catalog
 * Exposed by ViraloKit's MCP Server (`get_instagram_data_fields`) and Agent Connect UI.
 */

export interface InstagramDataField {
  id: string;
  name: string;
  type: "METRIC" | "DIMENSION";
  dataType: "NUMERIC" | "TEXT" | "TIMESTAMP" | "DATE";
  scope: "account_insights" | "media_insights" | "media_info" | "user_info" | "public_profile";
  description: string;
}

export const INSTAGRAM_DATA_FIELDS: InstagramDataField[] = [
  // Account & Profile Info
  { id: "user_id", name: "Instagram user ID", type: "DIMENSION", dataType: "TEXT", scope: "user_info", description: "Unique Instagram Professional account identifier." },
  { id: "username", name: "Instagram username", type: "DIMENSION", dataType: "TEXT", scope: "user_info", description: "Handle of the connected creator or business profile." },
  { id: "followers_count", name: "Followers count", type: "METRIC", dataType: "NUMERIC", scope: "user_info", description: "Current number of followers on the connected account." },
  { id: "follows_count", name: "Following count", type: "METRIC", dataType: "NUMERIC", scope: "user_info", description: "Total accounts followed by this profile." },
  { id: "media_count", name: "Total media count", type: "METRIC", dataType: "NUMERIC", scope: "user_info", description: "Total number of published posts and reels." },
  { id: "website", name: "Linked website", type: "DIMENSION", dataType: "TEXT", scope: "user_info", description: "External bio link configured on the Instagram profile." },

  // Account Insights (Day / Total Value)
  { id: "reach", name: "Account reach", type: "METRIC", dataType: "NUMERIC", scope: "account_insights", description: "Unique accounts that saw any of your posts, reels, or stories." },
  { id: "views", name: "Total views", type: "METRIC", dataType: "NUMERIC", scope: "account_insights", description: "Total times content (reels, posts, stories) was played or displayed." },
  { id: "views_followers", name: "Views from followers", type: "METRIC", dataType: "NUMERIC", scope: "account_insights", description: "Content views coming from existing followers." },
  { id: "views_non_followers", name: "Views from non-followers", type: "METRIC", dataType: "NUMERIC", scope: "account_insights", description: "Discovery views reaching accounts that do not follow you yet." },
  { id: "total_interactions", name: "Total interactions", type: "METRIC", dataType: "NUMERIC", scope: "account_insights", description: "Combined likes, comments, saves, and shares across posts and reels." },
  { id: "profile_views", name: "Profile views", type: "METRIC", dataType: "NUMERIC", scope: "account_insights", description: "Number of profile visits within the reporting window." },
  { id: "accounts_engaged", name: "Accounts engaged", type: "METRIC", dataType: "NUMERIC", scope: "account_insights", description: "Unique accounts that interacted with your content." },

  // Media Info Dimensions
  { id: "media_id", name: "Media ID", type: "DIMENSION", dataType: "TEXT", scope: "media_info", description: "Unique Graph API media container identifier." },
  { id: "media_type", name: "Media type", type: "DIMENSION", dataType: "TEXT", scope: "media_info", description: "Format classification: IMAGE, VIDEO, REELS, or CAROUSEL_ALBUM." },
  { id: "media_caption", name: "Media caption", type: "DIMENSION", dataType: "TEXT", scope: "media_info", description: "Published caption text and hashtags." },
  { id: "media_permalink", name: "Media permalink", type: "DIMENSION", dataType: "TEXT", scope: "media_info", description: "Canonical Instagram web URL for the post or reel." },
  { id: "timestamp", name: "Media created", type: "DIMENSION", dataType: "TIMESTAMP", scope: "media_info", description: "UTC publication timestamp." },

  // Media Insights Metrics
  { id: "media_reach", name: "Media reach", type: "METRIC", dataType: "NUMERIC", scope: "media_insights", description: "Unique accounts reached by an individual post or reel." },
  { id: "media_views", name: "Media views / plays", type: "METRIC", dataType: "NUMERIC", scope: "media_insights", description: "Total plays or impressions on a single post or reel." },
  { id: "media_like_count", name: "Media likes", type: "METRIC", dataType: "NUMERIC", scope: "media_insights", description: "Likes received on the media item." },
  { id: "media_comments_count", name: "Media comments", type: "METRIC", dataType: "NUMERIC", scope: "media_insights", description: "Comments left on the media item." },
  { id: "media_saved", name: "Media saves", type: "METRIC", dataType: "NUMERIC", scope: "media_insights", description: "Unique accounts that bookmarked/saved the post." },
  { id: "media_shares", name: "Media shares", type: "METRIC", dataType: "NUMERIC", scope: "media_insights", description: "Number of shares on the media item." },
  { id: "media_engagement", name: "Media engagement", type: "METRIC", dataType: "NUMERIC", scope: "media_insights", description: "Total combined engagement actions on the post." },

  // Public Discovery Fields
  { id: "public_biography", name: "Competitor bio", type: "DIMENSION", dataType: "TEXT", scope: "public_profile", description: "Public bio returned by Business Discovery for any creator handle." },
  { id: "public_followers_count", name: "Competitor followers", type: "METRIC", dataType: "NUMERIC", scope: "public_profile", description: "Public follower count for any queried creator account." },
];
