"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  PlusSquare,
  BarChart3,
  Users,
  Eye,
  HeartHandshake,
  Image as ImageIcon,
  ArrowRight,
  Zap,
  MessageSquare,
  Share2,
  Send,
  ShieldCheck,
  Bot,
  Sparkles,
} from "lucide-react";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Header } from "@/components/layout/header";
import { CapabilityBadges } from "@/components/instagram/capability-badges";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatNumber, formatDate } from "@/lib/utils";
import { InstagramMediaItem } from "@/lib/meta/types";
import { PostInsightsModal } from "@/components/posts/post-insights-modal";
import {
  MilestoneCelebrationModal,
  formatMilestoneLabel,
  getMilestoneProgress,
} from "@/components/dashboard/milestone-celebration-modal";

const AUTO_DM_TEMPLATES = [
  {
    id: "product_link",
    tag: "MOST POPULAR",
    title: "Send link when someone comments",
    desc: 'Comment "LINK" → Auto-DM button straight to your store, Wishlink, or Topmate.',
    cta: "Use template",
  },
  {
    id: "free_guide",
    tag: "FOLLOWER GROWTH",
    title: "Require follow before unlocking",
    desc: "Check follower status first, nudge non-followers, then unlock your PDF or link.",
    cta: "Use template",
  },
  {
    id: "book_call",
    tag: "LEADS",
    title: "Book calls from Reel comments",
    desc: "Reply automatically with your calendar booking button when fans ask for pricing.",
    cta: "Use template",
  },
  {
    id: "basics",
    tag: "DM SETUP",
    title: "DM Ice Breakers & Menu",
    desc: "Set suggested questions & drawer links that appear whenever someone opens your DM.",
    href: "/automations?tab=basics",
    cta: "Open Basics",
  },
];

