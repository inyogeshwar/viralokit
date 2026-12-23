"use client";

import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Link2,
  Copy,
  Check,
  Trash2,
  ExternalLink,
  Plus,
  Loader2,
  MousePointerClick,
  Sparkles,
  Eye,
} from "lucide-react";
import { toast } from "sonner";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface BioLinkItem {
  title: string;
  url: string;
  badge?: string;
}

export default function LinksAndBioPage() {
  const [title, setTitle] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [customCode, setCustomCode] = useState("");
  const [creating, setCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Bio editor state
  const [slug, setSlug] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [theme, setTheme] = useState<"obsidian" | "editorial" | "sunset">("obsidian");
  const [isPublished, setIsPublished] = useState(true);
  const [bioLinks, setBioLinks] = useState<BioLinkItem[]>([
    { title: "Download Free Guide", url: "", badge: "FREE" },
  ]);
  const [savingBio, setSavingBio] = useState(false);

  const { data: authData } = useQuery({
    queryKey: ["auth-me"],
    queryFn: async () => (await fetch("/api/auth/me")).json(),
  });

  const { data: accountData } = useQuery({
    queryKey: ["meta-account"],
    queryFn: async () => (await fetch("/api/meta/account")).json(),
  });

  const { data: linksData, refetch: refetchLinks } = useQuery({
    queryKey: ["short-links"],
    queryFn: async () => (await fetch("/api/links")).json(),
  });

  const { data: bioData, refetch: refetchBio } = useQuery({
    queryKey: ["bio-profile"],
    queryFn: async () => (await fetch("/api/bio")).json(),
  });

  useEffect(() => {
    const p = bioData?.profile;
    if (p) {
      setSlug(p.slug || "");
      setDisplayName(p.display_name || "");
      setBio(p.bio || "");
      setAvatarUrl(p.avatar_url || "");
      setTheme(p.theme || "obsidian");
      setIsPublished(p.is_published !== false);
      setBioLinks(
        Array.isArray(p.links) && p.links.length > 0
          ? p.links
          : [{ title: "Download Free Guide", url: "", badge: "FREE" }]
      );
    } else if (accountData?.username && !slug) {
      setSlug(String(accountData.username).toLowerCase().replace(/[^a-z0-9_-]/g, ""));
      setDisplayName(accountData.name || `@${accountData.username}`);
    }
  }, [bioData, accountData, slug]);

  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://viralokit.vercel.app";

  const copy = (id: string, text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
    toast.success(`${label} copied!`);
  };

  const handleCreateLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, targetUrl, code: customCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not create link.");
        return;
      }
      setTitle("");
      setTargetUrl("");
      setCustomCode("");
      refetchLinks();
      toast.success("Tracked short link created!");
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteLink = async (id: string) => {
    const res = await fetch(`/api/links?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      refetchLinks();
      toast.info("Short link deleted.");
    }
  };

  const handleSaveBio = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBio(true);
    try {
      const res = await fetch("/api/bio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          displayName,
          bio,
          avatarUrl: avatarUrl || null,
          theme,
          isPublished,
          links: bioLinks.filter((l) => l.title.trim() && l.url.trim()),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not save Bio page.");
        return;
      }
      refetchBio();
      toast.success("Mini Link-in-Bio page saved & live!");
    } finally {
      setSavingBio(false);
    }
  };

  const links = linksData?.links || [];
  const totalClicks = linksData?.totalClicks || 0;
  const bioUrl = slug ? `${origin}/bio/${slug}` : "";

  return (
    <div className="flex min-h-screen bg-[#fafaf9] dark:bg-[#111110] text-[#0f0f0e] dark:text-[#f5f5f3] font-sans overflow-x-clip">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        <Header
          user={authData?.user}
          accountUsername={accountData?.username}
          isConnected={accountData?.connected}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-6xl mx-auto w-full space-y-6">
          <div className="border-b border-[#e4e4e0] dark:border-[#262623] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-[11px] font-mono text-[#fc4c02] uppercase tracking-wider">
                <Link2 className="w-3.5 h-3.5" />
                <span>Click Tracking &amp; Creator Storefront</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-normal tracking-[-0.025em] font-headline">
                Tracked Links &amp; Mini Link-in-Bio
              </h1>
              <p className="text-sm text-[#6b6b66] dark:text-[#8e8e88]">
                Create short `/r/code` links for Auto-DM buttons to measure real CTR, and publish your own `/bio/handle` storefront.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="px-4 py-2 rounded-[12px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] text-center">
                <span className="text-[10px] font-mono text-[#6b6b66] dark:text-[#8e8e88] uppercase block">Total Clicks</span>
                <span className="text-lg font-mono font-semibold text-[#fc4c02]">{totalClicks}</span>
              </div>
              {bioData?.profile && (
                <div className="px-4 py-2 rounded-[12px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] text-center">
                  <span className="text-[10px] font-mono text-[#6b6b66] dark:text-[#8e8e88] uppercase block">Bio Views</span>
                  <span className="text-lg font-mono font-semibold text-[#1f9d55] dark:text-[#34d399]">
                    {bioData.profile.views || 0}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* TRACKED SHORT LINKS */}
            <section className="lg:col-span-6 p-5 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-5">
              <div>
                <h2 className="text-base font-medium flex items-center gap-2">
                  <MousePointerClick className="w-4 h-4 text-[#fc4c02]" />
                  <span>Tracked Short Links (`/r/code`)</span>
                </h2>
                <p className="text-xs text-[#6b6b66] dark:text-[#8e8e88] mt-0.5">
                  Paste these inside Auto-DM button URLs or Story links to track real clicks.
                </p>
              </div>

              <form onSubmit={handleCreateLink} className="space-y-3">
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Link title (e.g. Free Aesthetic Guide)"
                  className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-sm outline-none focus:border-[#fc4c02]"
                />
                <input
                  type="url"
                  required
                  value={targetUrl}
                  onChange={(e) => setTargetUrl(e.target.value)}
                  placeholder="https://your-store-or-pdf-url.com"
                  className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-sm outline-none focus:border-[#fc4c02]"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customCode}
                    onChange={(e) => setCustomCode(e.target.value)}
                    placeholder="Custom code (optional, e.g. guide)"
                    className="flex-1 px-3.5 py-2 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-xs font-mono outline-none focus:border-[#fc4c02]"
                  />
                  <Button type="submit" variant="accent" size="sm" disabled={creating} className="gap-1.5 px-4">
                    {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                    <span>Create</span>
                  </Button>
                </div>
              </form>

              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                {links.length === 0 ? (
                  <p className="text-xs text-[#6b6b66] dark:text-[#8e8e88] text-center py-6 border border-dashed border-[#e4e4e0] dark:border-[#262623] rounded-[10px]">
                    No tracked links yet. Create your first short link above!
                  </p>
                ) : (
                  links.map((link: any) => {
                    const shortUrl = `${origin}/r/${link.code}`;
                    return (
                      <div
                        key={link.id}
                        className="p-3.5 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium truncate">{link.title}</span>
                            <Badge variant="success" className="font-mono text-[10px] shrink-0">
                              {link.clicks || 0} clicks
                            </Badge>
                          </div>
                          <div className="text-[11px] font-mono text-[#fc4c02] truncate mt-0.5">{shortUrl}</div>
                          <div className="text-[10px] text-[#6b6b66] dark:text-[#8e8e88] truncate">{link.target_url}</div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => copy(link.id, shortUrl, "Short URL")}
                            className="h-8 px-2.5"
                          >
                            {copiedId === link.id ? <Check className="w-3.5 h-3.5 text-[#34d399]" /> : <Copy className="w-3.5 h-3.5" />}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => handleDeleteLink(link.id)}
                            className="h-8 px-2.5 text-red-400 border-red-500/20 hover:bg-red-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {/* MINI LINK-IN-BIO STUDIO */}
            <section className="lg:col-span-6 p-5 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-medium flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#fc4c02]" />
                    <span>Mini Link-in-Bio Builder</span>
                  </h2>
                  <p className="text-xs text-[#6b6b66] dark:text-[#8e8e88] mt-0.5">
                    Your public creator page at <span className="font-mono text-[#fc4c02]">/bio/{slug || "handle"}</span>
                  </p>
                </div>
                {bioData?.profile?.slug && (
                  <a
                    href={bioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full bg-[#fc4c02]/10 text-[#fc4c02] hover:bg-[#fc4c02]/20 transition-colors shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Open Live</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              <form onSubmit={handleSaveBio} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-mono text-[#6b6b66] dark:text-[#8e8e88] uppercase block mb-1">Handle / Slug</label>
                    <input
                      type="text"
                      required
                      value={slug}
                      onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""))}
                      placeholder="yourhandle"
                      className="w-full px-3 py-2 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-sm font-mono outline-none focus:border-[#fc4c02]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-mono text-[#6b6b66] dark:text-[#8e8e88] uppercase block mb-1">Display Name</label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Your Creator Name"
                      className="w-full px-3 py-2 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-sm outline-none focus:border-[#fc4c02]"
                    />
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Short bio shown under your name..."
                  className="w-full px-3 py-2 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-sm outline-none focus:border-[#fc4c02]"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-mono text-[#6b6b66] dark:text-[#8e8e88] uppercase block mb-1">Theme</label>
                    <select
                      value={theme}
                      onChange={(e) => setTheme(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-sm outline-none focus:border-[#fc4c02]"
                    >
                      <option value="obsidian">Obsidian Dark</option>
                      <option value="editorial">Editorial Light</option>
                      <option value="sunset">Sunset Accent</option>
                    </select>
                  </div>
                  <div className="flex items-end pb-1">
                    <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isPublished}
                        onChange={(e) => setIsPublished(e.target.checked)}
                        className="accent-[#fc4c02] w-4 h-4"
                      />
                      <span>Published publicly at `/bio/{slug || "handle"}`</span>
                    </label>
                  </div>
                </div>

                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono text-[#6b6b66] dark:text-[#8e8e88] uppercase">Bio Links (Max 12)</span>
                    <button
                      type="button"
                      onClick={() =>
                        bioLinks.length < 12 &&
                        setBioLinks([...bioLinks, { title: "", url: "", badge: "" }])
                      }
                      className="text-xs text-[#fc4c02] hover:underline font-medium"
                    >
                      + Add Link
                    </button>
                  </div>
                  {bioLinks.map((bl, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2">
                      <input
                        type="text"
                        placeholder="Title"
                        value={bl.title}
                        onChange={(e) => {
                          const next = [...bioLinks];
                          next[idx] = { ...next[idx], title: e.target.value };
                          setBioLinks(next);
                        }}
                        className="col-span-4 px-2.5 py-2 rounded-[8px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-xs outline-none focus:border-[#fc4c02]"
                      />
                      <input
                        type="url"
                        placeholder="https://..."
                        value={bl.url}
                        onChange={(e) => {
                          const next = [...bioLinks];
                          next[idx] = { ...next[idx], url: e.target.value };
                          setBioLinks(next);
                        }}
                        className="col-span-5 px-2.5 py-2 rounded-[8px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-xs outline-none focus:border-[#fc4c02]"
                      />
                      <input
                        type="text"
                        placeholder="Badge"
                        value={bl.badge || ""}
                        onChange={(e) => {
                          const next = [...bioLinks];
                          next[idx] = { ...next[idx], badge: e.target.value };
                          setBioLinks(next);
                        }}
                        className="col-span-2 px-2 py-2 rounded-[8px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-xs outline-none focus:border-[#fc4c02]"
                      />
                      <button
                        type="button"
                        onClick={() => setBioLinks(bioLinks.filter((_, i) => i !== idx))}
                        className="col-span-1 text-red-400 hover:text-red-300 flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <Button type="submit" variant="accent" disabled={savingBio} className="w-full gap-2 mt-2">
                  {savingBio && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Save &amp; Publish Bio Page</span>
                </Button>
              </form>
            </section>
          </div>
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
