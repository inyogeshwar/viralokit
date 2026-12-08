"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Plus,
  Minus,
  Shuffle,
  Lock,
  ShieldCheck,
} from "lucide-react";

type DeckCardId = "carousel" | "funnel" | "channels" | "insights";
type CompareKey = "dm" | "carousel" | "channels";
type StudioTabKey = "composer" | "funnels" | "channels" | "insights";
type FooterChannelKey = "instagram" | "threads" | "facebook" | "gemini";

const DECK_CARDS: Array<{
  id: DeckCardId;
  index: string;
  label: string;
  title: string;
  meta: string;
  metricLabel: string;
  metricValue: string;
  rows: Array<{ left: string; right: string; highlight?: boolean }>;
}> = [
  {
    id: "carousel",
    index: "01",
    label: "PUBLISHING",
    title: "Multi-slide carousel composer",
    meta: "Graph API v27.0 · 2–10 slides",
    metricLabel: "Publish Limit",
    metricValue: "100 / 24h",
    rows: [
      { left: "Media Pipeline", right: "Cloudinary Isolated CDN", highlight: true },
      { left: "Slide Ordering", right: "Drag 1 → 10 Carousel" },
      { left: "Caption Linter", right: "Hook + Cutoff Score" },
    ],
  },
  {
    id: "funnel",
    index: "02",
    label: "AUTOMATION",
    title: "Follow-to-Unlock DM funnel",
    meta: "HMAC Webhook · Real-time",
    metricLabel: "Reply Mode",
    metricValue: "Follow-Gate",
    rows: [
      { left: "Trigger Keyword", right: 'COMMENT "LINK"', highlight: true },
      { left: "Ownership Check", right: "is_user_follow_business" },
      { left: "Payload Delivery", right: "Public Reply + Direct DM" },
    ],
  },
  {
    id: "channels",
    index: "03",
    label: "CROSS-POST",
    title: "Threads & Facebook Page sync",
    meta: "Per-tenant encrypted tokens",
    metricLabel: "Tenant Scope",
    metricValue: "RLS Locked",
    rows: [
      { left: "Threads API", right: "graph.threads.net/v1.0", highlight: true },
      { left: "Facebook Page", right: "Status + Link + Photo" },
      { left: "AI Auto-Reply", right: "Per-user BYOK Gemini" },
    ],
  },
  {
    id: "insights",
    index: "04",
    label: "ANALYTICS",
    title: "Verified post & audience reach",
    meta: "Live Meta Insights · No estimates",
    metricLabel: "Data Source",
    metricValue: "Official API",
    rows: [
      { left: "Breakdown", right: "Reach, Saves, Shares", highlight: true },
      { left: "Competitor Lookup", right: "Business Discovery" },
      { left: "Media Storage", right: "25 GB Per Creator" },
    ],
  },
];

const COMPARATOR_DATA: Record<
  CompareKey,
  {
    tabLabel: string;
    withoutTitle: string;
    withoutIssues: string;
    withoutBullets: string[];
    withTitle: string;
    withStatus: string;
    withBullets: string[];
  }
> = {
  dm: {
    tabLabel: "Keyword DM Funnel",
    withoutTitle: "Browser scripts & shared bots",
    withoutIssues: "4 failure modes",
    withoutBullets: [
      "Headless browser logins trigger Meta checkpoint locks and reach throttling.",
      "Unscoped webhook handlers leak triggers across accounts or fail signature verification.",
      "No real follow-gate verification before sending affiliate or product links.",
      "PC must stay powered on for comment polling loops.",
    ],
  withTitle: "ViraloKit Webhook Funnel",
    withStatus: "0 policy flags",
    withBullets: [
      "HMAC SHA-256 verified Meta Webhooks run 24/7 in serverless cloud.",
      "Every rule is strictly isolated by user_id and instagram_account_id under Supabase RLS.",
      "Checks live follower relationship before unlocking the direct message link.",
      "Supports custom product URLs, attachment links, and public comment replies.",
    ],
  },
  carousel: {
    tabLabel: "Carousel Scheduler",
    withoutTitle: "Manual mobile drafts & Drive folders",
    withoutIssues: "3 bottlenecks",
    withoutBullets: [
      "Uploading 10 slides sequentially across AirDrop or Google Drive wastes 25 minutes per post.",
      "Re-using shared CDN buckets exposes filenames and breaks asset cleanup.",
      "Generic AI wrappers rewrite captions with robotic filler phrases.",
    ],
    withTitle: "ViraloKit Studio & Cloudinary",
    withStatus: "Ready to queue",
    withBullets: [
      "Uploads directly to your user-isolated folder (ig_{username}) with instant cleanup.",
      "Visual Gemini analysis reads the actual slide before suggesting hooks and hashtags.",
      "Schedules directly to Vercel Cron with account-ID ownership guards.",
    ],
  },
  channels: {
    tabLabel: "Multi-Channel Sync",
    withoutTitle: "Disconnected tabs & expired tokens",
    withoutIssues: "3 gaps",
    withoutBullets: [
      "Switching between Meta Business Suite, Threads mobile, and Notion calendars breaks flow.",
      "Hardcoded environment tokens break multi-user onboarding and cross-post isolation.",
      "Platform-wide AI quotas hit 429 rate limits as soon as multiple creators post together.",
    ],
    withTitle: "Per-Creator Encrypted Vault",
    withStatus: "Isolated SaaS",
    withBullets: [
      "Every creator connects their own Instagram OAuth, Threads token, and Facebook Page.",
      "Tokens are AES-256 encrypted at rest and never fall back across users.",
      "Save your own Google Gemini API key so captions and 24/7 auto-replies never stall.",
    ],
  },
};

