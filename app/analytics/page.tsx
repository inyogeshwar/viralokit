"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Users,
  Eye,
  Heart,
  MessageCircle,
  TrendingUp,
  BarChart2,
  Calendar,
  ExternalLink,
  Sparkles,
  Info,
  Download,
  Clock,
  ArrowUpRight,
  ChevronDown,
} from "lucide-react";
import { toast } from "sonner";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Header } from "@/components/layout/header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatNumber, formatDate } from "@/lib/utils";
import { PostInsightsModal } from "@/components/posts/post-insights-modal";

export default function AnalyticsPage() {
  const [timeRange, setTimeRange] = useState<"7d" | "14d" | "30d">("30d");
  const [selectedPostForInsights, setSelectedPostForInsights] = useState<any | null>(null);

  const { data: analytics, isLoading, error } = useQuery({
    queryKey: ["meta-analytics", timeRange],
    queryFn: async () => {
      const res = await fetch(`/api/meta/analytics?range=${encodeURIComponent(timeRange)}`);
      if (!res.ok) throw new Error("Failed to fetch analytics");
      return res.json();
    },
  });

  const handleExport = () => {
    try {
      const exportData = {
        exportedAt: new Date().toISOString(),
        timeRange,
        account: analytics?.account || null,
        insights: analytics?.insights || null,
        topPosts: analytics?.topPosts || [],
      };
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `viralokit_analytics_${timeRange}_${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Exported analytics report!");
    } catch {
      toast.error("Failed to export analytics report.");
    }
  };

  // Calculate real metrics from Meta Graph API
  const recentPosts = analytics?.recentMedia || [];
  const totalLikes = analytics?.summaryMetrics?.totalLikes ?? recentPosts.reduce((acc: number, p: any) => acc + (Number(p.like_count) || 0), 0);
  const totalComments = analytics?.summaryMetrics?.totalComments ?? recentPosts.reduce((acc: number, p: any) => acc + (Number(p.comments_count) || 0), 0);
  const totalInteractions = analytics?.summaryMetrics?.totalInteractions ?? (totalLikes + totalComments);
  const followersCount = analytics?.account?.followersCount ?? 0;
  const followsCount = analytics?.account?.followsCount ?? 0;
  const mediaCount = analytics?.account?.mediaCount ?? recentPosts.length;
  const reach = analytics?.insights?.reach ?? 0;
  const views = analytics?.insights?.impressions ?? 0;
  const profileTaps = analytics?.insights?.profileViews ?? 0;
  const accountsEngaged = analytics?.insights?.accountsEngaged ?? (totalLikes + totalComments);
  const avgEngagementRate = analytics?.summaryMetrics?.averageEngagementRate ?? (mediaCount > 0 ? (totalInteractions / mediaCount).toFixed(1) : "0.0");
  const viewsFollowSplit = analytics?.insights?.viewsByFollowType;
  const viewsContentSplit = analytics?.insights?.viewsByContentType;
  const interactionsContentSplit = analytics?.insights?.interactionsByContentType;
  const demographics = analytics?.demographics;

  return (
    <div className="flex min-h-screen bg-[#fafaf9] dark:bg-[#111110] text-[#0f0f0e] dark:text-[#f5f5f3] font-sans overflow-x-hidden">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0 pb-16 md:pb-0">
        <Header
          accountUsername={analytics?.account?.username}
          isConnected={Boolean(analytics?.account?.username)}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-7xl mx-auto w-full space-y-6">
          {/* Header Bar: Title & Global Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e4e4e0] dark:border-[#262623] pb-5">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#fc4c02] bg-[#fc4c02]/10 border border-[#fc4c02]/20 px-2 py-0.5 rounded-md">
                  Account Insights
                </span>
                <span className="text-[11px] text-zinc-500">• Synced with Instagram</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-normal tracking-[-0.025em] text-[#0f0f0e] dark:text-white font-headline flex items-center gap-2">
                Creator Analytics
              </h1>
              <p className="text-xs sm:text-sm text-[#6b6b66] dark:text-[#8e8e88] mt-1">
                Real-time performance metrics and audience engagement telemetry for{" "}
                <span className="text-[#fc4c02] font-semibold">@{analytics?.account?.username || "Creator"}</span>.
              </p>
            </div>

            {/* Header Controls */}
            <div className="flex items-center gap-2.5 flex-wrap">
              {/* Date Range Selector */}
              <div className="flex items-center bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-md p-1 text-xs">
                {(["7d", "14d", "30d"] as const).map((range) => (
                  <button
                    key={range}
                    onClick={() => setTimeRange(range)}
                    className={`min-h-[40px] px-3 sm:px-4 rounded-md font-medium cursor-pointer transition-colors ${
                      timeRange === range
                        ? "bg-zinc-800 text-[#fc4c02] font-bold border border-zinc-700"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    {range === "7d" && "7D"}
                    {range === "14d" && "14D"}
                    {range === "30d" && "30D"}
                  </button>
                ))}
              </div>

              {/* Export Button */}
              <Button
                variant="outline"
                onClick={handleExport}
                className="text-xs gap-2 min-h-[44px] min-w-[48px] px-4 rounded-md border-[#e4e4e0] dark:border-[#262623] bg-white dark:bg-[#181816] text-[#3a3a37] dark:text-zinc-300 hover:text-white hover:bg-zinc-800 transition-colors"
              >
                <Download className="w-4 h-4 text-[#fc4c02]" />
                <span>Export</span>
              </Button>

              {/* AI Account Audit Link */}
              <Link href="/ai-analysis">
                <Button className="bg-[#fc4c02] hover:bg-[#e04300] text-white text-xs font-semibold gap-2 min-h-[44px] min-w-[48px] px-4 rounded-md transition-colors border-none">
                  <Sparkles className="w-4 h-4" />
                  <span>AI Audit</span>
                </Button>
              </Link>
            </div>
          </div>

          {/* Top 4 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                title: "Total Followers",
                value: formatNumber(followersCount),
                icon: Users,
                color: "text-emerald-400",
                bg: "bg-emerald-500/10",
                border: "border-emerald-500/20",
                sub: `Following: ${formatNumber(followsCount)} accounts`,
                badge: "Live Sync",
                badgeIcon: ArrowUpRight,
              },
              {
                title: "Total Published",
                value: formatNumber(mediaCount),
                icon: BarChart2,
                color: "text-purple-400",
                bg: "bg-purple-500/10",
                border: "border-purple-500/20",
                sub: "Media items on profile",
                badge: `${mediaCount} Posts`,
              },
              {
                title: "Total Interactions",
                value: formatNumber(totalInteractions),
                icon: Heart,
                color: "text-[#fc4c02]",
                bg: "bg-[#fc4c02]/10",
                border: "border-[#fc4c02]/20",
                sub: `${totalLikes} likes • ${totalComments} comments`,
                badge: `${avgEngagementRate}/post`,
                badgeIcon: ArrowUpRight,
              },
              {
                title: "Account Reach",
                value: formatNumber(reach),
                icon: Eye,
                color: "text-indigo-400",
                bg: "bg-indigo-500/10",
                border: "border-indigo-500/20",
                sub: `Content Views: ${formatNumber(views)}`,
                badge: "Organic",
              },
            ].map((stat, i) => (
              <div
                key={i}
                className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-5 relative overflow-hidden transition-colors hover:border-zinc-700"
              >
                <div className="flex items-center justify-between relative z-10">
                  <span className="text-xs font-medium text-zinc-400">{stat.title}</span>
                  <span className={`inline-flex items-center gap-1 text-[11px] font-semibold ${stat.color} ${stat.bg} border ${stat.border} px-2 py-0.5 rounded`}>
                    {stat.badgeIcon && <stat.badgeIcon className="w-3 h-3" />}
                    {stat.badge}
                  </span>
                </div>
                <div className="mt-3 relative z-10">
                  <span className="text-2xl sm:text-3xl font-extrabold text-[#0f0f0e] dark:text-white tracking-tight font-headline">
                    {stat.value || "—"}
                  </span>
                  <p className="text-[11px] text-zinc-500 mt-1">
                    {stat.sub}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Visual Dynamics Grid: Reach Volume & Engagement Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Reach & Impression Dynamics */}
            <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-[#e4e4e0] dark:border-[#262623]">
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-[#0f0f0e] dark:text-white font-headline">Audience & Reach</h3>
                  <p className="text-xs text-zinc-400 mt-0.5">Last {timeRange.toUpperCase()} account performance</p>
                </div>
                <Badge variant="secondary" className="text-[10px] py-0.5 px-2 bg-[#fc4c02]/10 text-[#fc4c02] border border-[#fc4c02]/20 rounded">
                  Live Sync
                </Badge>
              </div>

              <div className="space-y-4">
                {/* 28-day Reach */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-[#3a3a37] dark:text-zinc-300 font-medium">
                    <span>28-day Reach</span>
                    <span className="font-bold text-[#0f0f0e] dark:text-white">{formatNumber(reach)}</span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] overflow-hidden">
                    <div
                      style={{ width: `${Math.min(100, Math.max(10, reach * 10))}%` }}
                      className="h-full bg-[#fc4c02] rounded-full transition-all"
                    />
                  </div>
                </div>

                {/* Content Views (replaces deprecated Impressions) */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-[#3a3a37] dark:text-zinc-300 font-medium">
                    <span>Content Views</span>
                    <span className="font-bold text-[#0f0f0e] dark:text-white">{formatNumber(views)}</span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] overflow-hidden">
                    <div
                      style={{ width: `${views > 0 ? Math.min(100, Math.max(10, views / 25)) : 0}%` }}
                      className="h-full bg-purple-600 rounded-full transition-all"
                    />
                  </div>
                </div>

                {/* Total Interactions */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-[#3a3a37] dark:text-zinc-300 font-medium">
                    <span>Total Interactions</span>
                    <span className="font-bold text-[#0f0f0e] dark:text-white">{formatNumber(totalInteractions)}</span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] overflow-hidden">
                    <div
                      style={{ width: `${Math.min(100, Math.max(20, totalInteractions * 15))}%` }}
                      className="h-full bg-emerald-600 rounded-full transition-all"
                    />
                  </div>
                </div>

                <div className="p-3 bg-[#fafaf9] dark:bg-[#111110] rounded-md border border-[#e4e4e0] dark:border-[#262623] text-xs text-[#6b6b66] dark:text-zinc-400 flex items-start gap-2.5 mt-3">
                  <Info className="w-4 h-4 text-[#fc4c02] shrink-0 mt-0.5" />
                  <span className="leading-relaxed text-[11px]">
                    Synced directly from your connected Instagram account (30-day rolling window; brand-new posts can take up to 48 hours to finish updating).
                  </span>
                </div>
              </div>
            </div>

            {/* Engagement & Activity Dynamics */}
            <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-[#e4e4e0] dark:border-[#262623]">
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-[#0f0f0e] dark:text-white font-headline">Engagement Ratio</h3>
                  <p className="text-xs text-zinc-400 mt-0.5">Interaction distribution across your community</p>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-[#fc4c02] font-medium bg-[#fc4c02]/10 px-2.5 py-0.5 rounded border border-[#fc4c02]/20">
                  <Clock className="w-3 h-3" />
                  <span>Live Telemetry</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="p-4 rounded-md bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623]">
                  <span className="text-xs font-medium text-zinc-400 block mb-1">Accounts Engaged</span>
                  <span className="text-2xl sm:text-3xl font-extrabold text-[#fc4c02] font-headline block">
                    {formatNumber(accountsEngaged)}
                  </span>
                  <span className="text-[10px] text-zinc-500 block mt-1">Direct interactions</span>
                </div>
                <div className="p-4 rounded-md bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623]">
                  <span className="text-xs font-medium text-zinc-400 block mb-1">Profile Link Taps</span>
                  <span className="text-2xl sm:text-3xl font-extrabold text-indigo-400 font-headline block">
                    {formatNumber(profileTaps)}
                  </span>
                  <span className="text-[10px] text-zinc-500 block mt-1">Bio CTA taps</span>
                </div>
              </div>

              <div className="p-3.5 rounded-md bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#3a3a37] dark:text-zinc-200">
                  <span>Last Sync Timestamp</span>
                  <Badge variant="outline" className="text-[10px] py-0 border-zinc-700 text-zinc-400">
                    Auto-refreshed
                  </Badge>
                </div>
                <p className="text-xs text-zinc-400 font-mono">
                  {formatDate(analytics?.snapshotsTimestamp || new Date().toISOString())}
                </p>
              </div>
            </div>
          </div>

          {/* Account Breakdowns: Followers vs Non-followers, By Content Type & Most Active Times */}
          {(viewsFollowSplit || viewsContentSplit || interactionsContentSplit || (demographics?.onlineFollowers && Object.keys(demographics.onlineFollowers).length > 0)) && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {(viewsFollowSplit || viewsContentSplit) && (
                <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-5 space-y-4">
                  <div className="pb-3 border-b border-[#e4e4e0] dark:border-[#262623] flex items-center justify-between">
                    <h3 className="text-base font-bold text-[#0f0f0e] dark:text-white font-headline">Views Breakdown</h3>
                    <span className="text-[11px] font-mono text-zinc-500">{formatNumber(views)}</span>
                  </div>
                  {viewsFollowSplit && (() => {
                    const total = viewsFollowSplit.follower + viewsFollowSplit.nonFollower;
                    const folPct = total > 0 ? ((viewsFollowSplit.follower / total) * 100).toFixed(1) : "0.0";
                    const nonPct = total > 0 ? ((viewsFollowSplit.nonFollower / total) * 100).toFixed(1) : "0.0";
                    return (
                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between">
                          <span className="text-zinc-400">Followers</span>
                          <span className="font-semibold text-[#0f0f0e] dark:text-white">{folPct}%</span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-[#fafaf9] dark:bg-[#111110] overflow-hidden">
                          <div style={{ width: `${folPct}%` }} className="h-full bg-[#fc4c02] rounded-full" />
                        </div>
                        <div className="flex justify-between pt-1">
                          <span className="text-zinc-400">Non-followers</span>
                          <span className="font-semibold text-[#0f0f0e] dark:text-white">{nonPct}%</span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-[#fafaf9] dark:bg-[#111110] overflow-hidden">
                          <div style={{ width: `${nonPct}%` }} className="h-full bg-purple-500 rounded-full" />
                        </div>
                      </div>
                    );
                  })()}
                  {viewsContentSplit && (() => {
                    const total = viewsContentSplit.reels + viewsContentSplit.stories + viewsContentSplit.posts;
                    const rows = [
                      { label: "Reels", val: viewsContentSplit.reels },
                      { label: "Stories", val: viewsContentSplit.stories },
                      { label: "Posts", val: viewsContentSplit.posts },
                    ];
                    return (
                      <div className="pt-2 border-t border-[#e4e4e0] dark:border-[#262623] space-y-2 text-xs">
                        <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block">By Content Type</span>
                        {rows.map((r) => {
                          const pct = total > 0 ? ((r.val / total) * 100).toFixed(1) : "0.0";
                          return (
                            <div key={r.label} className="space-y-1">
                              <div className="flex justify-between">
                                <span className="text-[#3a3a37] dark:text-zinc-300">{r.label}</span>
                                <span className="font-semibold text-[#0f0f0e] dark:text-white">{pct}%</span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-[#fafaf9] dark:bg-[#111110] overflow-hidden">
                                <div style={{ width: `${pct}%` }} className="h-full bg-indigo-500 rounded-full" />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              )}

              {interactionsContentSplit && (() => {
                const total = interactionsContentSplit.reels + interactionsContentSplit.stories + interactionsContentSplit.posts;
                const rows = [
                  { label: "Posts", val: interactionsContentSplit.posts },
                  { label: "Reels", val: interactionsContentSplit.reels },
                  { label: "Stories", val: interactionsContentSplit.stories },
                ];
                return (
                  <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-5 space-y-4">
                    <div className="pb-3 border-b border-[#e4e4e0] dark:border-[#262623] flex items-center justify-between">
                      <h3 className="text-base font-bold text-[#0f0f0e] dark:text-white font-headline">Interactions by Format</h3>
                      <span className="text-[11px] font-mono text-zinc-500">{formatNumber(total)}</span>
                    </div>
                    <div className="space-y-3 text-xs">
                      {rows.map((r) => {
                        const pct = total > 0 ? ((r.val / total) * 100).toFixed(1) : "0.0";
                        return (
                          <div key={r.label} className="space-y-1">
                            <div className="flex justify-between">
                              <span className="text-[#3a3a37] dark:text-zinc-300">{r.label}</span>
                              <span className="font-semibold text-[#0f0f0e] dark:text-white">
                                {formatNumber(r.val)} ({pct}%)
                              </span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-[#fafaf9] dark:bg-[#111110] overflow-hidden">
                              <div style={{ width: `${pct}%` }} className="h-full bg-emerald-500 rounded-full" />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {demographics?.onlineFollowers && Object.keys(demographics.onlineFollowers).length > 0 && (() => {
                const hours = [0, 3, 6, 9, 12, 15, 18, 21];
                const entries = hours.map((h) => {
                  const val = Number(demographics.onlineFollowers[String(h)]) || 0;
                  const label = h === 0 ? "12a" : h < 12 ? `${h}a` : h === 12 ? "12p" : `${h - 12}p`;
                  return { h, label, val };
                });
                const maxVal = Math.max(...entries.map((e) => e.val), 1);
                return (
                  <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-5 space-y-4">
                    <div className="pb-3 border-b border-[#e4e4e0] dark:border-[#262623]">
                      <h3 className="text-base font-bold text-[#0f0f0e] dark:text-white font-headline">Most Active Times</h3>
                    </div>
                    <div className="space-y-2.5 text-xs">
                      {entries.map((e) => (
                        <div key={e.h} className="flex items-center gap-2.5">
                          <span className="w-8 text-[11px] font-mono text-zinc-400 shrink-0">{e.label}</span>
                          <div className="flex-1 h-2 rounded-full bg-[#fafaf9] dark:bg-[#111110] overflow-hidden">
                            <div
                              style={{ width: `${Math.max(4, Math.round((e.val / maxVal) * 100))}%` }}
                              className="h-full bg-pink-500 rounded-full"
                            />
                          </div>
                          <span className="w-10 text-right font-mono text-[11px] text-[#0f0f0e] dark:text-white">{formatNumber(e.val)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* Audience Demographics */}
          {demographics && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {/* Top Cities */}
              <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-5 space-y-4">
                <div className="pb-3 border-b border-[#e4e4e0] dark:border-[#262623]">
                  <h3 className="text-base font-bold text-[#0f0f0e] dark:text-white font-headline">Top Cities</h3>
                </div>
                <div className="space-y-3">
                  {demographics.audienceCity && Object.entries(demographics.audienceCity).sort((a,b) => (b[1] as number) - (a[1] as number)).slice(0, 5).map(([city, count], idx, arr) => (
                    <div key={city} className="space-y-1">
                      <div className="flex justify-between text-xs text-[#3a3a37] dark:text-zinc-300 font-medium">
                        <span className="truncate pr-3">{city}</span>
                        <span className="font-bold text-[#0f0f0e] dark:text-white">{formatNumber(count as number)}</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] overflow-hidden">
                        <div
                          style={{ width: `${Math.min(100, Math.max(5, ((count as number) / (arr[0][1] as number)) * 100))}%` }}
                          className="h-full bg-emerald-500 rounded-full transition-all"
                        />
                      </div>
                    </div>
                  ))}
                  {(!demographics.audienceCity || Object.keys(demographics.audienceCity).length === 0) && (
                    <p className="text-xs text-zinc-500">
                      No data yet. Instagram shares audience data after 100 followers.
                    </p>
                  )}
                </div>
              </div>

              {/* Age & Gender */}
              <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-5 space-y-4">
                <div className="pb-3 border-b border-[#e4e4e0] dark:border-[#262623]">
                  <h3 className="text-base font-bold text-[#0f0f0e] dark:text-white font-headline">Gender & Age</h3>
                </div>
                <div className="space-y-3">
                  {demographics.audienceGenderAge && Object.entries(demographics.audienceGenderAge).sort((a,b) => (b[1] as number) - (a[1] as number)).slice(0, 5).map(([segment, count], idx, arr) => {
                    const label = segment.startsWith("gender:")
                      ? segment.split(":")[1] === "F"
                        ? "Female"
                        : segment.split(":")[1] === "M"
                          ? "Male"
                          : "Other"
                      : segment.startsWith("age:")
                        ? `Age ${segment.split(":")[1]}`
                        : segment;
                    return (
                      <div key={segment} className="space-y-1">
                        <div className="flex justify-between text-xs text-[#3a3a37] dark:text-zinc-300 font-medium">
                          <span className="truncate pr-3">{label}</span>
                          <span className="font-bold text-[#0f0f0e] dark:text-white">{formatNumber(count as number)}</span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] overflow-hidden">
                          <div
                            style={{ width: `${Math.min(100, Math.max(5, ((count as number) / (arr[0][1] as number)) * 100))}%` }}
                            className="h-full bg-purple-500 rounded-full transition-all"
                          />
                        </div>
                      </div>
                    );
                  })}
                  {(!demographics.audienceGenderAge || Object.keys(demographics.audienceGenderAge).length === 0) && (
                    <p className="text-xs text-zinc-500">
                      No data yet. Instagram shares audience data after 100 followers.
                    </p>
                  )}
                </div>
              </div>

              {/* Top Countries */}
              <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-5 space-y-4">
                <div className="pb-3 border-b border-[#e4e4e0] dark:border-[#262623]">
                  <h3 className="text-base font-bold text-[#0f0f0e] dark:text-white font-headline">Top Countries</h3>
                </div>
                <div className="space-y-3">
                  {demographics.audienceCountry && Object.entries(demographics.audienceCountry).sort((a,b) => (b[1] as number) - (a[1] as number)).slice(0, 5).map(([country, count], idx, arr) => (
                    <div key={country} className="space-y-1">
                      <div className="flex justify-between text-xs text-[#3a3a37] dark:text-zinc-300 font-medium">
                        <span className="truncate pr-3">{country}</span>
                        <span className="font-bold text-[#0f0f0e] dark:text-white">{formatNumber(count as number)}</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] overflow-hidden">
                        <div
                          style={{ width: `${Math.min(100, Math.max(5, ((count as number) / (arr[0][1] as number)) * 100))}%` }}
                          className="h-full bg-[#fc4c02] rounded-full transition-all"
                        />
                      </div>
                    </div>
                  ))}
                  {(!demographics.audienceCountry || Object.keys(demographics.audienceCountry).length === 0) && (
                    <p className="text-xs text-zinc-500">
                      No data yet. Instagram shares audience data after 100 followers.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Best Performing Posts Leaderboard */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-[#0f0f0e] dark:text-white font-headline">Top Performing Content</h2>
                <p className="text-xs text-zinc-400 mt-0.5">Ranked by actual like and comment volume on Instagram</p>
              </div>
              <Badge variant="secondary" className="text-xs py-0.5 px-2.5 bg-zinc-800 border border-zinc-700 text-[#3a3a37] dark:text-zinc-300 rounded">
                Top Performers
              </Badge>
            </div>

            {analytics?.topPosts && analytics.topPosts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {analytics.topPosts.map((post: any, idx: number) => (
                  <div
                    key={post.id}
                    onClick={() => setSelectedPostForInsights(post)}
                    className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg overflow-hidden group hover:border-[#fc4c02]/60 transition-colors flex flex-col cursor-pointer"
                  >
                    {/* Post Image / Video Cover with Rank Badge */}
                    <div className="relative aspect-[4/3] w-full bg-[#fafaf9] dark:bg-[#111110] overflow-hidden">
                      <img
                        src={
                          post.media_type === "VIDEO" || post.media_type === "REELS"
                            ? post.thumbnail_url || post.media_url
                            : post.media_url || post.thumbnail_url
                        }
                        alt={post.caption || "Instagram post thumbnail"}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src =
                            "data:image/svg+xml;charset=UTF-8,%3Csvg%20width%3D%22400%22%20height%3D%22300%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20400%20300%22%3E%3Crect%20fill%3D%22%2318181b%22%20width%3D%22400%22%20height%3D%22300%22%2F%3E%3Ctext%20fill%3D%22%2371717a%22%20font-family%3D%22sans-serif%22%20font-size%3D%2213%22%20x%3D%2250%25%22%20y%3D%2250%25%22%20text-anchor%3D%22middle%22%20dominant-baseline%3D%22middle%22%3EInstagram%20Media%3C%2Ftext%3E%3C%2Fsvg%3E";
                        }}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                      {(post.media_type === "VIDEO" || post.media_type === "REELS") && (
                        <div className="absolute bottom-3 left-3 px-2 py-0.5 rounded bg-black/75 text-[10px] font-semibold text-white uppercase tracking-wider">
                          {post.media_type === "REELS" ? "Reel" : "Video"}
                        </div>
                      )}
                      <div className="absolute top-3 left-3 px-2.5 py-0.5 rounded bg-[#fc4c02] text-white font-black text-xs">
                        #{idx + 1}
                      </div>
                      <div className="absolute top-3 right-3 px-2 py-0.5 rounded bg-black/80 text-[10px] font-bold text-emerald-400 border border-emerald-500/30">
                        Top Performer
                      </div>
                    </div>

                    {/* Post Content & Metrics */}
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div>
                        <p className="text-xs text-[#3a3a37] dark:text-zinc-200 font-medium line-clamp-2 leading-relaxed">
                          {post.caption || "No caption provided"}
                        </p>
                        <p className="text-[11px] text-zinc-500 mt-1.5 font-mono">{formatDate(post.timestamp)}</p>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-[#e4e4e0] dark:border-[#262623]">
                        <div className="flex items-center gap-3 text-xs">
                          <span className="flex items-center gap-1.5 text-[#fc4c02] font-bold bg-[#fc4c02]/10 px-2 py-1 rounded">
                            <Heart className="w-3.5 h-3.5 fill-pink-500/30" />
                            <span>{formatNumber(post.like_count)}</span>
                          </span>
                          <span className="flex items-center gap-1.5 text-indigo-400 font-bold bg-indigo-500/10 px-2 py-1 rounded">
                            <MessageCircle className="w-3.5 h-3.5 fill-indigo-500/30" />
                            <span>{formatNumber(post.comments_count)}</span>
                          </span>
                        </div>

                        {post.permalink && (
                          <a
                            href={post.permalink}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-md bg-zinc-800 border border-zinc-700 text-zinc-300 hover:text-white hover:border-[#fc4c02] transition-colors"
                            title="Open on Instagram"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-white dark:bg-[#181816] border border-dashed border-[#e4e4e0] dark:border-[#262623] rounded-lg p-12 text-center space-y-2">
                <BarChart2 className="w-10 h-10 text-zinc-500 mx-auto mb-2" />
                <p className="text-base font-bold text-[#0f0f0e] dark:text-white font-headline">
                  {analytics?.account
                    ? "Metrics for individual posts are currently indexing on Meta Graph API."
                    : "Connect your Instagram account to view performance leaderboard."}
                </p>
                <p className="text-xs text-zinc-400 max-w-md mx-auto leading-relaxed">
                  Once published posts receive engagement, ranked insights will populate here automatically.
                </p>
              </div>
            )}
          </div>
        </main>
      </div>

      {selectedPostForInsights && (
        <PostInsightsModal
          post={selectedPostForInsights}
          onClose={() => setSelectedPostForInsights(null)}
        />
      )}

      <MobileNav />
    </div>
  );
}
