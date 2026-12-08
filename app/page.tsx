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
  ExternalLink,
  MessageCircle,
  Lock,
} from "lucide-react";

type DeckCardId = "autodm" | "composer" | "basics" | "mcp";
type CompareKey = "dm" | "follow" | "channels";
type StudioTabKey = "autodm" | "composer" | "channels" | "mcp";
type FooterAgentKey = "claude" | "cursor" | "dify" | "fields";

const DECK_CARDS: Array<{
  id: DeckCardId;
  index: string;
  label: string;
  title: string;
  metricValue: string;
  rows: Array<{ left: string; right: string; highlight?: boolean }>;
}> = [
  {
    id: "autodm",
    index: "01",
    label: "COMMENT AUTO-DM",
    title: "Send links the second someone comments",
    metricValue: "2.4x Clicks",
    rows: [
      { left: "Fan comments", right: '"LINK"', highlight: true },
      { left: "Public reply", right: "3 natural variations" },
      { left: "Instant DM", right: "Message + Link Button" },
    ],
  },
  {
    id: "composer",
    index: "02",
    label: "FOLLOW GATE",
    title: "Ask for a follow before unlocking links",
    metricValue: "Auto Growth",
    rows: [
      { left: "Follow check", right: "Verified before unlock", highlight: true },
      { left: "Non-followers", right: "Friendly follow prompt" },
      { left: "Followers", right: "Unlocked product or PDF" },
    ],
  },
  {
    id: "basics",
    index: "03",
    label: "THREADS & PAGE",
    title: "Post Carousels, Reels, Threads & Facebook",
    metricValue: "3 Channels",
    rows: [
      { left: "Instagram", right: "Reels, Stories & 10-Slide Albums", highlight: true },
      { left: "Threads + Page", right: "Publish & reply in one studio" },
      { left: "DM Starters", right: "Ice Breakers & Persistent Menu" },
    ],
  },
  {
    id: "mcp",
    index: "04",
    label: "MCP CONNECT",
    title: "Connect Claude, Cursor & Dify to your account",
    metricValue: "24 MCP Tools",
    rows: [
      { left: "Endpoint", right: "viralokit.vercel.app/api/mcp", highlight: true },
      { left: "Analytics", right: "Windsor-style IG metrics & reach" },
      { left: "Automation", right: "Create funnels & reply via AI agent" },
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
    tabLabel: "Replying by hand",
    withoutTitle: "Manual DMs & bio links",
    withoutIssues: "Lost clicks",
    withoutBullets: [
      "Sending fans to \"Link in Bio\" drops conversions every extra tap.",
      "Copying and pasting the same product URL to 100+ comments burns hours.",
      "Comments made while you sleep go unanswered until momentum fades.",
      "Reply fatigue makes your comment section go quiet.",
    ],
    withTitle: "ViraloKit Auto-DM",
    withStatus: "24/7 Autopilot",
    withBullets: [
      "Sends your clickable product, Topmate, or Wishlink button inside Instagram DMs immediately.",
      "Rotates 3 public comment replies randomly so your feed never looks robotic.",
      "Includes Rewind so missed comments on older posts still get their DM.",
      "Runs on official Meta approvals — zero password sharing.",
    ],
  },
  follow: {
    tabLabel: "Follow-Before-DM",
    withoutTitle: "Freebies with no growth loop",
    withoutIssues: "0 new followers",
    withoutBullets: [
      "Viewers grab your free resource and scroll away without following.",
      "Manual checking who followed before replying is impossible at scale.",
      "Broken bots spam people who already follow your page.",
    ],
    withTitle: "Smart Follow Gate",
    withStatus: "Follow verified",
    withBullets: [
      "Existing followers receive your link button on the first message automatically.",
      "Non-followers get a polite follow nudge with a Visit Profile quick button.",
      "Unlocks your PDF, voice note, or link as soon as they follow.",
    ],
  },
  channels: {
    tabLabel: "Multi-Channel + MCP",
    withoutTitle: "Disconnected dashboards",
    withoutIssues: "Context switching",
    withTitle: "One Creator Hub + Agent MCP",
    withStatus: "AI-Ready",
    withoutBullets: [
      "Juggling separate apps for Instagram scheduling, Threads posts, Facebook Pages, and analytics.",
      "Coding agents like Claude Code or Cursor cannot see your post reach or schedule drafts.",
      "Shared AI tools throttle your captions when other users hit limits.",
    ],
    withBullets: [
      "Connect your own Instagram, Threads, Facebook Page, and personal Gemini key.",
      "Generate a private MCP Bearer key and plug ViraloKit straight into Claude, Cursor, or Dify.",
      "Query reach, saves, and publish carousels straight from your coding agent.",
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
  autodm: {
    label: "Visual Flow Builder",
    headline: "Pick a post, type your keyword, preview the exact iPhone DM live.",
    summary:
      "No flowcharts or coding. Build a keyword comment trigger, rotating public replies, Follow Gate, and URL button card in 60 seconds.",
    specs: [
      { k: "Post Scope", v: "Specific Reel/Post, Next Post, or All Posts" },
      { k: "Rich DMs", v: "Link CTA buttons, Voice notes (.m4a), PDFs & Ice Breakers" },
      { k: "Safety", v: "3 rotating comment replies + excluded spam words" },
    ],
  },
  composer: {
    label: "Carousels & Reels",
    headline: "Schedule carousels, reels & stories with AI-polished hooks.",
    summary:
      "Drag up to 10 carousel slides, preview feed aspect ratios, score your opening hook with Gemini, and publish automatically.",
    specs: [
      { k: "Formats", v: "Single Image, 2–10 Slide Carousels, Reels & Stories" },
      { k: "AI Copy", v: "Bring your own free Google Gemini key — zero shared throttling" },
      { k: "Scheduling", v: "Queue dates cleanly and inspect published permalinks" },
    ],
  },
  channels: {
    label: "Threads & Facebook",
    headline: "Bring your own Threads & Facebook Page into the same workflow.",
    summary:
      "Link your Threads profile (with built-in 60-day token exchanger) and Facebook Page in one click, completely isolated per creator.",
    specs: [
      { k: "Threads", v: "Compose threads, attach photos & reply directly" },
      { k: "Facebook Page", v: "Publish text, links & photo updates to your Page" },
      { k: "Direct Inbox", v: "Send DMs, double-tap heart reactions & starter menus" },
    ],
  },
  mcp: {
    label: "Agent MCP Connect",
    headline: "Control your creator studio from Claude Code, Cursor, Antigravity or Dify.",
    summary:
      "Generate your private MCP key in seconds to inspect Windsor-style Instagram metrics, create Auto-DM rules, or publish directly from any AI agent.",
    specs: [
      { k: "Tools Included", v: "24 MCP tools across Publishing, DMs, Insights & Funnels" },
      { k: "Data Fields", v: "Normalized reach, views, saves, shares, follower breakdown" },
      { k: "Compatibility", v: "Streamable HTTP MCP for Claude, Cursor, Codex, Dify & ChatGPT" },
    ],
  },
};

const FAQ_ITEMS = [
  {
    q: "How fast does Auto-DM reply when someone comments?",
    a: "Right away. Pick any post or reel (or set a global keyword like LINK), write your DM card with a clickable link button, and followers receive it seconds after commenting.",
  },
  {
    q: "Can every creator sign up with their own Instagram, Threads, and Facebook Page?",
    a: "Yes. Every creator has a separate account. Sign in with Google or email, connect your own Instagram via official Meta login, and optionally link your own Threads and Facebook Page inside Channels.",
  },
  {
    q: "Can I connect ViraloKit to coding agents like Claude Code, Cursor, or Antigravity?",
    a: "Yes. Open MCP Connect inside ViraloKit to generate your private API key and copy the ready-to-use JSON config for Claude Code, Cursor, Antigravity, Codex, or Dify.",
  },
  {
    q: "What are DM Ice Breakers and Persistent Menu?",
    a: "Ice Breakers are suggested tap-to-send questions fans see before messaging you. The Persistent Menu puts your top links (website, store, booking page) inside every Instagram DM drawer.",
  },
  {
    q: "How much does ViraloKit cost?",
    a: "Creating a workspace, connecting your Meta channels, building Auto-DM flows, and bringing your own free Google Gemini key is free to start.",
  },
];

const FOOTER_AGENT_CONFIGS: Record<
  FooterAgentKey,
  {
    label: string;
    rows: Array<{ key: string; value: string }>;
  }
> = {
  claude: {
    label: "Claude Code",
    rows: [
      { key: "Transport", value: "Streamable HTTP MCP (https://viralokit.vercel.app/api/mcp)" },
      { key: "Auth Header", value: "Authorization: Bearer vk_mcp_..." },
      { key: "Top Prompts", value: '"Show my top reels by saves & set up LINK Auto-DM"' },
      { key: "Setup Page", value: "Dashboard → Agent MCP → Generate MCP Key" },
    ],
  },
  cursor: {
    label: "Cursor / Antigravity",
    rows: [
      { key: "Config File", value: ".cursor/mcp.json or MCP Settings" },
      { key: "Tools Exposed", value: "24 Instagram, Threads, Facebook & Funnel tools" },
      { key: "Analytics", value: "Windsor-style metrics: reach, views, saves, engagement" },
      { key: "Setup Page", value: "1-Click Copy JSON in Agent MCP" },
    ],
  },
  dify: {
    label: "Dify / Workflows",
    rows: [
      { key: "Endpoint", value: "POST https://viralokit.vercel.app/api/mcp" },
      { key: "Automations", value: "create_growth_funnel, run_growth_funnel, send_instagram_dm" },
      { key: "Cross-Post", value: "publish_threads_post, publish_facebook_post" },
      { key: "Tenant Safety", value: "1 Bearer key = strictly 1 creator's accounts" },
    ],
  },
  fields: {
    label: "IG Data Fields",
    rows: [
      { key: "Account Insights", value: "reach, views, views_followers, views_non_followers, total_interactions" },
      { key: "Media Insights", value: "media_reach, media_views, media_saved, media_shares, media_like_count" },
      { key: "Dimensions", value: "media_id, media_type, media_caption, media_permalink, timestamp" },
      { key: "Discovery", value: "discover_business_profile, search_instagram_hashtag" },
    ],
  },
};

export default function LandingPage() {
  const [activeCardIndex, setActiveCardIndex] = useState(0);
  const [compareTab, setCompareTab] = useState<CompareKey>("dm");
  const [studioTab, setStudioTab] = useState<StudioTabKey>("autodm");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [footerTab, setFooterTab] = useState<FooterAgentKey>("claude");

  const activeCard = DECK_CARDS[activeCardIndex];
  const activeComparison = COMPARATOR_DATA[compareTab];
  const activeSurface = STUDIO_SURFACES[studioTab];
  const activeFooter = FOOTER_AGENT_CONFIGS[footerTab];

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
          "Instagram Auto-DM, Follow-to-Unlock Funnels, Carousel Studio, Threads & Facebook Cross-Posting, and MCP Agent Integration.",
      },
      {
        "@type": "SoftwareApplication",
        "@id": "https://viralokit.vercel.app/#software",
        name: "ViraloKit — Instagram Auto-DM & Creator Studio",
        operatingSystem: "Web",
        applicationCategory: "BusinessApplication",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      },
    ],
  };

  return (
    <div className="min-h-screen bg-[#fafaf9] text-[#0f0f0e] font-sans flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* FIXED NAVBAR */}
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
              Auto-DM
            </a>
            <a href="#workflow" className="hover:text-[#0f0f0e] transition-colors">
              How it works
            </a>
            <a href="#studio" className="hover:text-[#0f0f0e] transition-colors">
              Studio
            </a>
            <a href="#mcp" className="hover:text-[#0f0f0e] transition-colors">
              Agent MCP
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
        {/* HERO: CREATOR OUTCOME HEADLINE + LIVE AUTO-DM IPHONE PREVIEW */}
        {/* ================================================================= */}
        <section className="editorial-grid-bg border-b border-[#e4e4e0] pt-14 sm:pt-20 pb-20 sm:pb-24 px-4 sm:px-8">
          <div className="max-w-[1240px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Copy Column */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#f2f2f0] border border-[#e4e4e0] text-[11px] font-mono text-[#3a3a37] uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-[#fc4c02]" />
                <span>Instagram Auto-DM &amp; Creator Studio</span>
              </div>

              <h1
                className="font-headline font-normal text-[#0f0f0e] tracking-[-0.035em] leading-[1.03]"
                style={{ fontSize: "clamp(2.55rem, 1.45rem + 3.6vw, 4.75rem)" }}
              >
                Turn every comment into{" "}
                <span className="italic text-[#3a3a37]">DMs, clicks, and followers.</span>
              </h1>

              <p className="text-[16px] sm:text-[17px] text-[#6b6b66] max-w-xl leading-[1.55]">
                Pick a Reel, set a keyword like <strong className="text-[#0f0f0e] font-medium">LINK</strong>, require a follow if you want, and auto-send your product button, PDF, or voice note in seconds.
              </p>

              <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
                <Link
                  href="/login"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#0f0f0e] text-[#fafaf9] text-[14px] font-medium hover:bg-[#272724] active:scale-[0.97] transition-all"
                >
                  <span>Start Free in 60 Seconds</span>
                  <ArrowRight className="w-4 h-4 text-[#fc4c02]" />
                </Link>
                <a
                  href="#studio"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#fafaf9] border border-[#d4d4cf] text-[#0f0f0e] text-[14px] font-medium hover:bg-[#f2f2f0] transition-colors"
                >
                  <span>Explore Builder</span>
                </a>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-5 text-[12px] text-[#6b6b66]">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#1f9d55]" /> Official Meta Login
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#1f9d55]" /> Instagram · Threads · Facebook
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#1f9d55]" /> MCP Ready for AI Agents
                </span>
              </div>
            </div>

            {/* Right Interactive Live Phone DM Mockup */}
            <div className="lg:col-span-5">
              <div className="max-w-[360px] mx-auto rounded-[28px] border-[5px] border-[#0f0f0e] bg-[#121211] text-[#f5f5f3] overflow-hidden shadow-[0_32px_64px_-24px_rgba(15,15,14,0.35)]">
                <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between text-xs bg-[#181816]">
                  <span className="font-medium flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#34d399]" />
                    @sarah.creates
                  </span>
                  <span className="text-[10px] font-mono text-[#8e8e88]">Auto-DM Live</span>
                </div>

                <div className="p-4 space-y-3.5 text-xs">
                  {/* Comment bubble */}
                  <div className="p-3 rounded-xl bg-[#1c1c1a] border border-white/10 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-mono text-[#8e8e88]">
                      <span>Commented on your Reel</span>
                      <span className="text-[#fc4c02]">Now</span>
                    </div>
                    <p className="text-[#f5f5f3]">
                      Love this setup! Send the{" "}
                      <span className="px-1.5 py-0.5 rounded bg-[#fc4c02]/20 text-[#fc4c02] font-mono">
                        LINK
                      </span>{" "}
                      please
                    </p>
                  </div>

                  {/* Public reply */}
                  <div className="ml-4 pl-3 border-l border-[#2e2e2a] text-[11px] text-[#c9c9c4]">
                    <span className="text-[#8e8e88] block text-[10px]">Public Reply · Auto</span>
                    &quot;Sent you the direct link in DM! Check your inbox!&quot;
                  </div>

                  {/* Blue IG DM bubble with CTA button */}
                  <div className="rounded-2xl rounded-bl-sm bg-[#2563eb] p-3.5 text-white space-y-2.5 shadow-lg">
                    <p className="leading-relaxed">
                      Hey @sarah.creates! Here is the exact gear &amp; preset bundle from this reel:
                    </p>
                    <div className="py-2 px-3 rounded-xl bg-white text-[#0f0f0e] font-semibold text-center text-[11px] flex items-center justify-center gap-1.5">
                      <span>Open Product Link</span>
                      <ExternalLink className="w-3 h-3" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Compact Interactive Feature Deck */}
          <div className="max-w-[1240px] mx-auto mt-14">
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
                    <div className="space-y-2.5 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-mono text-[11px] tracking-wider truncate ${
                            isActive ? "text-[#fc4c02]" : "text-[#6b6b66]"
                          }`}
                        >
                          {isActive ? `${card.index} · ${card.label}` : card.index}
                        </span>
                        {isActive && (
                          <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[#1c1c1a] text-[#c9c9c4] border border-white/10 whitespace-nowrap shrink-0">
                            {card.metricValue}
                          </span>
                        )}
                      </div>
                      <h2
                        className={`font-headline font-normal leading-snug ${
                          isActive ? "text-[22px] text-[#f5f5f3]" : "text-[16px] text-[#0f0f0e]"
                        }`}
                      >
                        {card.title}
                      </h2>
                    </div>

                    {isActive ? (
                      <div className="mt-5 pt-3.5 border-t border-white/10 space-y-2">
                        {card.rows.map((r) => (
                          <div key={r.left} className="flex items-center justify-between text-[13px] gap-2">
                            <span className="text-[#8e8e88]">{r.left}</span>
                            <span className={r.highlight ? "text-[#fc4c02] font-medium" : "text-[#f5f5f3]"}>
                              {r.right}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-5 pt-3 border-t border-[#e4e4e0] flex items-center justify-between text-[12px] text-[#6b6b66]">
                        <span>Preview</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex items-center justify-between text-[12px] text-[#6b6b66]">
              <span className="font-mono tabular-nums">
                {String(activeCardIndex + 1).padStart(2, "0")} / 04 · {activeCard.label}
              </span>
              <button
                type="button"
                onClick={() => setActiveCardIndex((prev) => (prev + 1) % DECK_CARDS.length)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#f2f2f0] hover:bg-[#e9e9e6] border border-[#e4e4e0] text-[#0f0f0e] font-medium transition-colors cursor-pointer"
              >
                <Shuffle className="w-3 h-3 text-[#fc4c02]" />
                <span>Next capability</span>
              </button>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 1: TOPMATE/CREATORFLOW 3 SIMPLE STEPS */}
        {/* ================================================================= */}
        <section id="workflow" className="py-20 sm:py-28 px-4 sm:px-8 border-b border-[#e4e4e0]">
          <div className="max-w-[1240px] mx-auto space-y-12">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <h2
                className="font-headline font-normal text-[#0f0f0e] tracking-[-0.025em] leading-[1.08] max-w-xl"
                style={{ fontSize: "clamp(2rem, 1.4rem + 1.8vw, 3.25rem)" }}
              >
                Three steps. Zero flowcharts.
              </h2>
              <p className="text-[15px] text-[#6b6b66] max-w-sm leading-[1.6]">
                If you can write an Instagram caption, you can launch an Auto-DM funnel or schedule your week in under a minute.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  step: "1",
                  title: "Connect Instagram",
                  body: "1-tap official Meta login connects your own Instagram account safely — add Threads or Facebook Page anytime.",
                  preview: "@yourhandle · Connected",
                },
                {
                  step: "2",
                  title: "Pick a post & keyword",
                  body: "Choose any published Reel or future post, pick words like LINK or GUIDE, and optionally enable the Follow Gate.",
                  preview: "Comment \"LINK\" → Check Follow",
                },
                {
                  step: "3",
                  title: "Write your DM button",
                  body: "Type your message and attach a clickable product link, Topmate booking link, PDF guide, or voice note.",
                  preview: "Sent in DM · 3 variations active",
                },
              ].map((s) => (
                <div
                  key={s.step}
                  className="rounded-[14px] bg-[#f2f2f0] border border-[#e4e4e0] p-6 sm:p-7 flex flex-col justify-between space-y-6"
                >
                  <div className="space-y-4">
                    <span className="w-8 h-8 rounded-[8px] bg-[#fafaf9] border border-[#d4d4cf] font-mono text-sm font-medium text-[#0f0f0e] flex items-center justify-center">
                      {s.step}
                    </span>
                    <div>
                      <h3 className="font-headline text-[22px] text-[#0f0f0e] font-normal">
                        {s.title}
                      </h3>
                      <p className="text-[14px] text-[#6b6b66] mt-2 leading-relaxed">{s.body}</p>
                    </div>
                  </div>
                  <div className="px-3.5 py-2.5 rounded-[8px] bg-[#fafaf9] border border-[#e4e4e0] font-mono text-[12px] text-[#3a3a37] flex items-center justify-between">
                    <span>{s.preview}</span>
                    <MessageCircle className="w-3.5 h-3.5 text-[#fc4c02]" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 2: COMPARATOR ("Replying by hand vs. ViraloKit") */}
        {/* ================================================================= */}
        <section id="comparator" className="py-20 sm:py-28 px-4 sm:px-8 border-b border-[#e4e4e0]">
          <div className="max-w-[1240px] mx-auto space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <h2
                className="font-headline font-normal text-[#0f0f0e] tracking-[-0.025em] leading-[1.08] max-w-xl"
                style={{ fontSize: "clamp(2rem, 1.4rem + 1.8vw, 3.25rem)" }}
              >
                Stop losing clicks in comments.
              </h2>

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
            </div>

            <div className="rounded-[14px] border border-[#e4e4e0] overflow-hidden grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#e4e4e0]">
              <div className="p-6 sm:p-10 space-y-6 bg-[#fafaf9]">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#e4e4e0]">
                  <div>
                    <span className="font-mono text-[11px] uppercase tracking-wider text-[#6b6b66] block">
                      Without Automation
                    </span>
                    <h3 className="font-headline text-[22px] text-[#0f0f0e] font-normal mt-0.5">
                      {activeComparison.withoutTitle}
                    </h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[12px] font-mono bg-[#e5484d]/12 text-[#b4232a] shrink-0">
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

              <div className="p-6 sm:p-10 space-y-6 bg-[#fafaf9]">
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
        {/* SECTION 3: INSIDE THE STUDIO */}
        {/* ================================================================= */}
        <section id="studio" className="py-20 sm:py-28 px-4 sm:px-8 border-b border-[#e4e4e0]">
          <div className="max-w-[1240px] mx-auto space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <h2
                className="font-headline font-normal text-[#0f0f0e] tracking-[-0.025em] leading-[1.08] max-w-lg"
                style={{ fontSize: "clamp(2rem, 1.4rem + 1.8vw, 3.25rem)" }}
              >
                One studio for DMs, content &amp; AI agents.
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
                      <span className="font-mono text-[12px] text-[#6b6b66] uppercase shrink-0">
                        {spec.k}
                      </span>
                      <span className="text-[13px] text-[#0f0f0e] text-right font-medium">
                        {spec.v}
                      </span>
                    </div>
                  ))}
                </div>

                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0f0f0e] text-[#fafaf9] text-[13px] font-medium hover:bg-[#272724] transition-colors"
                >
                  <span>Open Studio</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#fc4c02]" />
                </Link>
              </div>

              <div className="lg:col-span-7">
                <div className="rounded-[14px] border border-[#282825] bg-[#121211] overflow-hidden shadow-[0_28px_60px_-20px_rgba(15,15,14,0.25)]">
                  <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between text-[12px] font-mono text-[#8e8e88]">
                    <div className="flex items-center gap-2">
                      <Lock className="w-3 h-3 text-[#fc4c02]" />
                      <span className="text-[#c9c9c4]">viralokit.vercel.app/automations</span>
                    </div>
                    <span className="text-[#34d399]">Live Studio</span>
                  </div>
                  <div className="relative aspect-[16/10] w-full bg-[#121211]">
                    <Image
                      src="/landing/hero-mockup.png"
                      alt="ViraloKit Creator Studio Workspace"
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
        {/* SECTION 4: QUESTIONS */}
        {/* ================================================================= */}
        <section id="questions" className="py-20 sm:py-28 px-4 sm:px-8">
          <div className="max-w-[1240px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16">
            <div className="lg:col-span-4 space-y-3">
              <h2
                className="font-headline font-normal text-[#0f0f0e] tracking-[-0.025em]"
                style={{ fontSize: "clamp(2rem, 1.4rem + 1.8vw, 3.25rem)" }}
              >
                Questions
              </h2>
              <p className="text-[14px] text-[#6b6b66] leading-relaxed max-w-xs">
                Everything about setting up Auto-DM, connecting your channels, or linking AI coding agents.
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
        {/* SECTION 5: DARK CHARCOAL MCP & AGENT CONNECT SHOWCASE */}
        {/* ================================================================= */}
        <section id="mcp" className="bg-[#121211] text-[#f5f5f3] py-20 sm:py-28 px-4 sm:px-8 border-t border-[#282825]">
          <div className="max-w-[1240px] mx-auto space-y-14">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-10 border-b border-white/12">
              <div className="space-y-3 max-w-2xl">
                <span className="font-mono text-[12px] text-[#fc4c02] uppercase tracking-wider block">
                  / CONNECT CODING AGENTS VIA MCP
                </span>
                <h2
                  className="font-headline font-normal tracking-[-0.03em] leading-[1.05]"
                  style={{ fontSize: "clamp(2.15rem, 1.45rem + 2.2vw, 3.5rem)" }}
                >
                  Plug ViraloKit straight into{" "}
                  <span className="italic text-[#c9c9c4]">Claude, Cursor, or Dify.</span>
                </h2>
              </div>

              <Link
                href="/agent-connect"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#fafaf9] text-[#0f0f0e] text-[14px] font-medium hover:bg-white transition-colors shrink-0 self-start lg:self-auto"
              >
                <span>Generate MCP Key</span>
                <ArrowRight className="w-4 h-4 text-[#fc4c02]" />
              </Link>
            </div>

            <div className="space-y-6">
              <div className="inline-flex flex-wrap gap-1.5 p-1 rounded-full bg-[#1c1c1a] border border-white/10">
                {(Object.keys(FOOTER_AGENT_CONFIGS) as FooterAgentKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFooterTab(key)}
                    className={`px-4 py-1.5 rounded-full text-[13px] font-medium transition-all cursor-pointer ${
                      footerTab === key
                        ? "bg-[#f5f5f3] text-[#0f0f0e]"
                        : "text-[#8e8e88] hover:text-[#f5f5f3]"
                    }`}
                  >
                    {FOOTER_AGENT_CONFIGS[key].label}
                  </button>
                ))}
              </div>

              <div className="border-t border-white/12 divide-y divide-white/12">
                {activeFooter.rows.map((row) => (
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

            <footer className="pt-8 border-t border-white/12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-[13px] text-[#8e8e88]">
              <div className="flex items-center gap-3">
                <span className="font-brand text-[18px] text-[#f5f5f3]">
                  <span className="font-mono text-[#fc4c02]">/</span> viralokit
                </span>
                <span>Creator Auto-DM &amp; Publishing</span>
              </div>

              <div className="flex flex-wrap items-center gap-6">
                <Link href="/agent-connect" className="hover:text-[#f5f5f3] transition-colors">
                  MCP Connect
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