const STUDIO_SURFACES: Record<
  StudioTabKey,
  {
    label: string;
    headline: string;
    summary: string;
    specs: Array<{ k: string; v: string }>;
  }
> = {
  composer: {
    label: "Studio Composer",
    headline: "Visual composer for Reels, Stories, Images, and 10-slide Carousels.",
    summary:
      "Arrange slides, lint caption line breaks before the Instagram fold, and publish immediately or queue on cron.",
    specs: [
      { k: "Containers", v: "Official Graph API v27.0 media containers" },
      { k: "Storage", v: "Isolated Cloudinary prefix per authenticated creator" },
      { k: "AI Copy", v: "Gemini 2.5 Flash vision analysis + tone presets" },
    ],
  },
  funnels: {
    label: "Growth Funnels",
    headline: "Turn post comments into verified DM conversations automatically.",
    summary:
      "Attach keyword triggers to a specific Reel or every post. Verify follow status and reply both publicly and privately.",
    specs: [
      { k: "Verification", v: "Multi-app X-Hub-Signature-256 HMAC validation" },
      { k: "Scoping", v: "Strict Postgres NOT NULL + owner RLS on every rule" },
      { k: "Triggers", v: "Specific media ID targeting or account-wide keywords" },
    ],
  },
  channels: {
    label: "Channels",
    headline: "Publish to Threads and Facebook Pages from the same workspace.",
    summary:
      "Verify your own Threads token in one click, exchange short-lived tokens for 60-day credentials, and post to your Page.",
    specs: [
      { k: "Threads", v: "graph.threads.net/v1.0 live profile check + reply composer" },
      { k: "Facebook", v: "Link, text, and photo publishing via Page token" },
      { k: "Separation", v: "Switching IG accounts never carries over stale channel tokens" },
    ],
  },
  insights: {
    label: "Live Insights",
    headline: "Real reach, saves, shares, and competitor benchmarks.",
    summary:
      "Pull verified metrics directly from Meta Insights and inspect public creator profiles via Business Discovery.",
    specs: [
      { k: "Metrics", v: "Reach, interactions, likes, comments, saves, 24h quota" },
      { k: "Discovery", v: "Look up public @username profiles & hashtag trends" },
      { k: "Meta Docs", v: "Built-in offline index of 70+ Graph API reference guides" },
    ],
  },
};

const FAQ_ITEMS = [
  {
    q: "Can anyone sign up and use ViraloKit with their own social accounts?",
    a: "Yes. Every user signs in with their own Supabase account, connects their own Instagram Professional profile via Meta OAuth, and optionally links their own Threads token, Facebook Page, and Gemini API key. Database row-level security and unique account constraints prevent cross-account access.",
  },
  {
    q: "Why does ViraloKit use Bring-Your-Own-Key (BYOK) for Google Gemini?",
    a: "Shared AI keys hit free-tier 15 RPM rate limits quickly when multiple creators automate comment replies at once. You can paste your free Google AI Studio key in Settings — it works in your browser and can also be encrypted in your account for 24/7 background auto-replies.",
  },
  {
    q: "Is automation compliant with Meta policies?",
    a: "Yes. ViraloKit communicates exclusively with official Meta Graph API v27.0 and Threads v1.0 endpoints using OAuth tokens and HMAC-verified webhooks. It never runs headless browsers or credential scraping.",
  },
  {
    q: "How do Threads and Facebook Page connections stay separate per user?",
    a: "Channel credentials are verified live against Meta and stored encrypted inside each user's own database row. Connecting or disconnecting Threads or a Facebook Page only affects your workspace.",
  },
  {
    q: "Is ViraloKit really free to start?",
    a: "Yes — creating a workspace, connecting your Meta OAuth channels, publishing via Graph API, and bringing your free Google AI Studio Gemini key costs $0.",
  },
];

const FOOTER_CHANNELS: Record<
  FooterChannelKey,
  {
    label: string;
    rows: Array<{ key: string; value: string }>;
  }
