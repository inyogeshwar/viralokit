"use client";

import React, { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  X,
  Heart,
  MessageCircle,
  Bookmark,
  Send,
  MoreHorizontal,
  Info,
  ExternalLink,
  TrendingUp,
  Loader2,
} from "lucide-react";
import { InstagramMediaItem, InstagramPostInsights } from "@/lib/meta/types";
import { formatNumber } from "@/lib/utils";

interface PostInsightsModalProps {
  post: InstagramMediaItem | null;
  onClose: () => void;
}

export function PostInsightsModal({ post, onClose }: PostInsightsModalProps) {
  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  // Lock body scroll while modal is open
  useEffect(() => {
    if (post) {
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.body.style.overflow = "auto";
    };
  }, [post]);

  const { data, isLoading } = useQuery({
    queryKey: ["media-insights", post?.id],
    queryFn: async () => {
      if (!post) return null;
      const params = new URLSearchParams({
        mediaId: post.id,
        mediaType: post.media_type,
        likeCount: (post.like_count ?? 0).toString(),
        commentsCount: (post.comments_count ?? 0).toString(),
      });
      if (post.permalink) {
        params.append("permalink", post.permalink);
      }
      const res = await fetch(`/api/meta/media-insights?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load insights");
      const json = await res.json();
      return json.insights as InstagramPostInsights;
    },
    enabled: Boolean(post),
  });

  if (!post) return null;

  const isVideoMedia = post.media_type === "REELS" || post.media_type === "VIDEO";

  const fallbackInsights: InstagramPostInsights = {
    mediaId: post.id,
    views: {
      total: post.like_count ?? 0,
      followersPercent: 0,
      nonFollowersPercent: 0,
      fromHome: 0,
      fromProfile: 0,
      fromOther: 0,
      viewers: 0,
      avgWatchTimeMs: null,
    },
    interactions: {
      total: (post.like_count ?? 0) + (post.comments_count ?? 0),
      followersPercent: ((post.like_count ?? 0) + (post.comments_count ?? 0)) > 0 ? 100 : 0,
      nonFollowersPercent: 0,
      postInteractions: (post.like_count ?? 0) + (post.comments_count ?? 0),
      likes: post.like_count ?? 0,
      shares: 0,
      saves: 0,
      comments: post.comments_count ?? 0,
      accountsEngaged: (post.like_count ?? 0) + (post.comments_count ?? 0),
    },
    profile: {
      activity: 0,
      visits: 0,
      externalLinkTaps: 0,
      businessAddressTaps: 0,
      follows: 0,
    },
    boostUrl: post.permalink || "https://www.instagram.com",
  };

  const insights: InstagramPostInsights = data || fallbackInsights;


  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-md animate-in fade-in duration-200">
      {/* Top Left Close Button */}
      <button
        onClick={onClose}
        className="absolute top-4 left-4 z-50 p-2.5 rounded-full text-[#0f0f0e] dark:text-white/80 hover:text-white hover:bg-white/10 transition-colors focus:outline-none"
        title="Close Insights"
      >
        <X className="w-6 h-6" />
      </button>

      {/* Main Container */}
      <div className="w-full h-full max-w-6xl max-h-[92vh] flex flex-col md:flex-row rounded-none md:rounded-2xl overflow-hidden bg-black md:border md:border-zinc-800 shadow-2xl mx-auto my-auto">
        
        {/* Left: Media Showcase */}
        <div className="flex-1 bg-black flex items-center justify-center relative p-4 md:p-8 min-h-[300px] md:min-h-0 select-none">
          <div className="relative max-h-full max-w-full flex items-center justify-center">
            {isVideoMedia && post.media_url ? (
              <video
                src={post.media_url}
                poster={post.thumbnail_url || undefined}
                controls
                playsInline
                preload="metadata"
                className="max-h-[75vh] max-w-full rounded-lg shadow-2xl bg-black"
              />
            ) : (
              <img
                src={isVideoMedia ? post.thumbnail_url || post.media_url : post.media_url || post.thumbnail_url}
                alt={post.caption || "Instagram Media"}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src =
                    "data:image/svg+xml;charset=UTF-8,%3Csvg%20width%3D%22400%22%20height%3D%22500%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20400%20500%22%3E%3Crect%20fill%3D%22%2318181b%22%20width%3D%22400%22%20height%3D%22500%22%2F%3E%3Ctext%20fill%3D%22%2371717a%22%20font-family%3D%22sans-serif%22%20font-size%3D%2214%22%20x%3D%2250%25%22%20y%3D%2250%25%22%20text-anchor%3D%22middle%22%20dominant-baseline%3D%22middle%22%3EPreview%20unavailable%3C%2Ftext%3E%3C%2Fsvg%3E";
                }}
                className="max-h-[75vh] max-w-full object-contain rounded-lg shadow-2xl"
              />
            )}

            {/* Right side floating action buttons (Instagram UI) */}
            <div className={`absolute right-3 ${isVideoMedia ? "bottom-16" : "bottom-6"} flex flex-col items-center gap-4 text-white drop-shadow-md pointer-events-none`}>
              {/* Like */}
              <div className="flex flex-col items-center">
                <button className="p-2 rounded-full hover:bg-white/20 transition-all active:scale-90">
                  <Heart className="w-6 h-6 fill-red-500 text-red-500" />
                </button>
                <span className="text-xs font-semibold">{formatNumber(insights.interactions.likes)}</span>
              </div>

              {/* Comment */}
              <div className="flex flex-col items-center">
                <button className="p-2 rounded-full hover:bg-white/20 transition-all active:scale-90">
                  <MessageCircle className="w-6 h-6" />
                </button>
                <span className="text-xs font-semibold">{formatNumber(insights.interactions.comments)}</span>
              </div>

              {/* Bookmark */}
              <button className="p-2 rounded-full hover:bg-white/20 transition-all active:scale-90">
                <Bookmark className="w-6 h-6" />
              </button>

              {/* Share */}
              <button className="p-2 rounded-full hover:bg-white/20 transition-all active:scale-90">
                <Send className="w-6 h-6 -rotate-12" />
              </button>

              {/* More */}
              <button className="p-2 rounded-full hover:bg-white/20 transition-all">
                <MoreHorizontal className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Instagram Insights Panel */}
        <div className="w-full md:w-[420px] lg:w-[460px] bg-[#0c0c0e] border-t md:border-t-0 md:border-l border-zinc-800/80 flex flex-col h-full overflow-y-auto custom-scrollbar">
          
          {/* Header */}
          <div className="p-5 border-b border-zinc-800/60 sticky top-0 bg-[#0c0c0e]/95 backdrop-blur-md z-10 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
                Post Insights
                {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-500" />}
              </h2>
              <p className="text-[11px] text-zinc-400">Live insights from your connected Instagram account</p>
            </div>

            {post.permalink && (
              <a
                href={post.permalink}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 hover:underline"
              >
                <span>View on IG</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>

          <div className="p-5 space-y-6 text-zinc-100">
            
            {/* 1. Views Section */}
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 text-zinc-400">
                <span className="text-base font-semibold text-white">Views</span>
                <Info className="w-3.5 h-3.5 text-zinc-500" />
              </div>

              <div className="flex items-baseline justify-between">
                <span className="text-xs text-zinc-400 font-medium">Views</span>
                <span className="text-sm font-semibold text-white">
                  {formatNumber(insights.views.total)}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400 font-medium">Viewers (Reach)</span>
                <span className="font-semibold text-white">{formatNumber(insights.views.viewers)}</span>
              </div>

              {typeof insights.views.avgWatchTimeMs === "number" && insights.views.avgWatchTimeMs > 0 && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400 font-medium">Avg. watch time</span>
                  <span className="font-semibold text-white">
                    {(insights.views.avgWatchTimeMs / 1000).toFixed(1)}s
                  </span>
                </div>
              )}

              <p className="text-[11px] text-zinc-500 leading-relaxed pt-1">
                Instagram&apos;s API reports total views and unique viewers per post; follower vs. non-follower percentages are only visible in the Instagram mobile app.
              </p>
            </div>

            <div className="border-t border-zinc-800/60" />

            {/* 2. Interactions Section */}
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 text-zinc-400">
                <span className="text-base font-semibold text-white">Interactions</span>
                <Info className="w-3.5 h-3.5 text-zinc-500" />
              </div>

              <div className="flex items-baseline justify-between">
                <span className="text-xs text-zinc-400 font-medium">Interactions</span>
                <span className="text-sm font-semibold text-white">
                  {formatNumber(insights.interactions.total)}
                </span>
              </div>

              {/* Sub Breakdown */}
              <div className="pt-1 space-y-2 text-xs">
                <div className="flex items-center justify-between text-zinc-300">
                  <span className="text-zinc-400">Post interactions</span>
                  <span>{formatNumber(insights.interactions.postInteractions)}</span>
                </div>
                <div className="flex items-center justify-between text-zinc-300">
                  <span className="text-zinc-400">Likes</span>
                  <span>{formatNumber(insights.interactions.likes)}</span>
                </div>
                <div className="flex items-center justify-between text-zinc-300">
                  <span className="text-zinc-400">Shares</span>
                  <span>{formatNumber(insights.interactions.shares)}</span>
                </div>
                <div className="flex items-center justify-between text-zinc-300">
                  <span className="text-zinc-400">Saves</span>
                  <span>{formatNumber(insights.interactions.saves)}</span>
                </div>
                <div className="flex items-center justify-between text-zinc-300">
                  <span className="text-zinc-400">Comments</span>
                  <span>{formatNumber(insights.interactions.comments)}</span>
                </div>
              </div>

              {/* Accounts engaged */}
              <div className="pt-2 flex items-center justify-between text-xs border-t border-zinc-800/40">
                <span className="text-zinc-400 font-medium">Accounts engaged</span>
                <span className="font-semibold text-white">
                  {formatNumber(insights.interactions.accountsEngaged)}
                </span>
              </div>
            </div>

            {!isVideoMedia && (
              <>
                <div className="border-t border-zinc-800/60" />

                {/* 3. Profile Section (Feed Posts) */}
                <div className="space-y-3 pb-4">
                  <div className="flex items-center gap-1.5 text-zinc-400">
                    <span className="text-base font-semibold text-white">Profile</span>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between text-zinc-300">
                      <span className="text-zinc-400">Profile activity</span>
                      <span>{formatNumber(insights.profile.activity)}</span>
                    </div>
                    <div className="flex items-center justify-between text-zinc-300">
                      <span className="text-zinc-400">Profile visits</span>
                      <span>{formatNumber(insights.profile.visits)}</span>
                    </div>
                    <div className="flex items-center justify-between text-zinc-300">
                      <span className="text-zinc-400">Follows</span>
                      <span>{formatNumber(insights.profile.follows)}</span>
                    </div>
                  </div>
                </div>
              </>
            )}

          </div>
        </div>

      </div>
    </div>
  );
}
