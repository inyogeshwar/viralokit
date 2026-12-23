"use client";

import React, { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Share2,
  Send,
  MessageCircle,
  BarChart3,
  RefreshCw,
  Loader2,
  ExternalLink,
  Key,
  Image as ImageIcon,
  CheckCircle2,
  ThumbsUp,
  Repeat,
  Quote,
  Eye,
  Trash2,
  Pencil,
  Video,
  Sparkles,
  Upload,
  Radio,
  Copy,
} from "lucide-react";
import { toast } from "sonner";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { uploadMediaDirect } from "@/lib/cloudinary/client-upload";

export default function ChannelsPage() {
  const [activeTab, setActiveTab] = useState<"threads" | "facebook">("threads");
  const [oauthAlert, setOauthAlert] = useState<{ type: "error" | "success"; text: string } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab");
    if (tab === "facebook" || tab === "threads") {
      setActiveTab(tab);
    }
    const err = params.get("error");
    const ok = params.get("success");
    if (err) {
      setOauthAlert({ type: "error", text: err });
      setActiveTab("facebook");
      toast.error(err);
    } else if (ok) {
      setOauthAlert({ type: "success", text: ok });
      toast.success(ok);
    }
  }, []);

  // Threads State
  const [threadText, setThreadText] = useState("");
  const [threadImageUrl, setThreadImageUrl] = useState("");
  const [isPostingThread, setIsPostingThread] = useState(false);
  const [replyThreadId, setReplyThreadId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [isReplying, setIsReplying] = useState(false);

  // Threads Token Exchanger & Connection State
  const [shortLivedToken, setShortLivedToken] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [isExchanging, setIsExchanging] = useState(false);
  const [exchangedToken, setExchangedToken] = useState<string | null>(null);
  const [threadsTokenInput, setThreadsTokenInput] = useState("");
  const [isConnectingThreads, setIsConnectingThreads] = useState(false);

  // Facebook State
  const [fbPostText, setFbPostText] = useState("");
  const [fbLink, setFbLink] = useState("");
  const [fbPhotoUrl, setFbPhotoUrl] = useState("");
  const [fbPhotoCaption, setFbPhotoCaption] = useState("");
  const [fbVideoUrl, setFbVideoUrl] = useState("");
  const [fbVideoTitle, setFbVideoTitle] = useState("");
  const [fbVideoDescription, setFbVideoDescription] = useState("");
  const [isUploadingFbMedia, setIsUploadingFbMedia] = useState(false);
  const [fbLiveTitle, setFbLiveTitle] = useState("");
  const [fbLiveDescription, setFbLiveDescription] = useState("");
  const [fbLiveResult, setFbLiveResult] = useState<{
    id: string;
    serverUrl: string;
    streamKey: string;
    secureStreamUrl: string;
    permalinkUrl?: string;
    status: string;
  } | null>(null);
  const [showFbStreamKey, setShowFbStreamKey] = useState(false);
  const [isPostingFb, setIsPostingFb] = useState(false);
  const [fbMode, setFbMode] = useState<"post" | "photo" | "video" | "live">("post");
  const [editingFbPostId, setEditingFbPostId] = useState<string | null>(null);
  const [editingFbMessage, setEditingFbMessage] = useState("");
  const [savingFbEdit, setSavingFbEdit] = useState(false);
  const [fbPageIdInput, setFbPageIdInput] = useState("");
  const [fbPageTokenInput, setFbPageTokenInput] = useState("");
  const [isConnectingFb, setIsConnectingFb] = useState(false);

  // Fetch capabilities & user
  const { data: authData } = useQuery({
    queryKey: ["auth-user"],
    queryFn: async () => {
      const res = await fetch("/api/auth/me");
      return res.json();
    },
    staleTime: 0,
    refetchOnMount: "always",
  });

  const { data: capabilities, refetch: refetchCapabilities } = useQuery({
    queryKey: ["meta-account"],
    queryFn: async () => {
      const res = await fetch("/api/meta/account");
      return res.json();
    },
  });

  const handleConnectThreads = async (tokenOverride?: string) => {
    const token = (tokenOverride ?? threadsTokenInput).trim();
    if (!token) {
      toast.error("Please enter your Threads access token.");
      return;
    }
    setIsConnectingThreads(true);
    try {
      const res = await fetch("/api/meta/channels/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "connect_threads", threadsAccessToken: token }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(`Threads connected${data.threadsUsername ? ` (@${data.threadsUsername})` : ""}!`);
        setThreadsTokenInput("");
        refetchCapabilities();
        refetchThreads();
      } else {
        toast.error(data.error || "Failed to connect Threads.");
      }
    } catch (err: any) {
      toast.error(err.message || "Network error connecting Threads.");
    } finally {
      setIsConnectingThreads(false);
    }
  };

  const handleDisconnectThreads = async () => {
    try {
      const res = await fetch("/api/meta/channels/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "disconnect_threads" }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Threads disconnected from your account.");
        refetchCapabilities();
        refetchThreads();
      } else {
        toast.error(data.error || "Failed to disconnect Threads.");
      }
    } catch {
      toast.error("Network error disconnecting Threads.");
    }
  };

  const handleConnectFacebook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbPageTokenInput.trim()) {
      toast.error("Please enter your Facebook Page Access Token (or User Token with pages permissions).");
      return;
    }
    setIsConnectingFb(true);
    try {
      const res = await fetch("/api/meta/channels/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "connect_facebook",
          pageAccessToken: fbPageTokenInput.trim(),
          pageId: fbPageIdInput.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(`Facebook Page connected${data.pageName ? ` (${data.pageName})` : ""}!`);
        setFbPageTokenInput("");
        setFbPageIdInput("");
        refetchCapabilities();
        refetchFb();
      } else {
        toast.error(data.error || "Failed to connect Facebook Page.");
      }
    } catch (err: any) {
      toast.error(err.message || "Network error connecting Facebook Page.");
    } finally {
      setIsConnectingFb(false);
    }
  };

  const handleDisconnectFacebook = async () => {
    try {
      const res = await fetch("/api/meta/channels/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "disconnect_facebook" }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Facebook Page disconnected from your account.");
        refetchCapabilities();
        refetchFb();
      } else {
        toast.error(data.error || "Failed to disconnect Facebook Page.");
      }
    } catch {
      toast.error("Network error disconnecting Facebook Page.");
    }
  };

  // Fetch Threads Profile & Posts
  const {
    data: threadsData,
    isLoading: isThreadsLoading,
    refetch: refetchThreads,
  } = useQuery({
    queryKey: ["threads-data"],
    queryFn: async () => {
      const profileRes = await fetch("/api/meta/threads?type=profile");
      const postsRes = await fetch("/api/meta/threads?type=posts&limit=6");
      const profile = await profileRes.json();
      const posts = await postsRes.json();
      return { profile: profile.profile, posts: posts.posts || [] };
    },
    enabled: activeTab === "threads",
  });

  // Fetch Facebook Page Profile & Posts
  const {
    data: fbData,
    isLoading: isFbLoading,
    refetch: refetchFb,
  } = useQuery({
    queryKey: ["fb-data"],
    queryFn: async () => {
      const profileRes = await fetch("/api/meta/facebook?type=profile");
      const postsRes = await fetch("/api/meta/facebook?type=posts&limit=6");
      const profile = await profileRes.json();
      const posts = await postsRes.json();
      return { profile: profile.profile, posts: posts.posts || [] };
    },
    enabled: activeTab === "facebook",
  });

  const handlePostThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!threadText.trim()) {
      toast.error("Please enter text for your thread post.");
      return;
    }

    setIsPostingThread(true);
    try {
      const res = await fetch("/api/meta/threads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "publish",
          text: threadText.trim(),
          mediaType: threadImageUrl.trim() ? "IMAGE" : "TEXT",
          imageUrl: threadImageUrl.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Post published to Threads successfully!");
        setThreadText("");
        setThreadImageUrl("");
        refetchThreads();
      } else {
        toast.error(data.error || "Failed to publish to Threads.");
      }
    } catch (err: any) {
      toast.error(err.message || "Network error posting to Threads.");
    } finally {
      setIsPostingThread(false);
    }
  };

  const handleReplyThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyThreadId || !replyText.trim()) return;

    setIsReplying(true);
    try {
      const res = await fetch("/api/meta/threads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reply",
          threadId: replyThreadId,
          text: replyText.trim(),
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Replied to thread successfully!");
        setReplyThreadId(null);
        setReplyText("");
        refetchThreads();
      } else {
        toast.error(data.error || "Failed to reply.");
      }
    } catch (err: any) {
      toast.error(err.message || "Error replying to thread.");
    } finally {
      setIsReplying(false);
    }
  };

  const handleExchangeToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shortLivedToken.trim() || !clientSecret.trim()) {
      toast.error("Short-lived token and Client Secret are required.");
      return;
    }

    setIsExchanging(true);
    setExchangedToken(null);
    try {
      const res = await fetch("/api/meta/threads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "exchange_token",
          shortLivedToken: shortLivedToken.trim(),
          clientSecret: clientSecret.trim(),
        }),
      });

      const data = await res.json();
      if (res.ok && data.accessToken) {
        setExchangedToken(data.accessToken);
        toast.success(`60-Day Token Generated! Valid for ${Math.round(data.expiresIn / 86400)} days.`);
      } else {
        toast.error(data.error || "Failed to exchange token.");
      }
    } catch (err: any) {
      toast.error(err.message || "Network error exchanging token.");
    } finally {
      setIsExchanging(false);
    }
  };

  const handlePostFb = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsPostingFb(true);
    try {
      const payload: any = { action: fbMode };
      if (fbMode === "post") {
        if (!fbPostText.trim()) {
          toast.error("Please enter status update text.");
          setIsPostingFb(false);
          return;
        }
        payload.message = fbPostText.trim();
        if (fbLink.trim()) payload.link = fbLink.trim();
      } else {
        if (!fbPhotoUrl.trim()) {
          toast.error("Please enter a public photo URL.");
          setIsPostingFb(false);
          return;
        }
        payload.photoUrl = fbPhotoUrl.trim();
        if (fbPhotoCaption.trim()) payload.caption = fbPhotoCaption.trim();
      }

      const res = await fetch("/api/meta/facebook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Published to Facebook Page successfully!");
        setFbPostText("");
        setFbLink("");
        setFbPhotoUrl("");
        setFbPhotoCaption("");
        refetchFb();
      } else {
        toast.error(data.error || "Failed to publish to Facebook.");
      }
    } catch (err: any) {
      toast.error(err.message || "Network error publishing to Facebook.");
    } finally {
      setIsPostingFb(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#fafaf9] dark:bg-[#111110] text-[#0f0f0e] dark:text-[#f5f5f3] font-sans">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        <Header
          user={authData?.user}
          accountUsername={capabilities?.username}
          isConnected={capabilities?.connected}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto w-full space-y-8">
          {/* Top Title Banner */}
          <div className="border-b border-[#e4e4e0] dark:border-white/[0.08] pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#fc4c02] bg-[#fc4c02]/10 border border-[#fc4c02]/25 px-2.5 py-0.5 rounded-full flex items-center gap-1.5">
                  <Share2 className="w-3 h-3 text-[#fc4c02]" />
                  Cross-Platform Channels
                </span>
                <span className="text-[11px] text-zinc-500">• Official Threads API & Facebook Page</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-normal tracking-[-0.025em] text-[#0f0f0e] dark:text-white font-headline">
                Channels Studio
              </h1>
            </div>

            {/* Tab Switcher */}
            <div className="flex items-center bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] p-1 rounded-md">
              <button
                onClick={() => setActiveTab("threads")}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                  activeTab === "threads"
                    ? "bg-[#fc4c02] text-white"
                    : "text-[#6b6b66] dark:text-zinc-400 hover:text-[#0f0f0e] dark:hover:text-white"
                }`}
              >
                Threads Studio
              </button>
              <button
                onClick={() => setActiveTab("facebook")}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === "facebook"
                    ? "bg-[#fc4c02] text-white"
                    : "text-[#6b6b66] dark:text-zinc-400 hover:text-[#0f0f0e] dark:hover:text-white"
                }`}
              >
                Facebook Page
              </button>
            </div>
          </div>

          {/* TAB 1: THREADS STUDIO */}
          {activeTab === "threads" && (
            <div className="space-y-6">
              {/* Connect / Status Card */}
              <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#0f0f0e] dark:text-white flex items-center gap-2">
                      <Key className="w-4 h-4 text-[#fc4c02]" />
                      <span>Your Threads Connection</span>
                    </h3>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      {capabilities?.threadsConnected
                        ? `Connected privately to your account${capabilities.threadsUsername ? ` (@${capabilities.threadsUsername})` : ""}.`
                        : "Connect your own Threads access token (encrypted in your account) to publish & reply from your profile."}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={capabilities?.threadsConnected ? "success" : "warning"} className="text-[10px]">
                      {capabilities?.threadsConnected ? "Connected" : "Not Connected"}
                    </Badge>
                    {capabilities?.threadsConnected && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleDisconnectThreads}
                        className="text-xs h-8 border-red-500/20 text-red-400 hover:bg-red-500/10"
                      >
                        Disconnect
                      </Button>
                    )}
                  </div>
                </div>

                {!capabilities?.threadsConnected && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="password"
                      value={threadsTokenInput}
                      onChange={(e) => setThreadsTokenInput(e.target.value)}
                      placeholder="Paste your 60-day Threads Access Token (TH...)..."
                      className="flex-1 bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-lg px-3 py-2 text-xs text-[#0f0f0e] dark:text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#fc4c02]"
                    />
                    <Button
                      type="button"
                      onClick={() => handleConnectThreads()}
                      disabled={isConnectingThreads || !threadsTokenInput.trim()}
                      className="bg-[#fc4c02] hover:bg-[#fc4c02] text-white text-xs font-semibold px-4 h-9"
                    >
                      {isConnectingThreads ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : null}
                      Verify & Save Token
                    </Button>
                  </div>
                )}
              </div>

              {/* Profile Bar */}
              {threadsData?.profile && (
                <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-pink-500 to-yellow-500 flex items-center justify-center font-bold text-white text-base">
                      {threadsData.profile.threads_profile_picture_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={threadsData.profile.threads_profile_picture_url}
                          alt="Threads Profile"
                          className="w-full h-full rounded-full object-cover"
                        />
                      ) : (
                        threadsData.profile.username?.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div>
                      <span className="font-bold text-[#0f0f0e] dark:text-white text-sm block">@{threadsData.profile.username}</span>
                      <p className="text-xs text-zinc-400">{threadsData.profile.threads_biography || "Threads Creator"}</p>
                    </div>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => refetchThreads()}
                    disabled={isThreadsLoading}
                    className="text-xs border-[#e4e4e0] dark:border-white/[0.08]"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isThreadsLoading ? "animate-spin" : ""}`} />
                  </Button>
                </div>
              )}

              {/* Threads Composer */}
              <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-6 space-y-4 shadow-xl">
                <h3 className="text-sm font-bold text-[#0f0f0e] dark:text-white flex items-center gap-2">
                  <Send className="w-4 h-4 text-[#fc4c02]" />
                  Publish New Thread
                </h3>

                <form onSubmit={handlePostThread} className="space-y-3">
                  <textarea
                    rows={4}
                    value={threadText}
                    onChange={(e) => setThreadText(e.target.value)}
                    maxLength={500}
                    placeholder="What's happening? Share thoughts, links, or updates on Threads (up to 500 chars)..."
                    className="w-full bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-4 text-xs text-[#0f0f0e] dark:text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#fc4c02] resize-none"
                  />

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex-1 flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-zinc-500 shrink-0" />
                      <input
                        type="url"
                        value={threadImageUrl}
                        onChange={(e) => setThreadImageUrl(e.target.value)}
                        placeholder="Optional public image URL to attach"
                        className="w-full bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-xl px-3 py-1.5 text-xs text-[#0f0f0e] dark:text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#fc4c02]"
                      />
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3">
                      <span className="text-[11px] text-zinc-500">{500 - threadText.length} left</span>
                      <Button
                        type="submit"
                        disabled={isPostingThread || !threadText.trim()}
                        className="primary-gradient-bg text-white text-xs px-5 py-2 rounded-xl shadow-lg shadow-[#fc4c02]/20 font-semibold"
                      >
                        {isPostingThread ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <Send className="w-3.5 h-3.5 mr-1.5" />}
                        Post to Threads
                      </Button>
                    </div>
                  </div>
                </form>
              </div>

              {/* Recent Threads Feed */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-[#0f0f0e] dark:text-white flex items-center gap-2">
                  <MessageCircle className="w-4 h-4 text-purple-400" />
                  Recent Published Threads
                </h3>

                <div className="space-y-3">
                  {threadsData?.posts?.map((p: any) => (
                    <div
                      key={p.id}
                      className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-4 space-y-3"
                    >
                      <p className="text-xs text-[#3a3a37] dark:text-zinc-200 whitespace-pre-wrap">{p.text}</p>

                      <div className="flex items-center justify-between pt-2 border-t border-white/[0.04] text-[11px] text-zinc-400">
                        <span className="text-zinc-500">
                          {new Date(p.timestamp).toLocaleDateString([], {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>

                        <div className="flex items-center gap-2">
                          {p.permalink && (
                            <a
                              href={p.permalink}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[#fc4c02] hover:underline"
                            >
                              <span>View</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setReplyThreadId(p.id)}
                            className="text-[11px] text-[#3a3a37] dark:text-zinc-300 hover:text-white h-7 px-2"
                          >
                            Reply
                          </Button>
                        </div>
                      </div>

                      {/* Reply Box if selected */}
                      {replyThreadId === p.id && (
                        <form onSubmit={handleReplyThread} className="pt-2 flex items-center gap-2">
                          <input
                            type="text"
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            placeholder="Write a reply to this thread..."
                            className="flex-1 bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-xl px-3 py-1.5 text-xs text-[#0f0f0e] dark:text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#fc4c02]"
                          />
                          <Button
                            type="submit"
                            disabled={isReplying}
                            size="sm"
                            className="bg-purple-600 hover:bg-purple-500 text-white text-xs px-3"
                          >
                            {isReplying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Send"}
                          </Button>
                          <button
                            type="button"
                            onClick={() => setReplyThreadId(null)}
                            className="text-xs text-zinc-500 hover:text-white px-1"
                          >
                            Cancel
                          </button>
                        </form>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* 60-Day Threads Token Exchanger Tool */}
              <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-6 space-y-4">
                <div className="flex items-center gap-2 border-b border-[#e4e4e0] dark:border-white/[0.08] pb-3">
                  <Key className="w-4 h-4 text-amber-400" />
                  <span className="text-sm font-bold text-[#0f0f0e] dark:text-white">60-Day Threads Token Generator</span>
                </div>
                <p className="text-xs text-zinc-400">
                  Exchange a short-lived Threads user token into an official 60-day long-lived token.
                </p>

                <form onSubmit={handleExchangeToken} className="space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="password"
                      value={shortLivedToken}
                      onChange={(e) => setShortLivedToken(e.target.value)}
                      placeholder="Short-Lived Threads Token (TH...)"
                      className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-xl px-3.5 py-2 text-[#0f0f0e] dark:text-white placeholder:text-zinc-500"
                    />
                    <input
                      type="password"
                      value={clientSecret}
                      onChange={(e) => setClientSecret(e.target.value)}
                      placeholder="Threads App Client Secret"
                      className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-xl px-3.5 py-2 text-[#0f0f0e] dark:text-white placeholder:text-zinc-500"
                    />
                  </div>

                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      disabled={isExchanging}
                      className="bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs px-4 py-2 rounded-xl"
                    >
                      {isExchanging ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <Key className="w-3.5 h-3.5 mr-1.5" />}
                      Generate 60-Day Token
                    </Button>
                  </div>
                </form>

                {exchangedToken && (
                  <div className="p-3 bg-[#fafaf9] dark:bg-[#111110] rounded-xl border border-emerald-500/30 text-xs space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-emerald-400 font-semibold flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" /> 60-Day Token Ready:
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        disabled={isConnectingThreads}
                        onClick={() => handleConnectThreads(exchangedToken)}
                        className="h-7 px-3 text-[11px] bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                      >
                        {isConnectingThreads ? "Connecting..." : "Save & Connect to My Account"}
                      </Button>
                    </div>
                    <p className="font-mono text-[10px] text-[#3a3a37] dark:text-zinc-300 break-all bg-black/60 p-2 rounded border border-white/[0.06]">
                      {exchangedToken}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: FACEBOOK PAGE STUDIO */}
          {activeTab === "facebook" && (
            <div className="space-y-6">
              {/* Connect / Status Card */}
              <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#0f0f0e] dark:text-white flex items-center gap-2">
                      <Key className="w-4 h-4 text-blue-400" />
                      <span>Your Facebook Page Connection</span>
                    </h3>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      {capabilities?.facebookConnected
                        ? `Connected privately to${capabilities.facebookPageName ? ` "${capabilities.facebookPageName}"` : " your Facebook Page"}.`
                        : "Connect via Facebook Login OAuth or paste your own Facebook Page Access Token (encrypted in your account)."}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={capabilities?.facebookConnected ? "success" : "warning"} className="text-[10px]">
                      {capabilities?.facebookConnected ? "Connected" : "Not Connected"}
                    </Badge>
                    {capabilities?.facebookConnected && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleDisconnectFacebook}
                        className="text-xs h-8 border-red-500/20 text-red-400 hover:bg-red-500/10"
                      >
                        Disconnect
                      </Button>
                    )}
                  </div>
                </div>

                {!capabilities?.facebookConnected && (
                  <form onSubmit={handleConnectFacebook} className="space-y-2.5 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={fbPageIdInput}
                        onChange={(e) => setFbPageIdInput(e.target.value)}
                        placeholder="Optional Page ID (auto-detected if omitted)"
                        className="bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-lg px-3 py-2 text-xs text-[#0f0f0e] dark:text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500"
                      />
                      <input
                        type="password"
                        value={fbPageTokenInput}
                        onChange={(e) => setFbPageTokenInput(e.target.value)}
                        placeholder="Facebook Page / User Access Token..."
                        className="sm:col-span-2 bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-lg px-3 py-2 text-xs text-[#0f0f0e] dark:text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div className="flex flex-wrap justify-between items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          window.location.href = "/api/meta/oauth/start?provider=facebook&next=channels&rerequest=1";
                        }}
                        className="text-xs h-9 border-zinc-700 text-[#3a3a37] dark:text-zinc-200 hover:bg-zinc-800"
                      >
                        Or Connect via Facebook OAuth
                      </Button>
                      <Button
                        type="submit"
                        disabled={isConnectingFb || !fbPageTokenInput.trim()}
                        className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-4 h-9"
                      >
                        {isConnectingFb ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : null}
                        Verify & Save Page
                      </Button>
                    </div>
                    {oauthAlert?.type === "error" && (
                      <div className="p-3 rounded-lg border border-red-500/30 bg-red-500/10 text-xs text-red-700 dark:text-red-300 space-y-2">
                        <p>{oauthAlert.text}</p>
                        <button
                          type="button"
                          onClick={() => {
                            window.location.href = "/api/meta/oauth/start?provider=facebook&next=channels&rerequest=1";
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#fc4c02] hover:bg-[#e04300] text-white font-medium cursor-pointer"
                        >
                          Re-select Facebook Pages
                        </button>
                      </div>
                    )}
                    {oauthAlert?.type === "success" && (
                      <div className="p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300">
                        {oauthAlert.text}
                      </div>
                    )}
                  </form>
                )}
              </div>

              {/* Facebook Profile Bar + Live Engagement KPIs */}
              {fbData?.profile && (() => {
                const fbPosts: any[] = Array.isArray(fbData?.posts) ? fbData.posts : [];
                const totalReactions = fbPosts.reduce((s, p) => s + Number(p?.reactions?.summary?.total_count || 0), 0);
                const totalComments = fbPosts.reduce((s, p) => s + Number(p?.comments?.summary?.total_count || 0), 0);
                const totalShares = fbPosts.reduce((s, p) => s + Number(p?.shares?.count || 0), 0);
                return (
                  <div className="space-y-3">
                    <div className="bg-white dark:bg-[#181816] border border-blue-500/25 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5">
                        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-600 to-blue-400 text-white font-bold text-lg flex items-center justify-center shrink-0">
                          {(fbData.profile.name || "F").slice(0, 1).toUpperCase()}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#0f0f0e] dark:text-white text-base">{fbData.profile.name}</span>
                            <Badge variant="success" className="text-[10px] font-mono">Live</Badge>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                            {fbData.profile.category && <span>{fbData.profile.category}</span>}
                            {fbData.profile.link && (
                              <a href={fbData.profile.link} target="_blank" rel="noreferrer" className="text-blue-500 hover:underline inline-flex items-center gap-1">
                                Open Page <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => refetchFb()}
                        disabled={isFbLoading}
                        className="text-xs border-[#e4e4e0] dark:border-white/[0.08] gap-1.5 self-start sm:self-auto"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isFbLoading ? "animate-spin" : ""}`} />
                        <span>Refresh</span>
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { label: "Followers", value: fbData.profile.followers_count || fbData.profile.fan_count || 0, color: "text-blue-500" },
                        { label: "Reactions", value: totalReactions, color: "text-[#fc4c02]" },
                        { label: "Comments", value: totalComments, color: "text-emerald-500" },
                        { label: "Shares", value: totalShares, color: "text-purple-500" },
                      ].map((kpi) => (
                        <div key={kpi.label} className="p-3.5 rounded-xl bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623]">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 block">{kpi.label}</span>
                          <span className={`text-xl font-mono font-semibold mt-0.5 block ${kpi.color}`}>
                            {Number(kpi.value).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* 2-Column Facebook Studio: Composer + Live Feed Preview */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Facebook Composer */}
              <div className="lg:col-span-7 bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e4e0] dark:border-white/[0.08] pb-3">
                  <h3 className="text-sm font-bold text-[#0f0f0e] dark:text-white flex items-center gap-2">
                    <Send className="w-4 h-4 text-blue-500" />
                    Publish to Facebook Page
                  </h3>

                  <div className="flex items-center bg-[#f2f2f0] dark:bg-[#111110] p-1 rounded-xl text-xs gap-1">
                    <button
                      type="button"
                      onClick={() => setFbMode("post")}
                      className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${fbMode === "post" ? "bg-blue-600 text-white font-semibold" : "text-zinc-500 dark:text-zinc-400"}`}
                    >
                      Status / Link
                    </button>
                    <button
                      type="button"
                      onClick={() => setFbMode("photo")}
                      className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${fbMode === "photo" ? "bg-blue-600 text-white font-semibold" : "text-zinc-500 dark:text-zinc-400"}`}
                    >
                      Photo
                    </button>
                    <button
                      type="button"
                      onClick={() => setFbMode("video")}
                      className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${fbMode === "video" ? "bg-blue-600 text-white font-semibold" : "text-zinc-500 dark:text-zinc-400"}`}
                    >
                      Video
                    </button>
                    <button
                      type="button"
                      onClick={() => setFbMode("live")}
                      className={`px-3 py-1 rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1 ${fbMode === "live" ? "bg-red-600 text-white font-semibold" : "text-red-500 dark:text-red-400"}`}
                    >
                      <Radio className="w-3 h-3" />
                      <span>Go Live</span>
                    </button>
                  </div>
                </div>

                <form
                  onSubmit={async (e) => {
                    if (fbMode === "live") {
                      e.preventDefault();
                      setIsPostingFb(true);
                      try {
                        const res = await fetch("/api/meta/facebook", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            action: "live_create",
                            title: fbLiveTitle.trim() || undefined,
                            description: fbLiveDescription.trim() || undefined,
                            status: "LIVE_NOW",
                          }),
                        });
                        const data = await res.json();
                        if (!res.ok || !data.id) {
                          toast.error(data.error || "Failed to create Facebook Live broadcast.");
                          return;
                        }
                        setFbLiveResult(data);
                        setShowFbStreamKey(false);
                        toast.success("Facebook Live created! Copy the RTMPS URL & Stream Key into OBS.");
                      } finally {
                        setIsPostingFb(false);
                      }
                      return;
                    }
                    if (fbMode === "video") {
                      e.preventDefault();
                      if (!fbVideoUrl.trim()) {
                        toast.error("Please enter a public HTTPS video URL.");
                        return;
                      }
                      setIsPostingFb(true);
                      try {
                        const res = await fetch("/api/meta/facebook", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            action: "video",
                            videoUrl: fbVideoUrl.trim(),
                            title: fbVideoTitle.trim() || undefined,
                            description: fbVideoDescription.trim() || undefined,
                          }),
                        });
                        const data = await res.json();
                        if (!res.ok) {
                          toast.error(data.error || "Failed to publish video.");
                          return;
                        }
                        toast.success("Facebook video published!");
                        setFbVideoUrl("");
                        setFbVideoTitle("");
                        setFbVideoDescription("");
                        refetchFb();
                      } finally {
                        setIsPostingFb(false);
                      }
                      return;
                    }
                    return handlePostFb(e);
                  }}
                  className="space-y-3"
                >
                  {fbMode === "post" ? (
                    <>
                      <textarea
                        rows={4}
                        value={fbPostText}
                        onChange={(e) => setFbPostText(e.target.value)}
                        placeholder="Write an announcement or post for your Facebook Page..."
                        className="w-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-4 text-xs text-[#0f0f0e] dark:text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500 resize-none"
                      />
                      <input
                        type="url"
                        value={fbLink}
                        onChange={(e) => setFbLink(e.target.value)}
                        placeholder="Optional web link to attach to post"
                        className="w-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-xl px-3 py-2 text-xs text-[#0f0f0e] dark:text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500"
                      />
                    </>
                  ) : fbMode === "photo" ? (
                    <>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="url"
                          value={fbPhotoUrl}
                          onChange={(e) => setFbPhotoUrl(e.target.value)}
                          placeholder="Paste HTTPS photo URL or upload →"
                          className="flex-1 bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-xl px-3 py-2 text-xs text-[#0f0f0e] dark:text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500"
                        />
                        <label className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-500/40 bg-blue-500/10 text-blue-500 hover:bg-blue-500/20 text-xs font-medium cursor-pointer shrink-0 transition-colors ${isUploadingFbMedia ? "opacity-60 pointer-events-none" : ""}`}>
                          {isUploadingFbMedia ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                          <span>{isUploadingFbMedia ? "Uploading..." : "Upload Photo"}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = "";
                              if (!file) return;
                              setIsUploadingFbMedia(true);
                              try {
                                const uploaded = await uploadMediaDirect(file);
                                setFbPhotoUrl(uploaded.secureUrl);
                                toast.success("Photo uploaded & ready to publish!");
                              } catch (err: any) {
                                toast.error(err?.message || "Photo upload failed.");
                              } finally {
                                setIsUploadingFbMedia(false);
                              }
                            }}
                          />
                        </label>
                      </div>
                      <textarea
                        rows={3}
                        value={fbPhotoCaption}
                        onChange={(e) => setFbPhotoCaption(e.target.value)}
                        placeholder="Write a photo caption..."
                        className="w-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-4 text-xs text-[#0f0f0e] dark:text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500 resize-none"
                      />
                    </>
                  ) : fbMode === "live" ? (
                    <div className="space-y-3">
                      <input
                        type="text"
                        value={fbLiveTitle}
                        onChange={(e) => setFbLiveTitle(e.target.value)}
                        placeholder="Live stream title (e.g. Q&A Session)"
                        className="w-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-xl px-3 py-2 text-xs text-[#0f0f0e] dark:text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
                      />
                      <textarea
                        rows={3}
                        value={fbLiveDescription}
                        onChange={(e) => setFbLiveDescription(e.target.value)}
                        placeholder="Live stream description..."
                        className="w-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-3.5 text-xs text-[#0f0f0e] dark:text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500 resize-none"
                      />
                      {fbLiveResult && (
                        <div className="p-3.5 rounded-xl bg-red-500/5 border border-red-500/30 space-y-2.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-red-500 inline-flex items-center gap-1.5">
                              <Radio className="w-3.5 h-3.5 animate-pulse" />
                              Live Session Ready ({fbLiveResult.status})
                            </span>
                            <div className="flex items-center gap-2">
                              {fbLiveResult.permalinkUrl && (
                                <a
                                  href={fbLiveResult.permalinkUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-blue-500 hover:underline inline-flex items-center gap-1 text-[11px]"
                                >
                                  Watch <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await fetch("/api/meta/facebook", {
                                    method: "POST",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({
                                      action: "live_end",
                                      liveVideoId: fbLiveResult.id,
                                    }),
                                  });
                                  const data = await res.json();
                                  if (!res.ok) {
                                    toast.error(data.error || "Could not end live broadcast.");
                                    return;
                                  }
                                  setFbLiveResult(null);
                                  toast.success("Facebook Live broadcast ended!");
                                }}
                                className="px-2.5 py-1 rounded bg-red-600 hover:bg-red-500 text-white text-[11px] font-medium cursor-pointer"
                              >
                                End Live
                              </button>
                            </div>
                          </div>
                          <div className="space-y-1">
                            <span className="text-[10px] font-mono text-zinc-500 uppercase">RTMPS Server URL (paste in OBS)</span>
                            <div className="flex gap-1.5">
                              <code className="flex-1 p-2 rounded bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] font-mono text-[11px] break-all">
                                {fbLiveResult.serverUrl}
                              </code>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(fbLiveResult.serverUrl);
                                  toast.success("Server URL copied!");
                                }}
                                className="px-2.5 rounded bg-zinc-200 dark:bg-[#262623] hover:opacity-80 cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          {fbLiveResult.streamKey && (
                            <div className="space-y-1">
                              <span className="text-[10px] font-mono text-zinc-500 uppercase">Stream Key (keep secret!)</span>
                              <div className="flex gap-1.5">
                                <code className="flex-1 p-2 rounded bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] font-mono text-[11px] break-all">
                                  {showFbStreamKey ? fbLiveResult.streamKey : "••••••••••••••••••••••••"}
                                </code>
                                <button
                                  type="button"
                                  onClick={() => setShowFbStreamKey((v) => !v)}
                                  className="px-2.5 rounded bg-zinc-200 dark:bg-[#262623] hover:opacity-80 text-[11px] cursor-pointer"
                                >
                                  {showFbStreamKey ? "Hide" : "Show"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText(fbLiveResult.streamKey);
                                    toast.success("Stream Key copied!");
                                  }}
                                  className="px-2.5 rounded bg-zinc-200 dark:bg-[#262623] hover:opacity-80 cursor-pointer"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="url"
                          value={fbVideoUrl}
                          onChange={(e) => setFbVideoUrl(e.target.value)}
                          placeholder="Paste HTTPS .mp4 URL or upload →"
                          className="flex-1 bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-xl px-3 py-2 text-xs text-[#0f0f0e] dark:text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500"
                        />
                        <label className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-500/40 bg-blue-500/10 text-blue-500 hover:bg-blue-500/20 text-xs font-medium cursor-pointer shrink-0 transition-colors ${isUploadingFbMedia ? "opacity-60 pointer-events-none" : ""}`}>
                          {isUploadingFbMedia ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                          <span>{isUploadingFbMedia ? "Uploading..." : "Upload Video"}</span>
                          <input
                            type="file"
                            accept="video/mp4,video/quicktime,video/webm,video/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = "";
                              if (!file) return;
                              setIsUploadingFbMedia(true);
                              try {
                                const uploaded = await uploadMediaDirect(file);
                                setFbVideoUrl(uploaded.secureUrl);
                                toast.success("Video uploaded & ready to publish!");
                              } catch (err: any) {
                                toast.error(err?.message || "Video upload failed.");
                              } finally {
                                setIsUploadingFbMedia(false);
                              }
                            }}
                          />
                        </label>
                      </div>
                      <input
                        type="text"
                        value={fbVideoTitle}
                        onChange={(e) => setFbVideoTitle(e.target.value)}
                        placeholder="Video title (optional)"
                        className="w-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-xl px-3 py-2 text-xs text-[#0f0f0e] dark:text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500"
                      />
                      <textarea
                        rows={3}
                        value={fbVideoDescription}
                        onChange={(e) => setFbVideoDescription(e.target.value)}
                        placeholder="Video description..."
                        className="w-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-4 text-xs text-[#0f0f0e] dark:text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500 resize-none"
                      />
                    </>
                  )}

                  {/* Quick Hashtag Chips */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {["#trending", "#viral", "#creator", "#reels", "#explore", "#motivation"].map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          if (fbMode === "post") setFbPostText((prev) => `${prev ? prev + " " : ""}${tag}`);
                          else if (fbMode === "photo") setFbPhotoCaption((prev) => `${prev ? prev + " " : ""}${tag}`);
                          else setFbVideoDescription((prev) => `${prev ? prev + " " : ""}${tag}`);
                        }}
                        className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-[#f2f2f0] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-zinc-600 dark:text-zinc-400 hover:border-blue-500 hover:text-blue-500 transition-colors cursor-pointer"
                      >
                        {tag}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <span className="text-[11px] font-mono text-zinc-500">
                      {(fbMode === "post" ? fbPostText : fbMode === "photo" ? fbPhotoCaption : fbVideoDescription).length} chars
                    </span>
                    <Button
                      type="submit"
                      disabled={isPostingFb}
                      className={`${fbMode === "live" ? "bg-red-600 hover:bg-red-500 shadow-red-500/20" : "bg-blue-600 hover:bg-blue-500 shadow-blue-500/20"} text-white text-xs px-5 py-2 rounded-xl shadow-lg font-semibold`}
                    >
                      {isPostingFb ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : fbMode === "live" ? <Radio className="w-3.5 h-3.5 mr-1.5" /> : <Send className="w-3.5 h-3.5 mr-1.5" />}
                      {fbMode === "live" ? "Create Live Broadcast" : "Publish to Facebook"}
                    </Button>
                  </div>
                </form>
              </div>

              {/* Live Facebook Feed Preview Card */}
              <div className="lg:col-span-5 bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[#e4e4e0] dark:border-[#262623] flex items-center justify-between text-[11px] font-mono text-zinc-500">
                  <span>LIVE FEED PREVIEW</span>
                  <span className="text-blue-500">{fbMode.toUpperCase()}</span>
                </div>
                <div className="p-4 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-600 to-blue-400 text-white font-bold text-sm flex items-center justify-center shrink-0">
                      {(fbData?.profile?.name || capabilities?.facebookPageName || "P").slice(0, 1).toUpperCase()}
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-[#0f0f0e] dark:text-white block leading-tight">
                        {fbData?.profile?.name || capabilities?.facebookPageName || "Your Facebook Page"}
                      </span>
                      <span className="text-[10px] text-zinc-500">Just now · Public</span>
                    </div>
                  </div>

                  <p className="text-xs text-[#3a3a37] dark:text-zinc-200 whitespace-pre-wrap leading-relaxed min-h-[36px]">
                    {(fbMode === "post"
                      ? fbPostText
                      : fbMode === "photo"
                      ? fbPhotoCaption
                      : fbVideoDescription) || "Your Facebook post preview will appear here as you type..."}
                  </p>

                  {fbMode === "post" && fbLink.trim() && (
                    <div className="p-3 rounded-lg bg-[#f2f2f0] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-[11px]">
                      <span className="font-mono text-zinc-500 block truncate">{fbLink}</span>
                      <span className="font-semibold text-[#0f0f0e] dark:text-white">Attached Link Card</span>
                    </div>
                  )}

                  {fbMode === "photo" && fbPhotoUrl.trim() && (
                    <img
                      src={fbPhotoUrl}
                      alt="Facebook preview"
                      className="w-full max-h-56 object-cover rounded-lg border border-[#e4e4e0] dark:border-[#262623]"
                    />
                  )}

                  {fbMode === "live" && (
                    <div className="p-6 rounded-lg bg-[#111110] border border-red-500/30 text-center space-y-2">
                      <Radio className={`w-7 h-7 text-red-500 mx-auto ${fbLiveResult ? "animate-pulse" : ""}`} />
                      <span className="text-xs text-white font-semibold block">
                        {fbLiveTitle || "Facebook Live Broadcast"}
                      </span>
                      <span className="text-[11px] text-zinc-400 block">
                        {fbLiveResult
                          ? "Stream ready — paste Server URL & Stream Key in OBS / StreamYard / Prism Live."
                          : "Click 'Create Live Broadcast' to get your private RTMPS Server URL & Stream Key."}
                      </span>
                    </div>
                  )}

                  {fbMode === "video" && (
                    fbVideoUrl.trim() ? (
                      <video
                        src={fbVideoUrl}
                        controls
                        className="w-full max-h-56 rounded-lg border border-[#e4e4e0] dark:border-[#262623] bg-black"
                      />
                    ) : (
                      <div className="p-6 rounded-lg bg-[#111110] border border-[#262623] text-center space-y-1">
                        <Video className="w-7 h-7 text-blue-400 mx-auto" />
                        <span className="text-xs text-white font-medium block">
                          {fbVideoTitle || "Facebook Video Preview"}
                        </span>
                        <span className="text-[10px] font-mono text-zinc-400 truncate block">
                          Upload a video or paste an HTTPS .mp4 URL
                        </span>
                      </div>
                    )
                  )}

                  <div className="pt-2.5 border-t border-[#e4e4e0] dark:border-[#262623] flex items-center justify-around text-[11px] text-zinc-500 font-medium">
                    <span className="inline-flex items-center gap-1"><ThumbsUp className="w-3.5 h-3.5" /> Like</span>
                    <span className="inline-flex items-center gap-1"><MessageCircle className="w-3.5 h-3.5" /> Comment</span>
                    <span className="inline-flex items-center gap-1"><Repeat className="w-3.5 h-3.5" /> Share</span>
                  </div>
                </div>
              </div>
              </div>

              {/* Recent Facebook Posts */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-[#0f0f0e] dark:text-white flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-blue-400" />
                  Recent Facebook Page Posts
                </h3>

                <div className="space-y-3">
                  {fbData?.posts?.map((p: any) => (
                    <div
                      key={p.id}
                      className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-4 space-y-3"
                    >
                      <div className="flex gap-3">
                        {p.full_picture && (
                          <img
                            src={p.full_picture}
                            alt="Facebook post"
                            className="w-16 h-16 rounded-lg object-cover border border-[#e4e4e0] dark:border-[#262623] shrink-0"
                          />
                        )}
                        <div className="min-w-0 flex-1 space-y-1.5">
                          {editingFbPostId === p.id ? (
                            <div className="space-y-2">
                              <textarea
                                rows={3}
                                value={editingFbMessage}
                                onChange={(e) => setEditingFbMessage(e.target.value)}
                                className="w-full bg-[#fafaf9] dark:bg-[#111110] border border-blue-500 rounded-lg p-2.5 text-xs text-[#0f0f0e] dark:text-white outline-none"
                              />
                              <div className="flex gap-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={savingFbEdit}
                                  onClick={async () => {
                                    setSavingFbEdit(true);
                                    try {
                                      const res = await fetch("/api/meta/facebook", {
                                        method: "POST",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({
                                          action: "edit",
                                          postId: p.id,
                                          message: editingFbMessage,
                                        }),
                                      });
                                      const data = await res.json();
                                      if (!res.ok) {
                                        toast.error(data.error || "Could not edit post.");
                                        return;
                                      }
                                      toast.success("Facebook post updated!");
                                      setEditingFbPostId(null);
                                      refetchFb();
                                    } finally {
                                      setSavingFbEdit(false);
                                    }
                                  }}
                                  className="h-7 px-3 text-[11px] bg-blue-600 hover:bg-blue-500 text-white"
                                >
                                  {savingFbEdit ? "Saving..." : "Save"}
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setEditingFbPostId(null)}
                                  className="h-7 px-3 text-[11px]"
                                >
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <p className="text-xs text-[#3a3a37] dark:text-zinc-200 whitespace-pre-wrap">
                              {p.message || "Photo / Media Post"}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-500 font-mono">
                            <span className="inline-flex items-center gap-1">
                              <ThumbsUp className="w-3 h-3" /> {p.reactions?.summary?.total_count || 0}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MessageCircle className="w-3 h-3" /> {p.comments?.summary?.total_count || 0}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Repeat className="w-3 h-3" /> {p.shares?.count || 0}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 pt-2 border-t border-[#e4e4e0] dark:border-white/[0.06]">
                        <span>{new Date(p.created_time).toLocaleDateString()}</span>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingFbPostId(p.id);
                              setEditingFbMessage(p.message || "");
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#e4e4e0] dark:border-[#262623] hover:border-blue-500 text-[#3a3a37] dark:text-zinc-300 cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await fetch("/api/meta/facebook", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  action: "ai_disclosure",
                                  postId: p.id,
                                  isAiGenerated: true,
                                }),
                              });
                              const data = await res.json();
                              if (!res.ok) {
                                toast.error(data.error || "Could not update AI label.");
                                return;
                              }
                              toast.success("AI-generated disclosure flag applied (v27.0)!");
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#e4e4e0] dark:border-[#262623] hover:border-[#fc4c02] text-[#3a3a37] dark:text-zinc-300 cursor-pointer"
                          >
                            <Sparkles className="w-3 h-3 text-[#fc4c02]" /> Mark AI
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await fetch("/api/meta/facebook", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ action: "delete", postId: p.id }),
                              });
                              const data = await res.json();
                              if (!res.ok) {
                                toast.error(data.error || "Could not delete post.");
                                return;
                              }
                              toast.success("Facebook post deleted!");
                              refetchFb();
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-red-500/25 text-red-400 hover:bg-red-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" /> Delete
                          </button>
                          {p.permalink_url && (
                            <a
                              href={p.permalink_url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-blue-400 hover:underline inline-flex items-center gap-1 ml-1"
                            >
                              <span>Open</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      <MobileNav />
    </div>
  );
}
