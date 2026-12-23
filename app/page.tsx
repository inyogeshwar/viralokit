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
  ExternalLink,
  MessageCircle,
  Lock,
  Sun,
  Moon,
  ShieldCheck,
  Sparkles,
  FileText,
  Music2,
  MapPin,
  Trophy,
  Terminal,
  Zap,
} from "lucide-react";
import { useTheme } from "@/components/providers";

type PhoneDemoMode = "comment" | "story" | "follow";
type DeckCardId = "autodm" | "story" | "composer" | "mcp";
type CompareKey = "dm" | "story" | "channels";
type StudioTabKey = "autodm" | "composer" | "stories" | "mcp";

const PHONE_DEMOS: Record<
  PhoneDemoMode,
  {
    label: string;
    handle: string;
    status: string;
    triggerLabel: string;
    triggerText: React.ReactNode;
    publicReply?: string;
    dmBody: string;
    ctaLabel: string;
    attachmentLabel?: string;
    badge: string;
  }
> = {
  comment: {
    label: "Comment DM",
    handle: "@sarah.creates",
    status: "Auto-DM Live",
    triggerLabel: "Commented on your Reel",
    triggerText: (
      <>
        Love this setup! Send the{" "}
        <span className="px-1.5 py-0.5 rounded bg-[#fc4c02]/20 text-[#fc4c02] font-mono">
          LINK
        </span>{" "}
        please
      </>
    ),
    publicReply: '"Sent you the direct link in DM! Check your inbox!"',
    dmBody: "Hey @sarah.creates! Here is the exact gear & preset bundle from this reel:",
    ctaLabel: "Open Product Link",
    attachmentLabel: "Guide.pdf · Ready",
    badge: "Comment → DM in 2s",
  },
  story: {
    label: "Story Reply",
    handle: "@aarav.design",
    status: "Story Flow",
    triggerLabel: "Replied to your 24h Story",
    triggerText: (
      <>
        Can I get the{" "}
        <span className="px-1.5 py-0.5 rounded bg-[#fc4c02]/20 text-[#fc4c02] font-mono">
          GUIDE
        </span>{" "}
        from this slide?
      </>
    ),
    dmBody: "Hey @aarav.design! Thanks for replying to my story — grab the full swipe file below:",
    ctaLabel: "Download PDF Pack",
    attachmentLabel: "Story Mention Auto-Reply ON",
    badge: "Story Reply & Mention",
  },
  follow: {
    label: "Follow Gate",
    handle: "@maya.studio",
    status: "Gate Verified",
    triggerLabel: "Commented \"PRESET\"",
    triggerText: (
      <>
        Drop the{" "}
        <span className="px-1.5 py-0.5 rounded bg-[#fc4c02]/20 text-[#fc4c02] font-mono">
          PRESET
        </span>{" "}
        pack!
      </>
    ),
    publicReply: '"Check your DMs — follow to unlock instantly!"',
    dmBody: "You're following now! Here's your unlocked preset pack + bonus voice note:",
    ctaLabel: "Claim Unlocked Bundle",
    attachmentLabel: "Voice Note (.m4a) + Link",
    badge: "Honest Follow Check",
  },
};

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
    label: "COMMENT & GENERIC CARDS",
    title: "Turn post & reel comments into instant DMs",
    metricValue: "2.4× Clicks",
    rows: [
      { left: "Trigger", right: "Post, Reel or Global Keyword", highlight: true },
      { left: "Cards", right: "Generic Card + CTA Buttons" },
      { left: "Attachments", right: "Up to 5 PDFs, Images & Audio" },
    ],
  },
  {
    id: "story",
    index: "02",
    label: "STORY AUTOMATION",
    title: "Auto-reply to Story replies & @mentions",
    metricValue: "24h Live",
    rows: [
      { left: "Story Picker", right: "Pick from live 24h Stories", highlight: true },
      { left: "Mentions", right: "Thank users who mention you" },
      { left: "Follow Gate", right: "Real verified follower unlock" },
    ],
  },
  {
    id: "composer",
    index: "03",
    label: "CREATOR STUDIO",
    title: "Reels Audio, Locations, Carousels & Threads",
    metricValue: "3 Channels",
    rows: [
      { left: "Reels Studio", right: "Audio API + Place URL Lookup", highlight: true },
      { left: "Multi-Format", right: "10-Slide Carousels & Stories" },
      { left: "Milestones", right: "1K→100M Share Card Studio" },
    ],
  },
  {
    id: "mcp",
    index: "04",
    label: "AGENT CONNECT (MCP)",
    title: "Connect Claude, Cursor, Codex & ChatGPT",
    metricValue: "37 Tools",
    rows: [
      { left: "Protocol", right: "Streamable HTTP + Bearer Key", highlight: true },
      { left: "Catalog", right: "Windsor-Compatible Metrics" },
      { left: "Discovery", right: "Meta Discovery MCP Ready" },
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
    tabLabel: "Comment Auto-DM",
    withoutTitle: "Manual DMs & bio links",
    withoutIssues: "Lost clicks",
    withoutBullets: [
      'Sending fans to "Link in Bio" drops conversions every extra tap.',
      "Copying and pasting the same URL to 100+ comments burns hours.",
      "Comments made while you sleep go unanswered until momentum fades.",
      "Reply fatigue makes your comment section go quiet.",
    ],
    withTitle: "ViraloKit Auto-DM",
    withStatus: "24/7 Autopilot",
    withBullets: [
      "Sends clickable Generic Cards, buttons, PDFs, or voice notes inside Instagram DMs immediately.",
      "Rotates 3 public comment replies randomly so your feed never looks robotic.",
      "Shows attached post thumbnails on every active flow and badge indicators on your Posts grid.",
      "Runs strictly on official Meta OAuth — zero password sharing.",
    ],
  },
  story: {
    tabLabel: "Story Automation",
    withoutTitle: "Missed story replies & tags",
    withoutIssues: "Cold leads",
    withoutBullets: [
      "Active 24-hour story replies get buried inside Message Requests.",
      "No automatic thank-you when followers @mention you in their stories.",
      "Impossible to attach up to 5 assets (PDF + images + links) by hand.",
    ],
    withTitle: "Story Reply & Mention Flows",
    withStatus: "Live 24h Sync",
    withBullets: [
      "Pick any live 24-hour Story directly from ViraloKit and wire a keyword trigger.",
      "Automatically thank followers when they @mention you in their Story.",
      "Honest Follow-Gate verifies real follows before counting growth or unlocking assets.",
    ],
  },
  channels: {
    tabLabel: "Workspace & AI Agents",
    withoutTitle: "Scattered apps & dashboards",
    withoutIssues: "Context switching",
    withTitle: "One SaaS + 37-Tool MCP",
    withStatus: "Agent-Ready",
    withoutBullets: [
      "Juggling separate tools for Auto-DM, scheduling, Threads, Facebook Pages, and analytics.",
      "AI assistants cannot safely publish, search locations, or pull live Instagram metrics.",
      "No built-in milestone share graphics when you cross 1K, 10K, or 100K followers.",
    ],
    withBullets: [
      "Every creator gets an isolated private workspace for Instagram, Threads, and Facebook Page.",
      "Generate a SHA-256 hashed MCP key and link Claude, Cursor, Codex, Dify, or ChatGPT.",
      "Celebrate real follower milestones with 4 share-ready Post & Story canvas templates.",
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
    ctaHref: string;
    ctaLabel: string;
  }
> = {
  autodm: {
    label: "Auto-DM & Flows",
    headline: "Pick a post, add up to 5 attachments, preview the DM live.",
    summary:
      "Build keyword triggers, Generic Template cards, rotating public replies, and honest Follow Gates with thumbnails showing exactly which posts are automated.",
    specs: [
      { k: "Post Scope", v: "Specific Post/Reel, Next Post, or All Posts" },
      { k: "Multi-Assets", v: "Up to 5 PDFs, Images, Videos, Audio & CTA Buttons" },
      { k: "Safety", v: "3 rotating comment replies + excluded spam words" },
    ],
    ctaHref: "/automations",
    ctaLabel: "Open Auto-DM Builder",
  },
  stories: {
    label: "Story Flows",
    headline: "Automate live 24-hour Story replies and @mentions.",
    summary:
      "Pick any active Story from your account, set a reply keyword or @mention thank-you trigger, and deliver your link or PDF immediately.",
    specs: [
      { k: "Live Picker", v: "Real-time active 24h Instagram Stories" },
      { k: "Triggers", v: "Story Replies & Story @Mentions" },
      { k: "Templates", v: "One-click starter flows ready to publish" },
    ],
    ctaHref: "/automations",
    ctaLabel: "Launch Story Flow",
  },
  composer: {
    label: "Reels & Carousels",
    headline: "Publish Reels with Audio API, Place URLs & 10-slide carousels.",
    summary:
      "Attach trending Meta audio tracks (Facebook Login), look up exact Facebook Place locations, schedule queues, and celebrate milestones on Story or Feed.",
    specs: [
      { k: "Formats", v: "Single Image, 2–10 Slide Carousels, Reels & Stories" },
      { k: "Reels Plus", v: "Audio API + Make.com-style Place URL Lookup" },
      { k: "Cross-Post", v: "Instagram, Threads & Facebook Page in one studio" },
    ],
    ctaHref: "/create",
    ctaLabel: "Open Post Studio",
  },
  mcp: {
    label: "Agent Connect",
    headline: "Give Claude, Cursor, Codex & ChatGPT 37 live tools.",
    summary:
      "Streamable HTTP MCP server with SHA-256 hashed per-user keys, Windsor-style Instagram metrics catalog, and zero-auth Meta Discovery MCP support.",
    specs: [
      { k: "Tools", v: "37 Scoped Tools (Stories, Audio, Locations, DMs)" },
      { k: "Clients", v: "Claude, Cursor, Antigravity, Codex, Dify & ChatGPT" },
      { k: "Security", v: "Strict per-tenant isolation · Revoke key anytime" },
    ],
    ctaHref: "/agent-connect",
    ctaLabel: "Configure MCP Key",
  },
};

const FEATURE_GRID = [
  {
    icon: Zap,
    title: "Post & Story Auto-DM",
    desc: "Comment triggers, live 24h Story replies, @mention thank-you flows, and active post thumbnails.",
  },
  {
    icon: FileText,
    title: "Multi-Attachment PDFs",
    desc: "Send up to 5 PDFs, images, videos, or voice notes directly in Auto-DM flows and 6 in Live Inbox.",
  },
  {
    icon: Music2,
    title: "Reels Audio & Carousels",
    desc: "Official Instagram Audio API support plus 2–10 slide carousels and scheduled publishing queues.",
  },
  {
    icon: MapPin,
    title: "Exact Location Tagging",
    desc: "Paste any Facebook Place URL or ID (Make.com method) to attach verified locations to your posts.",
  },
  {
    icon: Trophy,
    title: "Milestone Share Studio",
    desc: "Exact real-time follower tracking with 4 share-ready Post & Story templates for 1K to 100M.",
  },
  {
    icon: Terminal,
    title: "37-Tool MCP Server",
    desc: "Plug your personal ViraloKit key straight into Claude, Cursor, Codex, Dify, or ChatGPT.",
  },
];

const FAQ_ITEMS = [
  {
    q: "How fast does Auto-DM reply when someone comments or replies to a Story?",
    a: "Within seconds. Pick any published Reel, post, or live 24-hour Story, set your keyword trigger (or @mention reply), attach up to 5 assets/buttons, and ViraloKit delivers it automatically.",
  },
  {
    q: "Can every creator sign up with their own Instagram, Threads, and Facebook Page?",
    a: "Yes. Every creator gets a fully isolated private workspace. Sign up with Google or email, connect your own Meta accounts on the Connect screen, and manage only your own data and automations.",
  },
  {
    q: "How does Agent Connect (MCP) work?",
    a: "Open Agent Connect, generate your personal SHA-256 hashed MCP key, and paste the JSON config or hosted URL into Claude, Cursor, Antigravity, Codex, Dify, or ChatGPT. Your agent gets 37 scoped tools for your account only.",
  },
  {
    q: "Does the Follow Gate inflate or fake follower counts?",
    a: "Never. ViraloKit tracks honest Follow-Gate conversions only when a user is verified as following your account — and the Dashboard always displays your exact real follower count.",
  },
  {
    q: "How much does ViraloKit cost?",
    a: "Creating a workspace, connecting your Meta channels, building Auto-DM & Story flows, scheduling posts, and connecting AI agents is free to start.",
  },
];

export default function LandingPage() {
  const { theme, toggleTheme } = useTheme();
  const [phoneMode, setPhoneMode] = useState<PhoneDemoMode>("comment");
  const [activeCardIndex, setActiveCardIndex] = useState(0);
  const [compareTab, setCompareTab] = useState<CompareKey>("dm");
  const [studioTab, setStudioTab] = useState<StudioTabKey>("autodm");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const activePhone = PHONE_DEMOS[phoneMode];
  const activeCard = DECK_CARDS[activeCardIndex];
  const activeComparison = COMPARATOR_DATA[compareTab];
  const activeSurface = STUDIO_SURFACES[studioTab];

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
          "Instagram Auto-DM, Story Automation, Follow-Gate Funnels, Reels & Carousel Studio, Threads & Facebook Publishing, and 37-Tool MCP Agent Connect.",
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
    <div className="min-h-screen bg-[#fafaf9] dark:bg-[#0e0e0d] text-[#0f0f0e] dark:text-[#f5f5f3] font-sans flex flex-col transition-colors overflow-x-clip">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* FIXED NAVBAR */}
      <header className="sticky top-0 z-40 h-[68px] sm:h-[72px] w-full border-b border-[#e4e4e0] dark:border-[#242421] bg-[#fafaf9]/90 dark:bg-[#0e0e0d]/90 backdrop-blur-md">
        <div className="max-w-[1240px] mx-auto h-full px-4 sm:px-8 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-1.5 group shrink-0">
            <span className="font-mono text-lg font-medium text-[#fc4c02] transition-transform duration-150 group-hover:translate-x-0.5">
              /
            </span>
            <span className="font-brand text-[21px] tracking-[-0.02em] text-[#0f0f0e] dark:text-[#f5f5f3]">
              viralokit
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-[13.5px] text-[#5c5c57] dark:text-[#9a9a94]">
            <a href="#features" className="hover:text-[#0f0f0e] dark:hover:text-white transition-colors">
              Features
            </a>
            <a href="#comparator" className="hover:text-[#0f0f0e] dark:hover:text-white transition-colors">
              Compare
            </a>
            <a href="#studio" className="hover:text-[#0f0f0e] dark:hover:text-white transition-colors">
              Studio
            </a>
            <Link href="/agent-connect" className="hover:text-[#fc4c02] transition-colors">
              MCP
            </Link>
            <a href="#questions" className="hover:text-[#0f0f0e] dark:hover:text-white transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle light/dark mode"
              className="w-9 h-9 rounded-full border border-[#e4e4e0] dark:border-[#2a2a26] bg-white dark:bg-[#171715] text-[#0f0f0e] dark:text-[#f5f5f3] hover:border-[#fc4c02] flex items-center justify-center transition-colors cursor-pointer"
            >
              {theme === "dark" ? <Sun className="w-4 h-4 text-[#fc4c02]" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              href="/login"
              className="hidden sm:inline-flex items-center px-3.5 py-2 rounded-full text-[13px] font-medium text-[#3a3a37] dark:text-[#c9c9c4] hover:bg-[#f2f2f0] dark:hover:bg-[#1a1a18] transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#fc4c02] text-white text-[13px] font-medium hover:bg-[#e04300] active:scale-[0.97] transition-all whitespace-nowrap"
            >
              <span>Open Studio</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* ================================================================= */}
        {/* HERO: OUTCOME HEADLINE + INTERACTIVE AUTO-DM / STORY SIMULATOR */}
        {/* ================================================================= */}
        <section className="editorial-grid-bg border-b border-[#e4e4e0] dark:border-[#242421] pt-10 sm:pt-16 pb-16 sm:pb-24 px-4 sm:px-8">
          <div className="max-w-[1240px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy Column */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/80 dark:bg-[#171715] border border-[#e4e4e0] dark:border-[#2a2a26] text-[11px] font-mono text-[#3a3a37] dark:text-[#c9c9c4] uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-[#fc4c02]" />
                <span>Instagram Auto-DM · Story Flows · 37-Tool MCP</span>
              </div>

              <h1
                className="font-headline font-normal text-[#0f0f0e] dark:text-[#f5f5f3] tracking-[-0.035em] leading-[1.03]"
                style={{ fontSize: "clamp(2.35rem, 1.35rem + 3.4vw, 4.6rem)" }}
              >
                Turn comments &amp; stories into{" "}
                <span className="italic text-[#fc4c02]">DMs, leads, and real followers.</span>
              </h1>

              <p className="text-[16px] sm:text-[17px] text-[#5c5c57] dark:text-[#9a9a94] max-w-xl leading-[1.6]">
                Pick a Reel or 24h Story, set a keyword like{" "}
                <strong className="text-[#0f0f0e] dark:text-white font-medium">LINK</strong>, enable an honest Follow Gate, and auto-send Generic Cards, PDFs, or voice notes — or connect Claude &amp; Cursor via MCP.
              </p>

              <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
                <Link
                  href="/login"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#fc4c02] text-white text-[14px] font-medium hover:bg-[#e04300] active:scale-[0.97] transition-all shadow-[0_12px_28px_-10px_rgba(252,76,2,0.45)]"
                >
                  <span>Start Free in 60 Seconds</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/agent-connect"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-white dark:bg-[#171715] border border-[#d4d4cf] dark:border-[#2a2a26] text-[#0f0f0e] dark:text-[#f5f5f3] text-[14px] font-medium hover:border-[#fc4c02] transition-colors"
                >
                  <Terminal className="w-4 h-4 text-[#fc4c02]" />
                  <span>Connect AI Agent (MCP)</span>
                </Link>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-[#5c5c57] dark:text-[#9a9a94]">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#1f9d55] dark:text-[#34d399]" /> Isolated Multi-User SaaS
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#1f9d55] dark:text-[#34d399]" /> Up to 5 PDFs &amp; Media per Flow
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#1f9d55] dark:text-[#34d399]" /> Official Meta OAuth
                </span>
              </div>
            </div>

            {/* Right Interactive Simulator */}
            <div className="lg:col-span-5 space-y-3">
              {/* Mode Switcher */}
              <div className="max-w-[370px] mx-auto flex gap-1 p-1 rounded-full bg-white dark:bg-[#171715] border border-[#e4e4e0] dark:border-[#2a2a26]">
                {(Object.keys(PHONE_DEMOS) as PhoneDemoMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setPhoneMode(mode)}
                    className={`flex-1 py-1.5 px-2 rounded-full text-[12px] font-medium transition-all cursor-pointer ${
                      phoneMode === mode
                        ? "bg-[#0f0f0e] text-[#fafaf9] dark:bg-[#fc4c02] dark:text-white shadow-sm"
                        : "text-[#5c5c57] dark:text-[#9a9a94] hover:text-[#0f0f0e] dark:hover:text-white"
                    }`}
                  >
                    {PHONE_DEMOS[mode].label}
                  </button>
                ))}
              </div>

              <div className="max-w-[370px] mx-auto rounded-[28px] border-[5px] border-[#1c1c1a] dark:border-[#2e2e2a] bg-[#121211] text-[#f5f5f3] overflow-hidden shadow-[0_32px_64px_-24px_rgba(15,15,14,0.45)]">
                <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between text-xs bg-[#181816]">
                  <span className="font-medium flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#34d399]" />
                    {activePhone.handle}
                  </span>
                  <span className="text-[10px] font-mono text-[#9a9a94]">{activePhone.status}</span>
                </div>

                <div className="p-4 space-y-3.5 text-xs min-h-[268px]">
                  <div className="p-3 rounded-xl bg-[#1c1c1a] border border-white/10 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-mono text-[#9a9a94]">
                      <span>{activePhone.triggerLabel}</span>
                      <span className="text-[#fc4c02]">Now</span>
                    </div>
                    <p className="text-[#f5f5f3] leading-relaxed">{activePhone.triggerText}</p>
                  </div>

                  {activePhone.publicReply && (
                    <div className="ml-4 pl-3 border-l border-[#2e2e2a] text-[11px] text-[#c9c9c4]">
                      <span className="text-[#8e8e88] block text-[10px]">Public Reply · Auto</span>
                      {activePhone.publicReply}
                    </div>
                  )}

                  <div className="rounded-2xl rounded-bl-sm bg-[#2563eb] p-3.5 text-white space-y-2.5 shadow-lg">
                    <p className="leading-relaxed">{activePhone.dmBody}</p>
                    <div className="py-2 px-3 rounded-xl bg-white text-[#0f0f0e] font-semibold text-center text-[11px] flex items-center justify-center gap-1.5">
                      <span>{activePhone.ctaLabel}</span>
                      <ExternalLink className="w-3 h-3" />
                    </div>
                    {activePhone.attachmentLabel && (
                      <div className="text-[10px] font-mono text-white/85 flex items-center gap-1.5">
                        <Sparkles className="w-3 h-3" />
                        <span>{activePhone.attachmentLabel}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-4 py-2.5 border-t border-white/10 bg-[#181816] flex items-center justify-between text-[10px] font-mono text-[#9a9a94]">
                  <span>{activePhone.badge}</span>
                  <span className="text-[#34d399]">● Official API</span>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive 4-Card Capability Deck */}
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
                        ? "md:col-span-6 bg-[#141413] dark:bg-[#1a1a18] text-[#f5f5f3] border-[#141413] dark:border-[#fc4c02]/60 shadow-[0_24px_48px_-18px_rgba(15,15,14,0.35)]"
                        : "md:col-span-2 bg-white dark:bg-[#151513] text-[#0f0f0e] dark:text-[#f5f5f3] border-[#e4e4e0] dark:border-[#242421] hover:border-[#fc4c02]/50 hover:bg-[#f2f2f0] dark:hover:bg-[#1c1c1a]"
                    }`}
                  >
                    <div className="space-y-2.5 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-mono text-[11px] tracking-wider truncate ${
                            isActive ? "text-[#fc4c02]" : "text-[#6b6b66] dark:text-[#8e8e88]"
                          }`}
                        >
                          {isActive ? `${card.index} · ${card.label}` : card.index}
                        </span>
                        {isActive && (
                          <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-white/10 text-[#f5f5f3] border border-white/10 whitespace-nowrap shrink-0">
                            {card.metricValue}
                          </span>
                        )}
                      </div>
                      <h2
                        className={`font-headline font-normal leading-snug ${
                          isActive ? "text-[22px] text-[#f5f5f3]" : "text-[16px] text-[#0f0f0e] dark:text-[#e5e5e0]"
                        }`}
                      >
                        {card.title}
                      </h2>
                    </div>

                    {isActive ? (
                      <div className="mt-5 pt-3.5 border-t border-white/10 space-y-2">
                        {card.rows.map((r) => (
                          <div key={r.left} className="flex items-center justify-between text-[13px] gap-2">
                            <span className="text-[#9a9a94]">{r.left}</span>
                            <span className={r.highlight ? "text-[#fc4c02] font-medium" : "text-[#f5f5f3]"}>
                              {r.right}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-5 pt-3 border-t border-[#e4e4e0] dark:border-[#242421] flex items-center justify-between text-[12px] text-[#6b6b66] dark:text-[#8e8e88]">
                        <span>Preview</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 1: BENTO FEATURE GRID */}
        {/* ================================================================= */}
        <section id="features" className="py-20 sm:py-24 px-4 sm:px-8 border-b border-[#e4e4e0] dark:border-[#242421] bg-[#fafaf9] dark:bg-[#0e0e0d]">
          <div className="max-w-[1240px] mx-auto space-y-12">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="space-y-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#fc4c02]">
                  Everything built for creators
                </span>
                <h2
                  className="font-headline font-normal text-[#0f0f0e] dark:text-[#f5f5f3] tracking-[-0.025em] leading-[1.08] max-w-xl"
                  style={{ fontSize: "clamp(2rem, 1.4rem + 1.8vw, 3.25rem)" }}
                >
                  Six workflows. One workspace.
                </h2>
              </div>
              <p className="text-[15px] text-[#5c5c57] dark:text-[#9a9a94] max-w-sm leading-[1.6]">
                Every feature works out of the box in both light and dark studio modes — mobile-first and isolated per account.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {FEATURE_GRID.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-[16px] bg-white dark:bg-[#151513] border border-[#e4e4e0] dark:border-[#242421] p-6 space-y-3 hover:border-[#fc4c02]/50 transition-colors"
                  >
                    <div className="w-10 h-10 rounded-[10px] bg-[#fc4c02]/10 border border-[#fc4c02]/20 flex items-center justify-center text-[#fc4c02]">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="font-headline text-[20px] font-normal text-[#0f0f0e] dark:text-[#f5f5f3]">
                      {feat.title}
                    </h3>
                    <p className="text-[13.5px] text-[#5c5c57] dark:text-[#9a9a94] leading-relaxed">
                      {feat.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 2: 3 SIMPLE STEPS */}
        {/* ================================================================= */}
        <section id="workflow" className="py-20 sm:py-24 px-4 sm:px-8 border-b border-[#e4e4e0] dark:border-[#242421] bg-[#f4f4f1] dark:bg-[#121210]">
          <div className="max-w-[1240px] mx-auto space-y-12">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <h2
                className="font-headline font-normal text-[#0f0f0e] dark:text-[#f5f5f3] tracking-[-0.025em] leading-[1.08] max-w-xl"
                style={{ fontSize: "clamp(2rem, 1.4rem + 1.8vw, 3.25rem)" }}
              >
                Three steps. Zero flowcharts.
              </h2>
              <p className="text-[15px] text-[#5c5c57] dark:text-[#9a9a94] max-w-sm leading-[1.6]">
                If you can write an Instagram caption, you can launch a Comment or Story Auto-DM flow in under a minute.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  step: "1",
                  title: "Connect Instagram",
                  body: "1-tap official Meta login connects your own account safely — add Threads or Facebook Page anytime.",
                  preview: "@yourhandle · Connected",
                },
                {
                  step: "2",
                  title: "Pick a Post or 24h Story",
                  body: "Select any published Reel, future post, or live Story, pick keywords, and toggle the honest Follow Gate.",
                  preview: 'Keyword "LINK" → Check Follow',
                },
                {
                  step: "3",
                  title: "Attach Links, PDFs & Audio",
                  body: "Send a Generic Card with CTA buttons plus up to 5 PDFs, images, videos, or voice notes automatically.",
                  preview: "Sent in DM · 3 variations active",
                },
              ].map((s) => (
                <div
                  key={s.step}
                  className="rounded-[16px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] p-6 sm:p-7 flex flex-col justify-between space-y-6"
                >
                  <div className="space-y-4">
                    <span className="w-8 h-8 rounded-[8px] bg-[#fafaf9] dark:bg-[#111110] border border-[#d4d4cf] dark:border-[#2e2e2a] font-mono text-sm font-medium text-[#fc4c02] flex items-center justify-center">
                      {s.step}
                    </span>
                    <div>
                      <h3 className="font-headline text-[22px] text-[#0f0f0e] dark:text-[#f5f5f3] font-normal">
                        {s.title}
                      </h3>
                      <p className="text-[14px] text-[#5c5c57] dark:text-[#9a9a94] mt-2 leading-relaxed">{s.body}</p>
                    </div>
                  </div>
                  <div className="px-3.5 py-2.5 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] font-mono text-[12px] text-[#3a3a37] dark:text-[#c9c9c4] flex items-center justify-between">
                    <span>{s.preview}</span>
                    <MessageCircle className="w-3.5 h-3.5 text-[#fc4c02]" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 3: COMPARATOR */}
        {/* ================================================================= */}
        <section id="comparator" className="py-20 sm:py-24 px-4 sm:px-8 border-b border-[#e4e4e0] dark:border-[#242421] bg-[#fafaf9] dark:bg-[#0e0e0d]">
          <div className="max-w-[1240px] mx-auto space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <h2
                className="font-headline font-normal text-[#0f0f0e] dark:text-[#f5f5f3] tracking-[-0.025em] leading-[1.08] max-w-xl"
                style={{ fontSize: "clamp(2rem, 1.4rem + 1.8vw, 3.25rem)" }}
              >
                Stop losing clicks in comments.
              </h2>

              <div className="inline-flex flex-wrap gap-1 p-1 rounded-full bg-[#f2f2f0] dark:bg-[#171715] border border-[#e4e4e0] dark:border-[#262623]">
                {(Object.keys(COMPARATOR_DATA) as CompareKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCompareTab(key)}
                    className={`px-4 py-1.5 rounded-full text-[13px] font-medium transition-all cursor-pointer ${
                      compareTab === key
                        ? "bg-white dark:bg-[#262623] text-[#0f0f0e] dark:text-white shadow-sm border border-[#e4e4e0] dark:border-[#363632]"
                        : "text-[#5c5c57] dark:text-[#9a9a94] hover:text-[#0f0f0e] dark:hover:text-white"
                    }`}
                  >
                    {COMPARATOR_DATA[key].tabLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-[16px] border border-[#e4e4e0] dark:border-[#262623] overflow-hidden grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#e4e4e0] dark:divide-[#262623] bg-white dark:bg-[#151513]">
              <div className="p-6 sm:p-10 space-y-6">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#e4e4e0] dark:border-[#262623]">
                  <div>
                    <span className="font-mono text-[11px] uppercase tracking-wider text-[#6b6b66] dark:text-[#8e8e88] block">
                      Without Automation
                    </span>
                    <h3 className="font-headline text-[22px] text-[#0f0f0e] dark:text-[#f5f5f3] font-normal mt-0.5">
                      {activeComparison.withoutTitle}
                    </h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[12px] font-mono bg-[#e5484d]/12 text-[#b4232a] dark:text-[#f87171] shrink-0">
                    {activeComparison.withoutIssues}
                  </span>
                </div>
                <ul className="space-y-3.5 text-[14px] text-[#3a3a37] dark:text-[#c9c9c4] leading-relaxed">
                  {activeComparison.withoutBullets.map((item) => (
                    <li key={item} className="flex items-start gap-3">
                      <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#e5484d] shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-6 sm:p-10 space-y-6 bg-[#fafaf9] dark:bg-[#181816]">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#e4e4e0] dark:border-[#262623]">
                  <div>
                    <span className="font-mono text-[11px] uppercase tracking-wider text-[#fc4c02] block">
                      With ViraloKit
                    </span>
                    <h3 className="font-headline text-[22px] text-[#0f0f0e] dark:text-[#f5f5f3] font-normal mt-0.5">
                      {activeComparison.withTitle}
                    </h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[12px] font-mono bg-[#1f9d55]/12 text-[#13703b] dark:text-[#34d399] shrink-0">
                    {activeComparison.withStatus}
                  </span>
                </div>
                <ul className="space-y-3.5 text-[14px] text-[#0f0f0e] dark:text-[#f5f5f3] leading-relaxed">
                  {activeComparison.withBullets.map((item) => (
                    <li key={item} className="flex items-start gap-3">
                      <Check className="w-4 h-4 text-[#1f9d55] dark:text-[#34d399] mt-0.5 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 4: INSIDE THE STUDIO */}
        {/* ================================================================= */}
        <section id="studio" className="py-20 sm:py-24 px-4 sm:px-8 border-b border-[#e4e4e0] dark:border-[#242421] bg-[#f4f4f1] dark:bg-[#121210]">
          <div className="max-w-[1240px] mx-auto space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <h2
                className="font-headline font-normal text-[#0f0f0e] dark:text-[#f5f5f3] tracking-[-0.025em] leading-[1.08] max-w-lg"
                style={{ fontSize: "clamp(2rem, 1.4rem + 1.8vw, 3.25rem)" }}
              >
                One studio for DMs, stories &amp; AI agents.
              </h2>
              <div className="inline-flex flex-wrap gap-1 p-1 rounded-full bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623]">
                {(Object.keys(STUDIO_SURFACES) as StudioTabKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStudioTab(key)}
                    className={`px-4 py-1.5 rounded-full text-[13px] font-medium transition-all cursor-pointer ${
                      studioTab === key
                        ? "bg-[#0f0f0e] text-[#fafaf9] dark:bg-[#fc4c02] dark:text-white"
                        : "text-[#5c5c57] dark:text-[#9a9a94] hover:text-[#0f0f0e] dark:hover:text-white"
                    }`}
                  >
                    {STUDIO_SURFACES[key].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 space-y-6">
                <h3 className="font-headline font-normal text-[26px] leading-snug text-[#0f0f0e] dark:text-[#f5f5f3]">
                  {activeSurface.headline}
                </h3>
                <p className="text-[15px] text-[#5c5c57] dark:text-[#9a9a94] leading-relaxed">
                  {activeSurface.summary}
                </p>

                <div className="border-t border-[#e4e4e0] dark:border-[#262623] divide-y divide-[#e4e4e0] dark:divide-[#262623]">
                  {activeSurface.specs.map((spec) => (
                    <div key={spec.k} className="py-3.5 flex items-baseline justify-between gap-4">
                      <span className="font-mono text-[12px] text-[#6b6b66] dark:text-[#8e8e88] uppercase shrink-0">
                        {spec.k}
                      </span>
                      <span className="text-[13px] text-[#0f0f0e] dark:text-[#f5f5f3] text-right font-medium">
                        {spec.v}
                      </span>
                    </div>
                  ))}
                </div>

                <Link
                  href={activeSurface.ctaHref}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0f0f0e] dark:bg-white text-[#fafaf9] dark:text-[#0f0f0e] text-[13px] font-medium hover:opacity-90 transition-opacity"
                >
                  <span>{activeSurface.ctaLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#fc4c02]" />
                </Link>
              </div>

              <div className="lg:col-span-7">
                <div className="rounded-[16px] border border-[#282825] bg-[#121211] overflow-hidden shadow-[0_28px_60px_-20px_rgba(15,15,14,0.35)]">
                  <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between text-[12px] font-mono text-[#8e8e88]">
                    <div className="flex items-center gap-2">
                      <Lock className="w-3 h-3 text-[#fc4c02]" />
                      <span className="text-[#c9c9c4]">viralokit.vercel.app{activeSurface.ctaHref}</span>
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
        {/* SECTION 5: QUESTIONS */}
        {/* ================================================================= */}
        <section id="questions" className="py-20 sm:py-24 px-4 sm:px-8 bg-[#fafaf9] dark:bg-[#0e0e0d]">
          <div className="max-w-[1240px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16">
            <div className="lg:col-span-4 space-y-3">
              <h2
                className="font-headline font-normal text-[#0f0f0e] dark:text-[#f5f5f3] tracking-[-0.025em]"
                style={{ fontSize: "clamp(2rem, 1.4rem + 1.8vw, 3.25rem)" }}
              >
                Questions
              </h2>
              <p className="text-[14px] text-[#5c5c57] dark:text-[#9a9a94] leading-relaxed max-w-xs">
                Everything about Auto-DM, Story Automation, connecting your channels, or linking AI coding agents.
              </p>
            </div>

            <div className="lg:col-span-8 border-t border-[#e4e4e0] dark:border-[#242421] divide-y divide-[#e4e4e0] dark:divide-[#242421]">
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
                      <span className="text-[16px] font-medium text-[#0f0f0e] dark:text-[#f5f5f3] group-hover:text-[#fc4c02] transition-colors">
                        {item.q}
                      </span>
                      <span className="w-7 h-7 rounded-full border border-[#d4d4cf] dark:border-[#2e2e2a] flex items-center justify-center shrink-0 text-[#3a3a37] dark:text-[#c9c9c4]">
                        {isOpen ? <Minus className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                      </span>
                    </button>
                    {isOpen && (
                      <p className="mt-3 text-[14px] text-[#5c5c57] dark:text-[#9a9a94] leading-[1.65] pr-10">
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
        {/* SECTION 6: FINAL CTA & FOOTER */}
        {/* ================================================================= */}
        <section className="bg-[#121211] text-[#f5f5f3] py-16 sm:py-24 px-4 sm:px-8 border-t border-[#282825]">
          <div className="max-w-[1240px] mx-auto space-y-12">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-10 border-b border-white/12">
              <div className="space-y-3 max-w-2xl">
                <span className="font-mono text-[12px] text-[#fc4c02] uppercase tracking-wider block">
                  / READY FOR YOUR CREATOR WORKSPACE
                </span>
                <h2
                  className="font-headline font-normal tracking-[-0.03em] leading-[1.05]"
                  style={{ fontSize: "clamp(2.15rem, 1.45rem + 2.2vw, 3.5rem)" }}
                >
                  Connect your account in 30 seconds and{" "}
                  <span className="italic text-[#c9c9c4]">start growing today.</span>
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#fc4c02] text-white text-[14px] font-medium hover:bg-[#e04300] transition-colors"
                >
                  <span>Create Free Account</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/agent-connect"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-white text-[#0f0f0e] text-[14px] font-medium hover:bg-[#f2f2f0] transition-colors"
                >
                  <span>Agent MCP Setup</span>
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  label: "Isolated Multi-User SaaS",
                  value: "Every creator manages their own Instagram, Threads, and Facebook Page safely.",
                },
                {
                  label: "24/7 Cloud Auto-DM & Stories",
                  value: "Replies to post, reel, and Story comments, @mentions, and Follow Gates run automatically.",
                },
                {
                  label: "Official Permissions & MCP",
                  value: "Zero password sharing — official Meta OAuth plus a 37-tool MCP server with revocable keys.",
                },
              ].map((card) => (
                <div key={card.label} className="p-5 rounded-[12px] bg-[#181816] border border-white/10 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-mono text-[#fc4c02]">
                    <ShieldCheck className="w-4 h-4" />
                    <span>{card.label}</span>
                  </div>
                  <p className="text-sm text-[#c9c9c4] leading-relaxed">{card.value}</p>
                </div>
              ))}
            </div>

            <footer className="pt-8 border-t border-white/12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-[13px] text-[#8e8e88]">
              <div className="flex items-center gap-3">
                <span className="font-brand text-[18px] text-[#f5f5f3]">
                  <span className="font-mono text-[#fc4c02]">/</span> viralokit
                </span>
                <span>Creator Auto-DM, Stories &amp; AI Publishing</span>
              </div>

              <div className="flex flex-wrap items-center gap-6">
                <Link href="/privacy" className="hover:text-[#f5f5f3] transition-colors">
                  Privacy
                </Link>
                <Link href="/terms" className="hover:text-[#f5f5f3] transition-colors">
                  Terms
                </Link>
                <Link href="/data-deletion" className="hover:text-[#f5f5f3] transition-colors">
                  Data Deletion
                </Link>
                <Link href="/agent-connect" className="hover:text-[#f5f5f3] transition-colors">
                  MCP
                </Link>
                <Link href="/docs" className="hover:text-[#f5f5f3] transition-colors">
                  Docs
                </Link>
              </div>
            </footer>
          </div>
        </section>
      </main>
    </div>
  );
}