export default function DashboardPage() {
  const router = useRouter();
  const [selectedPostForInsights, setSelectedPostForInsights] = useStateSafe<InstagramMediaItem | null>(null);
  const [showMilestoneModal, setShowMilestoneModal] = useStateSafe<boolean>(false);

  const { data: authData } = useQuery({
    queryKey: ["auth-me"],
    queryFn: async () => (await fetch("/api/auth/me")).json(),
  });

  const {
    data: capabilities,
    isLoading: isCapLoading,
    refetch: refetchCap,
  } = useQuery({
    queryKey: ["meta-account"],
    queryFn: async () => (await fetch("/api/meta/account")).json(),
  });

  useEffect(() => {
    // Redirect only when no Instagram account is stored at all. A failed live Meta
    // check (expired token, Meta outage) must not bounce the user back to /connect.
    if (!isCapLoading && capabilities && capabilities.hasAccount === false) {
      const explore =
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("explore") === "1";
      if (!explore) {
        router.replace("/connect");
      }
    }
  }, [isCapLoading, capabilities, router]);

  const { data: analytics, isLoading: isAnalyticsLoading } = useQuery({
    queryKey: ["meta-analytics"],
    queryFn: async () => {
      const res = await fetch("/api/meta/analytics");
      if (!res.ok) return null;
      return res.json();
    },
    enabled: Boolean(capabilities?.connected),
  });

  const { data: funnelsData } = useQuery({
    queryKey: ["growth-funnels"],
    queryFn: async () => (await fetch("/api/meta/growth-funnel")).json(),
  });

  const username = capabilities?.username || "Creator";
  const dmsSent = funnelsData?.stats?.dmsSent ?? 0;
  const followersGained = funnelsData?.stats?.followersGained ?? 0;
  const realFollowersRaw = capabilities?.followersCount ?? analytics?.account?.followersCount ?? null;
  const realFollowers = typeof realFollowersRaw === "number" ? realFollowersRaw : null;
  const milestoneInfo = getMilestoneProgress(realFollowers);

  useEffect(() => {
    if (typeof window === "undefined" || !capabilities?.userId || !milestoneInfo.reached) return;
    const key = `viralokit_celebrated_milestone_${capabilities.userId}`;
    const lastCelebrated = Number(localStorage.getItem(key) || "0");
    if (milestoneInfo.reached > lastCelebrated) {
      localStorage.setItem(key, String(milestoneInfo.reached));
      setShowMilestoneModal(true);
    }
  }, [capabilities?.userId, milestoneInfo.reached]);

  const statCards = [
    {
      title: "Real Followers",
      value: realFollowers !== null ? realFollowers.toLocaleString() : "—",
      icon: Users,
      color: "text-[#0f0f0e] dark:text-[#f5f5f3]",
      sub: milestoneInfo.reached
        ? `${formatMilestoneLabel(milestoneInfo.reached)} milestone reached${milestoneInfo.next ? ` · Next: ${formatMilestoneLabel(milestoneInfo.next)}` : ""}`
        : milestoneInfo.next
          ? `Live count · Next goal: ${formatMilestoneLabel(milestoneInfo.next)}`
          : "Live Instagram profile",
      actionLabel: capabilities?.connected ? "Celebrate & Share" : undefined,
      onAction: () => setShowMilestoneModal(true),
    },
    {
      title: "Auto-DMs Sent",
      value: formatNumber(dmsSent),
      icon: Send,
      color: "text-[#fc4c02]",
      sub: `${followersGained} gained via Follow Gate`,
    },
    {
      title: "28-Day Reach",
      value: formatNumber(analytics?.insights?.reach),
      icon: Eye,
      color: "text-[#3a3a37] dark:text-[#c9c9c4]",
      sub: "Unique accounts reached",
    },
    {
      title: "Interactions",
      value: formatNumber(analytics?.insights?.totalInteractions),
      icon: HeartHandshake,
      color: "text-[#1f9d55] dark:text-[#34d399]",
      sub: "Likes, comments & saves",
    },
  ];

  const recentMedia = analytics?.recentMedia || [];

  return (
    <div className="flex min-h-screen bg-[#fafaf9] dark:bg-[#111110] text-[#0f0f0e] dark:text-[#f5f5f3] font-sans overflow-x-clip">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        <Header
          user={authData?.user}
          accountUsername={capabilities?.username}
          isConnected={capabilities?.connected}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-7xl mx-auto w-full space-y-6 sm:space-y-7">
          {/* Creator Outcome Hero */}
          <div className="rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] p-5 sm:p-7">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-2">
                <h1 className="text-2xl sm:text-4xl font-normal tracking-[-0.025em] text-[#0f0f0e] dark:text-[#f5f5f3] font-headline leading-tight">
                  {capabilities?.connected ? (
                    <>
                      Welcome back, <span className="italic text-[#6b6b66] dark:text-[#c9c9c4]">@{username}</span>
                    </>
                  ) : (
                    <>
                      Welcome to <span className="italic text-[#6b6b66] dark:text-[#c9c9c4]">ViraloKit</span>
                    </>
                  )}
                </h1>
                <p className="text-sm text-[#6b6b66] dark:text-[#8e8e88] max-w-xl leading-relaxed">
                  Turn post &amp; reel comments into automatic DMs, grow your followers before sending links, and publish across Instagram, Threads &amp; Facebook.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Link href="/automations" className="flex-1 sm:flex-initial">
                  <Button variant="accent" className="w-full sm:w-auto h-11 px-5 font-medium text-xs gap-2 whitespace-nowrap">
                    <Zap className="w-3.5 h-3.5" />
                    <span>+ New Auto-DM</span>
                  </Button>
                </Link>
                <Link href="/create" className="flex-1 sm:flex-initial">
                  <Button variant="secondary" className="w-full sm:w-auto h-11 px-4 text-xs gap-2 whitespace-nowrap">
                    <PlusSquare className="w-3.5 h-3.5 text-[#fc4c02]" />
                    <span>Create Post</span>
                  </Button>
                </Link>
              </div>
            </div>
          </div>

          {/* Creator Outcome Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {statCards.map((stat: any, i) => {
              const Icon = stat.icon;
              return (
                <Card key={i}>
                  <CardHeader className="flex flex-row items-center justify-between pb-2 p-4 sm:p-6">
                    <span className="text-xs font-medium text-[#6b6b66] dark:text-[#8e8e88]">{stat.title}</span>
                    <Icon className={`w-4 h-4 ${stat.color}`} />
                  </CardHeader>
                  <CardContent className="space-y-1.5 p-4 sm:p-6 pt-0 sm:pt-0">
                    <div className="text-xl sm:text-2xl font-mono font-medium text-[#0f0f0e] dark:text-[#f5f5f3] tracking-tight tabular-nums">
                      {stat.value || "0"}
                    </div>
                    <p className="text-[11px] text-[#6b6b66] leading-snug">{stat.sub}</p>
                    {stat.actionLabel && (
                      <button
                        type="button"
                        onClick={stat.onAction}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#fc4c02] hover:underline pt-0.5 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>{stat.actionLabel}</span>
                      </button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Set up Auto-DM on your latest Reels & Posts */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-normal text-[#0f0f0e] dark:text-[#f5f5f3] font-headline">
                  Set up Auto-DM on your latest posts
                </h2>
                <p className="text-xs text-[#6b6b66] dark:text-[#8e8e88] mt-0.5">
                  Pick any post below to attach a keyword trigger like LINK or GUIDE in seconds.
                </p>
              </div>
              <Link href="/posts" className="text-xs text-[#fc4c02] hover:underline font-medium inline-flex items-center gap-1 shrink-0">
                <span>All posts</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {isAnalyticsLoading ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-56 sm:h-64 bg-white dark:bg-[#181816] rounded-[14px] animate-pulse border border-[#e4e4e0] dark:border-[#262623]" />
                ))}
              </div>
            ) : recentMedia.length > 0 ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {recentMedia.slice(0, 4).map((post: any) => {
                  const activeRules = (funnelsData?.funnels || []).filter((f: any) => f.is_active);
                  const specificRule = activeRules.find(
                    (f: any) => String(f.target_media_id || "") === String(post.id)
                  );
                  const globalRule = activeRules.find((f: any) => !f.target_media_id);
                  const matchedRule = specificRule || globalRule;

                  return (
                  <div
                    key={post.id}
                    className="rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] overflow-hidden flex flex-col justify-between"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedPostForInsights(post)}
                      className="relative aspect-square w-full bg-[#f2f2f0] dark:bg-[#111110] overflow-hidden group cursor-pointer text-left"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={post.thumbnail_url || post.media_url}
                        alt={post.caption || "Instagram post"}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        loading="lazy"
                      />
                      {matchedRule && (
                        <span
                          className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold flex items-center gap-1 ${
                            specificRule
                              ? "bg-[#fc4c02] text-white"
                              : "bg-black/70 text-white border border-white/15"
                          }`}
                        >
                          <Zap className="w-2.5 h-2.5" />
                          {matchedRule.keyword}
                          {!specificRule ? " (All)" : ""}
                        </span>
                      )}
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/70 text-[10px] font-mono text-white flex items-center gap-1">
                        <BarChart3 className="w-3 h-3 text-[#fc4c02]" /> Insights
                      </span>
                    </button>

                    <div className="p-3 sm:p-3.5 space-y-3">
                      <div>
                        <p className="text-xs text-[#3a3a37] dark:text-[#c9c9c4] line-clamp-2 leading-snug min-h-[2rem]">
                          {post.caption || "No caption"}
                        </p>
                        <p className="text-[11px] font-mono text-[#6b6b66] mt-1">
                          {formatDate(post.timestamp)} · {post.comments_count ?? 0} comments
                        </p>
                      </div>

                      <Link href={`/automations?mediaId=${post.id}`} className="block">
                        <Button variant="secondary" className="w-full h-9 text-xs font-medium justify-between px-3">
                          <span>
                            {specificRule ? `Auto-DM Active (${specificRule.keyword})` : "Set up Auto-DM"}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-[#fc4c02]" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-8 sm:p-10 text-center rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-3">
                <ImageIcon className="w-7 h-7 text-[#fc4c02] mx-auto" />
                <h3 className="font-headline text-xl text-[#0f0f0e] dark:text-white">
                  Connect Instagram to load your posts
                </h3>
                <p className="text-xs text-[#6b6b66] dark:text-[#8e8e88] max-w-sm mx-auto">
                  Once your Instagram account is connected, your Reels and Posts appear right here for 1-click Auto-DM setup.
                </p>
                <Link href="/connect">
                  <Button variant="accent" className="text-xs h-10 px-5">
                    Connect Account
                  </Button>
                </Link>
              </div>
            )}
          </section>

          {/* 4 Quick-Start Auto-DM Templates */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-normal text-[#0f0f0e] dark:text-[#f5f5f3] font-headline">
                Popular Auto-DM templates
              </h2>
              <Link href="/automations" className="text-xs text-[#6b6b66] dark:text-[#8e8e88] hover:text-[#fc4c02] shrink-0">
                Open Flow Builder →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {AUTO_DM_TEMPLATES.map((t) => (
                <Link
                  key={t.id}
                  href={t.href || `/automations?template=${t.id}`}
                  className="group p-5 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] hover:border-[#fc4c02]/50 flex flex-col justify-between space-y-4 transition-colors"
                >
                  <div className="space-y-2">
                    <span className="font-mono text-[10px] text-[#fc4c02] tracking-wider">
                      {t.tag}
                    </span>
                    <h3 className="text-sm font-medium text-[#0f0f0e] dark:text-white group-hover:text-[#fc4c02] transition-colors">
                      {t.title}
                    </h3>
                    <p className="text-xs text-[#6b6b66] dark:text-[#8e8e88] leading-relaxed">{t.desc}</p>
                  </div>
                  <div className="pt-2 border-t border-[#e4e4e0] dark:border-[#262623] flex items-center justify-between text-xs font-medium text-[#0f0f0e] dark:text-[#f5f5f3]">
                    <span>{t.cta}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#fc4c02] group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </Link>
              ))}
            </div>
          </section>

          {/* Direct Inbox & Multi-Channel Shortcuts */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Link
              href="/messages"
              className="p-4 sm:p-5 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] hover:border-[#fc4c02]/50 flex items-center justify-between transition-colors"
            >
              <div className="flex items-center gap-3">
                <MessageSquare className="w-5 h-5 text-[#fc4c02] shrink-0" />
                <div>
                  <span className="text-sm font-medium text-[#0f0f0e] dark:text-white block">Direct Inbox</span>
                  <span className="text-xs text-[#6b6b66] dark:text-[#8e8e88]">Reply with DMs, voice notes &amp; PDFs</span>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#6b6b66] dark:text-[#8e8e88]" />
            </Link>

            <Link
              href="/channels"
              className="p-4 sm:p-5 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] hover:border-[#fc4c02]/50 flex items-center justify-between transition-colors"
            >
              <div className="flex items-center gap-3">
                <Share2 className="w-5 h-5 text-[#1f9d55] dark:text-[#34d399] shrink-0" />
                <div>
                  <span className="text-sm font-medium text-[#0f0f0e] dark:text-white block">Threads &amp; Facebook</span>
                  <span className="text-xs text-[#6b6b66] dark:text-[#8e8e88]">Connect &amp; publish updates in one place</span>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#6b6b66] dark:text-[#8e8e88]" />
            </Link>

            <Link
              href="/agent-connect"
              className="p-4 sm:p-5 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] hover:border-[#fc4c02]/50 flex items-center justify-between transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Bot className="w-5 h-5 text-[#fc4c02] shrink-0" />
                <div className="min-w-0">
                  <span className="text-sm font-medium text-[#0f0f0e] dark:text-white block">Agent Connect (MCP)</span>
                  <span className="text-xs text-[#6b6b66] dark:text-[#8e8e88]">Use ViraloKit inside ChatGPT, Claude &amp; Cursor</span>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#6b6b66] dark:text-[#8e8e88] shrink-0" />
            </Link>
          </div>

          <CapabilityBadges
            capabilities={capabilities}
            isLoading={isCapLoading}
            onRefresh={() => refetchCap()}
          />

          {!capabilities?.connected && !isCapLoading && (
            <div className="p-5 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] flex flex-col sm:flex-row items-start sm:items-center gap-4 justify-between">
              <div className="flex items-center gap-3">
                <ShieldCheck className="w-5 h-5 text-[#1f9d55] dark:text-[#34d399] shrink-0" />
                <div>
                  <p className="text-sm font-medium text-[#0f0f0e] dark:text-[#f5f5f3]">
                    {capabilities?.hasAccount
                      ? "Instagram session needs a refresh"
                      : "Connect your Instagram account"}
                  </p>
                  <p className="text-xs text-[#6b6b66] dark:text-[#8e8e88]">
                    {capabilities?.hasAccount
                      ? capabilities?.reason || "Reconnect to refresh your Meta access token."
                      : "1-tap setup — takes under 30 seconds"}
                  </p>
                </div>
              </div>
              <Link href="/connect" className="w-full sm:w-auto">
                <Button variant="accent" className="w-full sm:w-auto text-xs font-medium px-5 h-10 shrink-0">
                  {capabilities?.hasAccount ? "Reconnect Account" : "Connect Account"}
                </Button>
              </Link>
            </div>
          )}
        </main>
      </div>

      {selectedPostForInsights && (
        <PostInsightsModal
          post={selectedPostForInsights}
          onClose={() => setSelectedPostForInsights(null)}
        />
      )}

      <MilestoneCelebrationModal
        open={showMilestoneModal}
        onClose={() => setShowMilestoneModal(false)}
        username={username}
        followersCount={realFollowers ?? 0}
        defaultMilestone={milestoneInfo.reached}
      />

      <MobileNav />
    </div>
  );
}

function useStateSafe<T>(initial: T) {
  return React.useState<T>(initial);
}
