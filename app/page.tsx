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
  Sun,
  Moon,
  ShieldCheck,
} from "lucide-react";
import { useTheme } from "@/components/providers";

type DeckCardId = "autodm" | "composer" | "basics" | "inbox";
type CompareKey = "dm" | "follow" | "channels";
type StudioTabKey = "autodm" | "composer" | "channels" | "inbox";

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
    id: "inbox",
    index: "04",
    label: "CREATOR INBOX",
    title: "Live DM Inbox, Ice Breakers & Voice Notes",
    metricValue: "Live Sync",
    rows: [
      { left: "Real-Time Sync", right: "Reply cleanly on web & mobile", highlight: true },
      { left: "DM Starters", right: "Tap-to-send FAQ prompts & menu" },
      { left: "Rich Media", right: "Links, PDFs, voice notes & reactions" },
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
    tabLabel: "All-in-One Workspace",
    withoutTitle: "Disconnected tools & spreadsheets",
    withoutIssues: "Context switching",
    withTitle: "One Creator SaaS Studio",
    withStatus: "Multi-Channel",
    withoutBullets: [
      "Juggling separate apps for Instagram scheduling, Threads posts, Facebook Pages, and analytics.",
      "Repeating the same captions manually across platforms every single day.",
      "Losing track of which DMs and comments were answered.",
    ],
    withBullets: [
      "Every creator gets an isolated workspace with their own Instagram, Threads, and Facebook Page.",
      "Write clean captions, pick hashtags, and schedule posts effortlessly.",
      "Schedule weeks of content, automate DMs, and monitor analytics in one dashboard.",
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
      "Drag up to 10 carousel slides, preview feed & 9:16 ratios, and publish or schedule automatically.",
    specs: [
      { k: "Formats", v: "Single Image, 2–10 Slide Carousels, Reels & Stories" },
      { k: "Auto-DM", v: "Keyword, Ice Breaker, and Follow-Gate automation in one place" },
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
  inbox: {
    label: "Live DM Inbox",
    headline: "See every fan DM, react with emoji, and set tap-to-send starters.",
    summary:
      "Manage Instagram DMs on mobile or desktop, configure Ice Breakers for new followers, and add your Persistent Drawer Menu links in one click.",
    specs: [
      { k: "Live Sync", v: "Instant conversation & message viewer on any screen" },
      { k: "Ice Breakers", v: "Up to 4 quick FAQ starter prompts on empty DMs" },
      { k: "DM Menu", v: "Always-visible store, booking, and website links" },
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
    a: "Yes. Every creator has an isolated private workspace. Sign up with Google or email, connect your Instagram in one tap on the Connect screen, and optionally add Threads and Facebook inside Channels.",
  },
  {
    q: "Is ViraloKit mobile-friendly?",
    a: "Yes. Build Auto-DM flows, reply to DMs in Live Sync Inbox, and schedule Reels or Carousels straight from your phone.",
  },
  {
    q: "What are DM Ice Breakers and Persistent Menu?",
    a: "Ice Breakers are suggested tap-to-send questions fans see before messaging you. The Persistent Menu puts your top links (website, store, booking page) inside every Instagram DM drawer.",
  },
  {
    q: "How much does ViraloKit cost?",
    a: "Creating a workspace, connecting your Meta channels, building Auto-DM flows, and scheduling posts is free to start.",
  },
];

export default function LandingPage() {
  const { theme, toggleTheme } = useTheme();
  const [activeCardIndex, setActiveCardIndex] = useState(0);
  const [compareTab, setCompareTab] = useState<CompareKey>("dm");
  const [studioTab, setStudioTab] = useState<StudioTabKey>("autodm");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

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
          "Instagram Auto-DM, Follow-to-Unlock Funnels, Carousel Studio, Threads & Facebook Scheduling, and Live Inbox.",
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
    <div className="min-h-screen bg-[#fafaf9] dark:bg-[#111110] text-[#0f0f0e] dark:text-[#f5f5f3] font-sans flex flex-col transition-colors">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* FIXED NAVBAR */}
      <header className="sticky top-0 z-40 h-[68px] sm:h-[72px] w-full border-b border-[#e4e4e0] dark:border-[#262623] bg-[#fafaf9]/90 dark:bg-[#111110]/90 backdrop-blur-md">
        <div className="max-w-[1240px] mx-auto h-full px-4 sm:px-8 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-1.5 group shrink-0">
            <span className="font-mono text-lg font-medium text-[#fc4c02] transition-transform duration-150 group-hover:translate-x-0.5">
              /
            </span>
            <span className="font-brand text-[21px] tracking-[-0.02em] text-[#0f0f0e] dark:text-[#f5f5f3]">
              viralokit
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-[14px] text-[#6b6b66] dark:text-[#8e8e88]">
            <a href="#comparator" className="hover:text-[#0f0f0e] dark:hover:text-white transition-colors">
              Auto-DM
            </a>
            <a href="#workflow" className="hover:text-[#0f0f0e] dark:hover:text-white transition-colors">
              How it works
            </a>
            <a href="#studio" className="hover:text-[#0f0f0e] dark:hover:text-white transition-colors">
              Studio
            </a>
            <a href="#questions" className="hover:text-[#0f0f0e] dark:hover:text-white transition-colors">
              Questions
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle light/dark mode"
              className="w-9 h-9 rounded-full border border-[#e4e4e0] dark:border-[#262623] bg-white dark:bg-[#181816] text-[#0f0f0e] dark:text-[#f5f5f3] hover:border-[#fc4c02] flex items-center justify-center transition-colors cursor-pointer"
            >
              {theme === "dark" ? <Sun className="w-4 h-4 text-[#fc4c02]" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              href="/login"
              className="hidden sm:inline-flex items-center px-3.5 py-2 rounded-full text-[13px] font-medium text-[#3a3a37] dark:text-[#c9c9c4] hover:bg-[#f2f2f0] dark:hover:bg-[#1c1c1a] transition-colors"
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
        {/* HERO: CREATOR OUTCOME HEADLINE + LIVE AUTO-DM IPHONE PREVIEW */}
        {/* ================================================================= */}
        <section className="editorial-grid-bg border-b border-[#e4e4e0] dark:border-[#262623] pt-12 sm:pt-20 pb-16 sm:pb-24 px-4 sm:px-8">
          <div className="max-w-[1240px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy Column */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#f2f2f0] dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] text-[11px] font-mono text-[#3a3a37] dark:text-[#c9c9c4] uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-[#fc4c02]" />
                <span>Instagram Auto-DM &amp; Creator Studio</span>
              </div>

              <h1
                className="font-headline font-normal text-[#0f0f0e] dark:text-[#f5f5f3] tracking-[-0.035em] leading-[1.03]"
                style={{ fontSize: "clamp(2.4rem, 1.4rem + 3.5vw, 4.75rem)" }}
              >
                Turn every comment into{" "}
                <span className="italic text-[#3a3a37] dark:text-[#c9c9c4]">DMs, clicks, and followers.</span>
              </h1>

              <p className="text-[16px] sm:text-[17px] text-[#6b6b66] dark:text-[#8e8e88] max-w-xl leading-[1.55]">
                Pick a Reel, set a keyword like <strong className="text-[#0f0f0e] dark:text-white font-medium">LINK</strong>, require a follow if you want, and auto-send your product button, PDF, or voice note in seconds.
              </p>

              <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
                <Link
                  href="/login"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#fc4c02] text-white text-[14px] font-medium hover:bg-[#e04300] active:scale-[0.97] transition-all"
                >
                  <span>Start Free in 60 Seconds</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="#studio"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-white dark:bg-[#181816] border border-[#d4d4cf] dark:border-[#262623] text-[#0f0f0e] dark:text-[#f5f5f3] text-[14px] font-medium hover:bg-[#f2f2f0] dark:hover:bg-[#1f1f1c] transition-colors"
                >
                  <span>Explore Studio</span>
                </a>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-5 text-[12px] text-[#6b6b66] dark:text-[#8e8e88]">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#1f9d55] dark:text-[#34d399]" /> 1-Click Account Connect
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#1f9d55] dark:text-[#34d399]" /> Instagram · Threads · Facebook
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#1f9d55] dark:text-[#34d399]" /> Free to Start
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
                className="font-headline font-normal text-[#0f0f0e] dark:text-[#f5f5f3] tracking-[-0.025em] leading-[1.08] max-w-xl"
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
                      <h3 className="font-headline text-[22px] text-[#0f0f0e] dark:text-[#f5f5f3] font-normal">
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
                className="font-headline font-normal text-[#0f0f0e] dark:text-[#f5f5f3] tracking-[-0.025em] leading-[1.08] max-w-xl"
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
                    <h3 className="font-headline text-[22px] text-[#0f0f0e] dark:text-[#f5f5f3] font-normal mt-0.5">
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
                    <h3 className="font-headline text-[22px] text-[#0f0f0e] dark:text-[#f5f5f3] font-normal mt-0.5">
                      {activeComparison.withTitle}
                    </h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[12px] font-mono bg-[#1f9d55]/12 text-[#13703b] shrink-0">
                    {activeComparison.withStatus}
                  </span>
                </div>
                <ul className="space-y-3.5 text-[14px] text-[#0f0f0e] dark:text-[#f5f5f3] leading-relaxed">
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
                className="font-headline font-normal text-[#0f0f0e] dark:text-[#f5f5f3] tracking-[-0.025em] leading-[1.08] max-w-lg"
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
                className="font-headline font-normal text-[#0f0f0e] dark:text-[#f5f5f3] tracking-[-0.025em]"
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
                      <span className="text-[16px] font-medium text-[#0f0f0e] dark:text-[#f5f5f3] group-hover:text-[#fc4c02] transition-colors">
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
        {/* SECTION 5: CLEAN SAAS FINAL CTA & FOOTER */}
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
                  href="/connect"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-white text-[#0f0f0e] text-[14px] font-medium hover:bg-[#f2f2f0] transition-colors"
                >
                  <span>Connect Instagram</span>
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
                  label: "24/7 Cloud Auto-DM",
                  value: "Replies to post & reel comments, Follow Gates, and DM starters run automatically.",
                },
                {
                  label: "Official Permissions",
                  value: "Zero password sharing — official Meta OAuth with instant disconnect anytime.",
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
                <span>Creator Auto-DM &amp; Publishing</span>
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