> = {
  instagram: {
    label: "Instagram",
    rows: [
      { key: "Endpoint", value: "graph.instagram.com / graph.facebook.com v27.0" },
      { key: "Auth Flow", value: "Instagram Business Login + Facebook OAuth CSRF state" },
      { key: "Isolation", value: "UNIQUE(user_id), UNIQUE(instagram_user_id), Supabase RLS" },
      { key: "Start Path", value: "Settings → Connect Instagram" },
    ],
  },
  threads: {
    label: "Threads",
    rows: [
      { key: "Endpoint", value: "graph.threads.net/v1.0" },
      { key: "Token Tool", value: "Built-in 60-day short-to-long token exchanger" },
      { key: "Verification", value: "Live /me profile probe before encrypted save" },
      { key: "Start Path", value: "Channels → Threads Studio → Verify & Save" },
    ],
  },
  facebook: {
    label: "Facebook Page",
    rows: [
      { key: "Endpoint", value: "graph.facebook.com/v27.0/{page_id}/feed & /photos" },
      { key: "Connect Mode", value: "Facebook Login OAuth or Page Access Token" },
      { key: "Auto-Discovery", value: "Resolves page_id & page_name from /me/accounts" },
      { key: "Start Path", value: "Channels → Facebook Page" },
    ],
  },
  gemini: {
    label: "BYOK AI & Cloud",
    rows: [
      { key: "AI Engine", value: "Google Gemini 2.5 Flash / Flash Lite (BYOK)" },
      { key: "Cron Usage", value: "Optional encrypted server key for 24/7 comment replies" },
      { key: "Media CDN", value: "Cloudinary folder isolation: viralokit/users/ig_{handle}" },
      { key: "Start Path", value: "Settings → Google Gemini API Key" },
    ],
  },
};

export default function LandingPage() {
  const [activeCardIndex, setActiveCardIndex] = useState(0);
  const [compareTab, setCompareTab] = useState<CompareKey>("dm");
  const [splitRatio, setSplitRatio] = useState(50);
  const [studioTab, setStudioTab] = useState<StudioTabKey>("composer");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [footerChannel, setFooterChannel] = useState<FooterChannelKey>("instagram");

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://viralokit.vercel.app/#organization",
        name: "ViraloKit",
        url: "https://viralokit.vercel.app",
        logo: "https://viralokit.vercel.app/icon.png",
        description:
          "Multi-tenant Instagram, Threads, and Facebook Page creator studio built on Meta Graph API v27.0",
      },
      {
        "@type": "SoftwareApplication",
        "@id": "https://viralokit.vercel.app/#software",
        name: "ViraloKit — Creator Studio",
        operatingSystem: "Web",
        applicationCategory: "BusinessApplication",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      },
    ],
  };

  const activeComparison = COMPARATOR_DATA[compareTab];
  const activeSurface = STUDIO_SURFACES[studioTab];
  const activeFooterSpec = FOOTER_CHANNELS[footerChannel];

  const handleDealAgain = () => {
    setActiveCardIndex((prev) => (prev + 1) % DECK_CARDS.length);
  };

  return (
    <div className="min-h-screen bg-[#fafaf9] text-[#0f0f0e] font-sans flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* =================================================================== */}
      {/* FIXED EDITORIAL NAVBAR (72px) */}
      {/* =================================================================== */}
      <header className="sticky top-0 z-40 h-[72px] w-full border-b border-[#e4e4e0] bg-[#fafaf9]/85 backdrop-blur-md">
        <div className="max-w-[1240px] mx-auto h-full px-4 sm:px-8 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-1.5 group">
            <span className="font-mono text-lg font-medium text-[#fc4c02] transition-transform duration-150 group-hover:translate-x-0.5">
              /
            </span>
            <span className="font-brand text-[21px] tracking-[-0.02em] text-[#0f0f0e]">
              viralokit
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-[14px] text-[#6b6b66]">
            <a href="#comparator" className="hover:text-[#0f0f0e] transition-colors">
              Comparison
            </a>
            <a href="#workflow" className="hover:text-[#0f0f0e] transition-colors">
              Workflow
            </a>
            <a href="#studio" className="hover:text-[#0f0f0e] transition-colors">
              Studio
            </a>
            <a href="#questions" className="hover:text-[#0f0f0e] transition-colors">
              Questions
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="hidden sm:inline-flex items-center px-3.5 py-2 rounded-full text-[13px] font-medium text-[#3a3a37] hover:bg-[#f2f2f0] transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0f0f0e] text-[#fafaf9] text-[13px] font-medium hover:bg-[#272724] active:scale-[0.97] transition-all"
            >
              <span>Open Studio</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#fc4c02]" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* ================================================================= */}
        {/* HERO — WARM PAPER + ARCHITECTURAL GRID + FANNED PRODUCT DECK */}
        {/* ================================================================= */}
        <section className="editorial-grid-bg border-b border-[#e4e4e0] pt-16 sm:pt-24 pb-20 sm:pb-28 px-4 sm:px-8">
          <div className="max-w-[1240px] mx-auto">
            <div className="max-w-3xl mx-auto text-center space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#f2f2f0] border border-[#e4e4e0] text-[12px] font-mono text-[#3a3a37]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#fc4c02]" />
                <span>META GRAPH API v27.0 · MULTI-TENANT SAAS</span>
              </div>

              <h1
                className="font-headline font-normal text-[#0f0f0e] tracking-[-0.035em] leading-[1.03]"
                style={{ fontSize: "clamp(2.65rem, 1.5rem + 3.9vw, 5.15rem)" }}
              >
                Publish, automate, and measure.{" "}
                <span className="italic text-[#3a3a37]">
                  On your own Meta credentials.
                </span>
              </h1>

              <p className="text-[16px] sm:text-[17px] text-[#6b6b66] max-w-xl mx-auto leading-[1.55]">
                Connect Instagram OAuth, Threads, Facebook Pages, and your Google Gemini
                key in one isolated creator workspace — built without scraping or shared
                tokens.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <Link
                  href="/login"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#0f0f0e] text-[#fafaf9] text-[14px] font-medium hover:bg-[#272724] active:scale-[0.97] transition-all"
                >
                  <span>Create Free Workspace</span>
                  <ArrowRight className="w-4 h-4 text-[#fc4c02]" />
                </Link>
                <a
                  href="#comparator"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#fafaf9] border border-[#d4d4cf] text-[#0f0f0e] text-[14px] font-medium hover:bg-[#f2f2f0] transition-colors"
                >
                  <span>Compare Workflows</span>
                </a>
              </div>
            </div>

            {/* Interactive Fanned Card Deck ("Deal again") */}
            <div className="mt-14 sm:mt-16 max-w-5xl mx-auto">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
                {DECK_CARDS.map((card, idx) => {
                  const isActive = idx === activeCardIndex;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setActiveCardIndex(idx)}
                      className={`text-left rounded-[14px] border overflow-hidden transition-all duration-300 p-5 flex flex-col justify-between cursor-pointer ${
                        isActive
                          ? "md:col-span-6 bg-[#121211] text-[#f5f5f3] border-[#121211] shadow-[0_24px_48px_-18px_rgba(15,15,14,0.28)]"
                          : "md:col-span-2 bg-[#fafaf9] text-[#0f0f0e] border-[#e4e4e0] hover:border-[#d4d4cf] hover:bg-[#f2f2f0]"
                      }`}
                    >
                      <div className="space-y-3 min-w-0">
                        <div className="flex items-center justify-between gap-2 min-w-0">
                          <span
                            className={`font-mono text-[11px] tracking-wider truncate ${
                              isActive ? "text-[#fc4c02]" : "text-[#6b6b66]"
                            }`}
                          >
                            {isActive ? `${card.index} · ${card.label}` : card.index}
                          </span>
                          {isActive && (
                            <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full tabular-nums bg-[#1c1c1a] text-[#c9c9c4] border border-white/10 whitespace-nowrap shrink-0">
                              {card.metricValue}
                            </span>
                          )}
                        </div>

                        <h2
                          className={`font-headline font-normal leading-snug ${
                            isActive ? "text-[24px] text-[#f5f5f3]" : "text-[17px] text-[#0f0f0e]"
                          }`}
                        >
                          {card.title}
                        </h2>

                        {isActive && (
                          <p className="text-[13px] text-[#8e8e88] font-mono">{card.meta}</p>
                        )}
                      </div>

                      {isActive ? (
                        <div className="mt-6 pt-4 border-t border-white/10 space-y-2.5">
                          {card.rows.map((r) => (
                            <div
                              key={r.left}
                              className="flex items-center justify-between text-[13px] gap-2"
                            >
                              <span className="text-[#8e8e88]">{r.left}</span>
                              <span
                                className={`font-mono text-[12px] ${
                                  r.highlight ? "text-[#fc4c02]" : "text-[#f5f5f3]"
                                }`}
                              >
                                {r.right}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="mt-6 pt-3 border-t border-[#e4e4e0] flex items-center justify-between text-[12px] text-[#6b6b66]">
                          <span>Inspect</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 flex items-center justify-between text-[13px] text-[#6b6b66]">
                <span className="font-mono text-[12px] tabular-nums">
                  Card {String(activeCardIndex + 1).padStart(2, "0")} / 04
                </span>
                <button
                  type="button"
                  onClick={handleDealAgain}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#f2f2f0] hover:bg-[#e9e9e6] border border-[#e4e4e0] text-[#0f0f0e] text-[12px] font-medium transition-colors cursor-pointer"
                >
                  <Shuffle className="w-3 h-3 text-[#fc4c02]" />
                  <span>Deal next module</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 1 — ASYMMETRIC COMPARATOR ("One workflow, two standards") */}
        {/* ================================================================= */}
        <section id="comparator" className="py-24 sm:py-32 px-4 sm:px-8 border-b border-[#e4e4e0]">
          <div className="max-w-[1240px] mx-auto space-y-12">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <h2
                className="font-headline font-normal text-[#0f0f0e] tracking-[-0.025em] leading-[1.08] max-w-xl"
                style={{ fontSize: "clamp(2rem, 1.4rem + 1.8vw, 3.25rem)" }}
              >
                One creator workflow, two very different foundations.
              </h2>
              <p className="text-[15px] text-[#6b6b66] max-w-sm leading-[1.6]">
                Switch between everyday tasks and scrub the divider to see how isolated
                Meta Graph rails differ from fragile automation tools.
              </p>
            </div>

            {/* Segmented Pill Controls + Slider Readout */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="inline-flex flex-wrap gap-1 p-1 rounded-full bg-[#f2f2f0] border border-[#e4e4e0]">
                {(Object.keys(COMPARATOR_DATA) as CompareKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCompareTab(key)}
                    className={`px-4 py-1.5 rounded-full text-[13px] font-medium transition-all cursor-pointer ${
                      compareTab === key
                        ? "bg-[#fafaf9] text-[#0f0f0e] shadow-sm border border-[#e4e4e0]"
                        : "text-[#6b6b66] hover:text-[#0f0f0e]"
                    }`}
                  >
                    {COMPARATOR_DATA[key].tabLabel}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 text-[12px] font-mono text-[#6b6b66]">
                <span>Divider</span>
                <input
                  aria-label="Divider between the two standards"
                  type="range"
                  min={25}
                  max={75}
                  value={splitRatio}
                  onChange={(e) => setSplitRatio(Number(e.target.value))}
                  className="w-28 accent-[#fc4c02] cursor-pointer"
                />
                <span className="tabular-nums w-9 text-right">{splitRatio}%</span>
              </div>
            </div>

            {/* Side-by-side 14px Frame */}
            <div className="rounded-[14px] border border-[#e4e4e0] bg-[#f2f2f0] overflow-hidden grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#e4e4e0]">
              {/* Left: Without ViraloKit */}
              <div
                className="p-6 sm:p-10 space-y-6 bg-[#fafaf9] transition-opacity"
                style={{ opacity: splitRatio < 35 ? 0.65 : 1 }}
              >
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#e4e4e0]">
                  <div>
                    <span className="font-mono text-[11px] uppercase tracking-wider text-[#6b6b66] block">
                      Generic Stack
                    </span>
                    <h3 className="font-headline text-[22px] text-[#0f0f0e] font-normal mt-0.5">
                      {activeComparison.withoutTitle}
                    </h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[12px] font-mono bg-[#e5484d]/12 text-[#b4232a] shrink-0 tabular-nums">
                    {activeComparison.withoutIssues}
                  </span>
                </div>

                <ul className="space-y-3.5 text-[14px] text-[#3a3a37] leading-relaxed">
                  {activeComparison.withoutBullets.map((item) => (
                    <li key={item} className="flex items-start gap-3">
                      <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#e5484d] shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Right: With ViraloKit */}
              <div
                className="p-6 sm:p-10 space-y-6 bg-[#fafaf9] transition-opacity"
                style={{ opacity: splitRatio > 65 ? 0.65 : 1 }}
              >
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#e4e4e0]">
                  <div>
                    <span className="font-mono text-[11px] uppercase tracking-wider text-[#fc4c02] block">
                      With ViraloKit
                    </span>
                    <h3 className="font-headline text-[22px] text-[#0f0f0e] font-normal mt-0.5">
                      {activeComparison.withTitle}
                    </h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[12px] font-mono bg-[#1f9d55]/12 text-[#13703b] shrink-0">
                    {activeComparison.withStatus}
                  </span>
                </div>

                <ul className="space-y-3.5 text-[14px] text-[#0f0f0e] leading-relaxed">
                  {activeComparison.withBullets.map((item) => (
                    <li key={item} className="flex items-start gap-3">
                      <Check className="w-4 h-4 text-[#1f9d55] mt-0.5 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 2 — 2x2 WORKFLOW STAGES ("It isolates before it publishes") */}
        {/* ================================================================= */}
        <section id="workflow" className="py-24 sm:py-32 px-4 sm:px-8 border-b border-[#e4e4e0]">
          <div className="max-w-[1240px] mx-auto space-y-12">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <h2
                className="font-headline font-normal text-[#0f0f0e] tracking-[-0.025em] leading-[1.08] max-w-lg"
                style={{ fontSize: "clamp(2rem, 1.4rem + 1.8vw, 3.25rem)" }}
              >
                Built for multi-tenant SaaS from token to webhook.
              </h2>
              <p className="text-[15px] text-[#6b6b66] max-w-sm leading-[1.6]">
                Every user brings their own Meta OAuth connection and Gemini key. Nothing is
                shared across workspaces.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Stage 1 */}
              <div className="space-y-3.5">
                <div className="rounded-[14px] bg-[#f2f2f0] border border-[#e4e4e0] p-6 sm:p-8 min-h-[230px] flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[12px] font-mono text-[#6b6b66]">
                    <span>01 · TENANT BINDING</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#fafaf9] border border-[#e4e4e0] text-[#0f0f0e]">
                      AES-256-GCM
                    </span>
                  </div>
                  <div className="space-y-2.5 my-4">
                    <div className="rounded-[8px] bg-[#fafaf9] border border-[#e4e4e0] px-3.5 py-2.5 flex items-center justify-between text-[13px]">
                      <span className="font-mono text-[#0f0f0e]">instagram_accounts</span>
                      <span className="font-mono text-[11px] text-[#13703b]">
                        UNIQUE(user_id) · RLS
                      </span>
                    </div>
                    <div className="rounded-[8px] bg-[#fafaf9] border border-[#e4e4e0] px-3.5 py-2.5 flex items-center justify-between text-[13px]">
                      <span className="font-mono text-[#0f0f0e]">oauth_state</span>
                      <span className="font-mono text-[11px] text-[#fc4c02]">
                        nonce:userId:provider
                      </span>
                    </div>
                  </div>
                </div>
                <div>
                  <h3 className="text-[16px] font-medium text-[#0f0f0e]">
                    Connect your own Meta OAuth
                  </h3>
                  <p className="text-[14px] text-[#6b6b66] mt-1 leading-relaxed">
                    CSRF-bound OAuth links one Instagram Professional account exclusively to
                    your Supabase user ID — never overlapping another tenant.
                  </p>
                </div>
              </div>

              {/* Stage 2 */}
              <div className="space-y-3.5">
                <div className="rounded-[14px] bg-[#f2f2f0] border border-[#e4e4e0] p-6 sm:p-8 min-h-[230px] flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[12px] font-mono text-[#6b6b66]">
                    <span>02 · STUDIO & BYOK AI</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#fafaf9] border border-[#e4e4e0] text-[#0f0f0e]">
                      Gemini 2.5 Flash
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5 my-4">
                    {["01 · Hook", "02 · Proof", "03 · CTA"].map((slide) => (
                      <div
                        key={slide}
                        className="rounded-[8px] bg-[#fafaf9] border border-[#e4e4e0] p-3 space-y-2 min-w-0"
                      >
                        <div className="h-10 rounded bg-[#e9e9e6]" />
                        <span className="font-mono text-[11px] text-[#3a3a37] block">
                          {slide}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="text-[16px] font-medium text-[#0f0f0e]">
                    Compose carousels with your Gemini key
                  </h3>
                  <p className="text-[14px] text-[#6b6b66] mt-1 leading-relaxed">
                    Store media in your own Cloudinary user prefix (
                    <code className="font-mono text-[12px] text-[#0f0f0e] bg-[#f2f2f0] px-1.5 py-0.5 rounded">
                      ig_handle
                    </code>
                    ), polish captions with vision AI, and schedule cleanly.
                  </p>
                </div>
              </div>

              {/* Stage 3 */}
              <div className="space-y-3.5">
                <div className="rounded-[14px] bg-[#f2f2f0] border border-[#e4e4e0] p-6 sm:p-8 min-h-[230px] flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[12px] font-mono text-[#6b6b66]">
                    <span>03 · CHANNEL ROUTING</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#fafaf9] border border-[#e4e4e0] text-[#0f0f0e]">
                      IG + Threads + FB
                    </span>
                  </div>
                  <div className="space-y-2 my-4">
                    <div className="flex items-center gap-2 text-[13px] bg-[#fafaf9] border border-[#e4e4e0] rounded-[8px] px-3.5 py-2.5">
                      <span className="font-mono text-[#fc4c02]">IF</span>
                      <span className="text-[#0f0f0e]">comment matches keyword</span>
                      <span className="ml-auto font-mono text-[11px] text-[#6b6b66]">LINK</span>
                    </div>
                    <div className="flex items-center gap-2 text-[13px] bg-[#fafaf9] border border-[#e4e4e0] rounded-[8px] px-3.5 py-2.5">
                      <span className="font-mono text-[#13703b]">THEN</span>
                      <span className="text-[#0f0f0e]">verify follower &amp; send DM</span>
                      <span className="ml-auto font-mono text-[11px] text-[#13703b]">200 OK</span>
                    </div>
                  </div>
                </div>
                <div>
                  <h3 className="text-[16px] font-medium text-[#0f0f0e]">
                    Cross-post &amp; automate keyword DMs
                  </h3>
                  <p className="text-[14px] text-[#6b6b66] mt-1 leading-relaxed">
                    Verify your own Threads and Facebook Page tokens inside Channels, and run
                    follow-gated DM funnels per post.
                  </p>
                </div>
              </div>

              {/* Stage 4 (Dark Charcoal Ink Card matching Hallmark card 4) */}
              <div className="space-y-3.5">
                <div className="rounded-[14px] bg-[#121211] border border-[#282825] p-6 sm:p-8 min-h-[230px] flex flex-col justify-between text-[#f5f5f3]">
                  <div className="flex items-center justify-between text-[12px] font-mono text-[#8e8e88]">
                    <span>04 · VERIFICATION LOG</span>
                    <span className="text-[#34d399]">0 tenant leaks</span>
                  </div>
                  <div className="font-mono text-[12px] sm:text-[13px] space-y-2 my-4 leading-relaxed">
                    <div>
                      <span className="text-[#fc4c02]">$</span> POST /api/meta/webhook
                    </div>
                    <div className="text-[#c9c9c4]">
                      hmac-sha256: <span className="text-[#34d399]">verified</span> · entry
                      matched to tenant row
                    </div>
                    <div className="text-[#c9c9c4]">
                      rls-policy: <span className="text-[#34d399]">enforced</span> · cron
                      isolated by user_id
                    </div>
                    <div className="text-[#8e8e88]">Graph API v27.0 · ready worldwide</div>
                  </div>
                </div>
                <div>
                  <h3 className="text-[16px] font-medium text-[#0f0f0e]">
                    Enforced at DB, API, and webhook edge
                  </h3>
                  <p className="text-[14px] text-[#6b6b66] mt-1 leading-relaxed">
                    Every incoming Meta event verifies SHA-256 signatures and resolves strictly
                    to the matching owner&apos;s encrypted credentials.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 3 — STUDIO SURFACE SWITCHER + FRAMED PREVIEW */}
        {/* ================================================================= */}
        <section id="studio" className="py-24 sm:py-32 px-4 sm:px-8 border-b border-[#e4e4e0]">
          <div className="max-w-[1240px] mx-auto space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <h2
                className="font-headline font-normal text-[#0f0f0e] tracking-[-0.025em] leading-[1.08] max-w-lg"
                style={{ fontSize: "clamp(2rem, 1.4rem + 1.8vw, 3.25rem)" }}
              >
                Everything inside one quiet studio.
              </h2>
              <div className="inline-flex flex-wrap gap-1 p-1 rounded-full bg-[#f2f2f0] border border-[#e4e4e0]">
                {(Object.keys(STUDIO_SURFACES) as StudioTabKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStudioTab(key)}
                    className={`px-4 py-1.5 rounded-full text-[13px] font-medium transition-all cursor-pointer ${
                      studioTab === key
                        ? "bg-[#0f0f0e] text-[#fafaf9]"
                        : "text-[#6b6b66] hover:text-[#0f0f0e]"
                    }`}
                  >
                    {STUDIO_SURFACES[key].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left editorial specification column */}
              <div className="lg:col-span-5 space-y-6">
                <h3 className="font-headline font-normal text-[26px] leading-snug text-[#0f0f0e]">
                  {activeSurface.headline}
                </h3>
                <p className="text-[15px] text-[#6b6b66] leading-relaxed">
                  {activeSurface.summary}
                </p>

                <div className="border-t border-[#e4e4e0] divide-y divide-[#e4e4e0]">
                  {activeSurface.specs.map((spec) => (
                    <div key={spec.k} className="py-3.5 flex items-baseline justify-between gap-4">
                      <span className="font-mono text-[12px] text-[#6b6b66] uppercase">
                        {spec.k}
                      </span>
                      <span className="text-[13px] text-[#0f0f0e] text-right font-medium">
                        {spec.v}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-2">
                  <Link
                    href="/dashboard"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0f0f0e] text-[#fafaf9] text-[13px] font-medium hover:bg-[#272724] transition-colors"
                  >
                    <span>Launch Studio</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#fc4c02]" />
                  </Link>
                </div>
              </div>

              {/* Right crisp framed UI screenshot */}
              <div className="lg:col-span-7">
                <div className="rounded-[14px] border border-[#282825] bg-[#121211] overflow-hidden shadow-[0_28px_60px_-20px_rgba(15,15,14,0.25)]">
                  <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between text-[12px] font-mono text-[#8e8e88]">
                    <div className="flex items-center gap-2">
                      <Lock className="w-3 h-3 text-[#fc4c02]" />
                      <span className="text-[#c9c9c4]">viralokit.vercel.app/dashboard</span>
                    </div>
                    <span className="text-[#34d399]">Meta v27.0</span>
                  </div>
                  <div className="relative aspect-[16/10] w-full bg-[#121211]">
                    <Image
                      src="/landing/hero-mockup.png"
                      alt="ViraloKit Studio workspace overview"
                      fill
                      sizes="(max-width: 1024px) 100vw, 720px"
                      priority
                      className="object-cover object-top"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 4 — QUESTIONS (2-Column Editorial Hairline Accordion) */}
        {/* ================================================================= */}
        <section id="questions" className="py-24 sm:py-32 px-4 sm:px-8">
          <div className="max-w-[1240px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16">
            <div className="lg:col-span-4 space-y-3">
              <h2
                className="font-headline font-normal text-[#0f0f0e] tracking-[-0.025em]"
                style={{ fontSize: "clamp(2rem, 1.4rem + 1.8vw, 3.25rem)" }}
              >
                Questions
              </h2>
              <p className="text-[14px] text-[#6b6b66] leading-relaxed max-w-xs">
                Straight answers about account isolation, Meta permissions, and BYOK setup.
              </p>
            </div>

            <div className="lg:col-span-8 border-t border-[#e4e4e0] divide-y divide-[#e4e4e0]">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q} className="py-5">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full flex items-center justify-between gap-4 text-left cursor-pointer group"
                    >
                      <span className="text-[16px] font-medium text-[#0f0f0e] group-hover:text-[#fc4c02] transition-colors">
                        {item.q}
                      </span>
                      <span className="w-7 h-7 rounded-full border border-[#d4d4cf] flex items-center justify-center shrink-0 text-[#3a3a37]">
                        {isOpen ? <Minus className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                      </span>
                    </button>
                    {isOpen && (
                      <p className="mt-3 text-[14px] text-[#6b6b66] leading-[1.6] pr-10">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 5 — HIGH-CONTRAST DARK CHARCOAL CLOSING + CHANNEL MATRIX */}
        {/* ================================================================= */}
        <section className="bg-[#121211] text-[#f5f5f3] py-24 sm:py-28 px-4 sm:px-8 border-t border-[#282825]">
          <div className="max-w-[1240px] mx-auto space-y-16">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-12 border-b border-white/12">
              <div className="space-y-4 max-w-2xl">
                <span className="font-mono text-[12px] text-[#fc4c02] uppercase tracking-wider block">
                  / ARCHITECTURE OVERVIEW
                </span>
                <h2
                  className="font-headline font-normal tracking-[-0.03em] leading-[1.05]"
                  style={{ fontSize: "clamp(2.25rem, 1.5rem + 2.4vw, 3.75rem)" }}
                >
                  Your audience.{" "}
                  <span className="italic text-[#c9c9c4]">Your tokens.</span>
                </h2>
              </div>

              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#fafaf9] text-[#0f0f0e] text-[14px] font-medium hover:bg-white transition-colors shrink-0 self-start lg:self-auto"
              >
                <span>Start Free Workspace</span>
                <ArrowRight className="w-4 h-4 text-[#fc4c02]" />
              </Link>
            </div>

            {/* Channel Switcher + Hairline Spec Rows */}
            <div className="space-y-6">
              <div className="inline-flex flex-wrap gap-1.5 p-1 rounded-full bg-[#1c1c1a] border border-white/10">
                {(Object.keys(FOOTER_CHANNELS) as FooterChannelKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFooterChannel(key)}
                    className={`px-4 py-1.5 rounded-full text-[13px] font-medium transition-all cursor-pointer ${
                      footerChannel === key
                        ? "bg-[#f5f5f3] text-[#0f0f0e]"
                        : "text-[#8e8e88] hover:text-[#f5f5f3]"
                    }`}
                  >
                    {FOOTER_CHANNELS[key].label}
                  </button>
                ))}
              </div>

              <div className="border-t border-white/12 divide-y divide-white/12">
                {activeFooterSpec.rows.map((row) => (
                  <div
                    key={row.key}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <span className="font-mono text-[12px] uppercase tracking-wider text-[#8e8e88]">
                      {row.key}
                    </span>
                    <span className="font-mono text-[13px] text-[#f5f5f3]">{row.value}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer Bar */}
            <footer className="pt-10 border-t border-white/12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-[13px] text-[#8e8e88]">
              <div className="flex items-center gap-3">
                <span className="font-brand text-[18px] text-[#f5f5f3]">
                  <span className="font-mono text-[#fc4c02]">/</span> viralokit
                </span>
                <span className="inline-flex items-center gap-1.5 text-[12px] font-mono">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#34d399]" />
                  Meta Graph API v27.0
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-6">
                <Link href="/docs" className="hover:text-[#f5f5f3] transition-colors">
                  Meta Docs
                </Link>
                <Link href="/privacy" className="hover:text-[#f5f5f3] transition-colors">
                  Privacy
                </Link>
                <Link href="/terms" className="hover:text-[#f5f5f3] transition-colors">
                  Terms
                </Link>
                <Link href="/data-deletion" className="hover:text-[#f5f5f3] transition-colors">
                  Data Deletion
                </Link>
              </div>
            </footer>
          </div>
        </section>
      </main>
    </div>
  );
}
