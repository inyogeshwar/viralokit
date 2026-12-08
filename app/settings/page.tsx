"use client";

import React, { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Settings,
  Instagram,
  Sparkles,
  User,
  ShieldCheck,
  RefreshCw,
  LogOut,
  Palette,
  Check,
  Key,
  Eye,
  EyeOff,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Header } from "@/components/layout/header";
import { CapabilityBadges } from "@/components/instagram/capability-badges";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function SettingsPage() {
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [isTestingKey, setIsTestingKey] = useState(false);
  const [keyTestedStatus, setKeyTestedStatus] = useState<"idle" | "valid" | "invalid">("idle");
  const [selectedModel, setSelectedModel] = useState("gemini-4-hydrogen");
  const [creatorTheme, setCreatorTheme] = useState("Creator Content, Product Storytelling & Reels");
  const [isRefreshingToken, setIsRefreshingToken] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedKey = localStorage.getItem("viralokit_gemini_api_key");
      if (savedKey) setGeminiApiKey(savedKey);

      const savedTheme = localStorage.getItem("viralokit_creator_theme");
      if (savedTheme) setCreatorTheme(savedTheme);

      const savedModel = localStorage.getItem("viralokit_gemini_model");
      if (savedModel && !["gemini-1.5-flash", "openrouter/free"].includes(savedModel)) {
        setSelectedModel(savedModel);
      } else {
        setSelectedModel("gemini-4-hydrogen");
        localStorage.setItem("viralokit_gemini_model", "gemini-4-hydrogen");
      }

      const params = new URLSearchParams(window.location.search);
      const oauthErr = params.get("error");
      const oauthSuccess = params.get("success");
      if (oauthErr) {
        toast.error(oauthErr);
      } else if (oauthSuccess) {
        toast.success(oauthSuccess);
      }
    }
  }, []);

  // 1. Fetch system & user status
  const { data: authData } = useQuery({
    queryKey: ["auth-me"],
    queryFn: async () => {
      const res = await fetch("/api/auth/me");
      return res.json();
    },
  });

  // 2. Fetch Instagram capabilities
  const {
    data: capabilities,
    isLoading: isCapLoading,
    refetch: refetchCap,
  } = useQuery({
    queryKey: ["meta-account"],
    queryFn: async () => {
      const res = await fetch("/api/meta/account");
      return res.json();
    },
  });

  // 3. Fetch Gemini Models
  const { data: modelsData } = useQuery({
    queryKey: ["ai-models"],
    queryFn: async () => {
      const res = await fetch("/api/ai/models");
      return res.json();
    },
  });

  const handleTestKey = async () => {
    const key = geminiApiKey.trim();
    if (!key) {
      toast.error("Please enter a Google Gemini API key first.");
      return;
    }

    setIsTestingKey(true);
    setKeyTestedStatus("idle");
    try {
      const res = await fetch("/api/ai/test-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: key }),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setKeyTestedStatus("valid");
        toast.success(data.message || "Gemini API key is 100% active and working!");
      } else {
        setKeyTestedStatus("invalid");
        toast.error(data.error || "Invalid Gemini API key. Please verify at Google AI Studio.");
      }
    } catch {
      setKeyTestedStatus("invalid");
      toast.error("Network error testing Gemini API key.");
    } finally {
      setIsTestingKey(false);
    }
  };

  const syncGeminiKeyToAccount = async (key: string) => {
    if (!capabilities?.connected) return false;
    try {
      const res = await fetch("/api/meta/channels/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_gemini_key", apiKey: key }),
      });
      if (res.ok) {
        refetchCap();
        return true;
      }
    } catch {
      // Browser storage still preserves the key for interactive AI calls
    }
    return false;
  };

  const handleSaveGeminiKey = async () => {
    if (typeof window !== "undefined") {
      const trimmed = geminiApiKey.trim();
      if (trimmed) {
        localStorage.setItem("viralokit_gemini_api_key", trimmed);
        const synced = await syncGeminiKeyToAccount(trimmed);
        toast.success(
          synced
            ? "Gemini API key saved to browser + encrypted on your account for 24/7 Auto-Reply!"
            : "Google Gemini API key saved! Used for all your captions & image audits."
        );
      } else {
        localStorage.removeItem("viralokit_gemini_api_key");
        await syncGeminiKeyToAccount("");
        toast.info("Gemini API key cleared.");
      }
    }
  };

  const handleRefreshToken = async () => {
    setIsRefreshingToken(true);
    try {
      const res = await fetch("/api/meta/refresh-token", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        toast.success(data.data.message || "Token refreshed successfully!");
        refetchCap();
      } else {
        toast.error(data.error?.message || "Failed to refresh token");
      }
    } catch (err: any) {
      toast.error(err.message || "Network error refreshing token");
    } finally {
      setIsRefreshingToken(false);
    }
  };

  const handleDisconnect = async () => {
    if (!confirm("Are you sure you want to disconnect your Instagram account? You will need to reconnect it to publish again.")) return;
    try {
      const res = await fetch("/api/meta/oauth/disconnect", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        toast.success("Account disconnected successfully");
        refetchCap();
      } else {
        toast.error(data.error || "Failed to disconnect");
      }
    } catch {
      toast.error("Network error disconnecting account");
    }
  };

  const handleConnect = () => {
    window.location.href = "/api/meta/oauth/start";
  };

  const handleSavePreferences = () => {
    if (typeof window !== "undefined") {
      localStorage.setItem("viralokit_creator_theme", creatorTheme);
      localStorage.setItem("viralokit_gemini_model", selectedModel);
      if (geminiApiKey.trim()) {
        localStorage.setItem("viralokit_gemini_api_key", geminiApiKey.trim());
      }
    }
    toast.success("All creator preferences & Gemini settings saved!");
  };

  return (
    <div className="flex min-h-screen bg-[#fafaf9] dark:bg-[#111110] text-[#0f0f0e] dark:text-[#f5f5f3] font-sans overflow-x-hidden">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        <Header
          user={authData?.user}
          accountUsername={capabilities?.username}
          isConnected={capabilities?.connected}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto w-full space-y-6">
          <div className="border-b border-[#e4e4e0] dark:border-[#262623] pb-5">
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#fc4c02]">
                Workspace Settings
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-normal tracking-[-0.025em] text-[#0f0f0e] dark:text-white font-headline">
              Settings &amp; Connections
            </h1>
            <p className="text-xs sm:text-sm text-[#6b6b66] dark:text-[#8e8e88] mt-1">
              Manage your Instagram connection, personal Google Gemini key, and default creator style.
            </p>
          </div>

          {/* BYOK: Google Gemini API Key Card */}
          <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-[14px] p-5 sm:p-7 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#e4e4e0] dark:border-[#262623]">
              <div className="space-y-1">
                <h3 className="text-base font-medium flex items-center gap-2 text-[#0f0f0e] dark:text-white font-headline">
                  <Key className="w-5 h-5 text-[#fc4c02]" />
                  <span>Google Gemini API Key (Bring Your Own Key)</span>
                </h3>
                <p className="text-xs text-[#6b6b66] dark:text-[#8e8e88]">
                  Enter your free Gemini API key from Google AI Studio for captions, audits, and auto-replies.
                </p>
              </div>
              <Badge
                variant={geminiApiKey.trim() ? "success" : "warning"}
                className="text-[10px] py-1 px-3 self-start sm:self-auto"
              >
                {geminiApiKey.trim() ? "Key Saved (Active)" : "Free Key Needed"}
              </Badge>
            </div>

            <div className="space-y-4 text-xs">
              <div className="p-3.5 rounded-[10px] bg-[#fc4c02]/5 border border-[#fc4c02]/20 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#fc4c02] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Free Tier Supported (Gemini 4 / 3.5 / 2.5)
                  </span>
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-[#fc4c02] hover:underline font-semibold"
                  >
                    <span>Get Free Key at aistudio.google.com</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <p className="text-[11px] text-[#6b6b66] dark:text-[#8e8e88] leading-relaxed">
                  Using your own key keeps your AI requests isolated and never shares rate limits with other creators.
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-xs text-[#0f0f0e] dark:text-zinc-200 font-semibold flex items-center justify-between">
                  <span>Your Gemini API Key:</span>
                  {keyTestedStatus === "valid" && (
                    <span className="text-[11px] text-[#1f9d55] dark:text-emerald-400 flex items-center gap-1 font-medium">
                      <CheckCircle2 className="w-3 h-3" />
                      Key verified &amp; working
                    </span>
                  )}
                  {keyTestedStatus === "invalid" && (
                    <span className="text-[11px] text-[#e5484d] flex items-center gap-1 font-medium">
                      <AlertCircle className="w-3 h-3" />
                      Verification failed
                    </span>
                  )}
                </label>
                <div className="relative">
                  <input
                    type={showKey ? "text" : "password"}
                    value={geminiApiKey}
                    onChange={(e) => {
                      setGeminiApiKey(e.target.value);
                      setKeyTestedStatus("idle");
                    }}
                    placeholder="AIzaSy..."
                    className="w-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-[10px] p-3.5 pr-11 text-xs text-[#0f0f0e] dark:text-zinc-100 placeholder-[#8e8e88] focus:outline-none focus:border-[#fc4c02] font-mono transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey(!showKey)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#6b6b66] hover:text-[#0f0f0e] dark:hover:text-white cursor-pointer"
                    title={showKey ? "Hide key" : "Show key"}
                  >
                    {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={handleTestKey}
                    disabled={isTestingKey || !geminiApiKey.trim()}
                    className="text-xs h-9 px-3.5 gap-1.5"
                  >
                    {isTestingKey ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5 text-[#fc4c02]" />}
                    <span>{isTestingKey ? "Testing..." : "Test Key"}</span>
                  </Button>

                  {geminiApiKey.trim() && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setGeminiApiKey("");
                        if (typeof window !== "undefined") {
                          localStorage.removeItem("viralokit_gemini_api_key");
                        }
                        setKeyTestedStatus("idle");
                        toast.info("Key cleared.");
                      }}
                      className="text-xs h-9 px-3 text-[#6b6b66] hover:text-[#e5484d]"
                    >
                      Clear
                    </Button>
                  )}
                </div>

                <Button
                  size="sm"
                  variant="accent"
                  onClick={handleSaveGeminiKey}
                  disabled={!geminiApiKey.trim()}
                  className="text-xs h-9 px-5 font-semibold"
                >
                  Save Key
                </Button>
              </div>
            </div>
          </div>

          {/* Instagram Account Integration */}
          <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-[14px] p-5 sm:p-7 space-y-5">
            <div className="flex items-center justify-between pb-4 border-b border-[#e4e4e0] dark:border-[#262623]">
              <div className="space-y-1">
                <h3 className="text-base font-medium flex items-center gap-2 text-[#0f0f0e] dark:text-white font-headline">
                  <Instagram className="w-5 h-5 text-[#fc4c02]" />
                  <span>Instagram Account</span>
                </h3>
                <p className="text-xs text-[#6b6b66] dark:text-[#8e8e88]">
                  Manage your connected Instagram Creator/Business profile.
                </p>
              </div>
              <Badge variant={capabilities?.connected ? "success" : "warning"} className="text-[10px] py-1 px-3">
                {capabilities?.connected ? "Connected" : "Not Connected"}
              </Badge>
            </div>

            <CapabilityBadges
              capabilities={capabilities}
              isLoading={isCapLoading}
              onRefresh={() => refetchCap()}
            />

            {capabilities?.connected ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-[#fafaf9] dark:bg-[#111110] rounded-[12px] border border-[#e4e4e0] dark:border-[#262623]">
                <div className="text-xs">
                  <p className="text-[#0f0f0e] dark:text-zinc-200 font-semibold">Connection Actions</p>
                  <p className="text-[11px] text-[#6b6b66] dark:text-[#8e8e88] mt-0.5">Extend your token validity or disconnect anytime.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleRefreshToken}
                    disabled={isRefreshingToken}
                    className="h-9 px-4 text-xs gap-2"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingToken ? "animate-spin text-[#fc4c02]" : ""}`} />
                    <span>{isRefreshingToken ? "Extending..." : "Extend Token"}</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleDisconnect}
                    className="h-9 px-4 text-xs border-[#e5484d]/30 text-[#e5484d] hover:bg-[#e5484d]/10"
                  >
                    Disconnect
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-[#fafaf9] dark:bg-[#111110] rounded-[12px] border border-[#e4e4e0] dark:border-[#262623]">
                <div className="text-xs">
                  <p className="text-[#0f0f0e] dark:text-zinc-200 font-semibold">Connect Instagram Account</p>
                  <p className="text-[11px] text-[#6b6b66] dark:text-[#8e8e88] mt-0.5">
                    Sign in via official Meta OAuth to connect your account.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="accent" onClick={handleConnect} className="h-9 px-4 text-xs gap-2 font-semibold">
                    <Instagram className="w-4 h-4" />
                    Connect Instagram
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      window.location.href = "/api/meta/oauth/start?provider=facebook&next=settings";
                    }}
                    className="h-9 px-4 text-xs"
                  >
                    Connect via Facebook + Page
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Creator Theme & Gemini Model Preferences */}
          <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-[14px] p-5 sm:p-7 space-y-5">
            <div className="flex items-center justify-between pb-4 border-b border-[#e4e4e0] dark:border-[#262623]">
              <div>
                <h3 className="text-base font-medium flex items-center gap-2 text-[#0f0f0e] dark:text-white font-headline">
                  <Palette className="w-5 h-5 text-[#fc4c02]" />
                  <span>Default Niche &amp; AI Model</span>
                </h3>
                <p className="text-xs text-[#6b6b66] dark:text-[#8e8e88] mt-0.5">
                  Personalize AI caption hooks and select your Gemini model.
                </p>
              </div>
            </div>

            <div className="space-y-4 text-xs">
              <div className="space-y-2">
                <label className="text-xs text-[#0f0f0e] dark:text-zinc-200 font-semibold">Your Content Theme / Niche:</label>
                <input
                  type="text"
                  value={creatorTheme}
                  onChange={(e) => setCreatorTheme(e.target.value)}
                  placeholder="e.g. Aesthetic DPs, Matching PFPs, Vector Art"
                  className="w-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-[10px] p-3.5 text-xs text-[#0f0f0e] dark:text-zinc-100 placeholder-[#8e8e88] focus:outline-none focus:border-[#fc4c02]"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs text-[#0f0f0e] dark:text-zinc-200 font-semibold">Google Gemini Model:</label>
                <select
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="w-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-[10px] p-3.5 text-xs text-[#0f0f0e] dark:text-zinc-200 focus:outline-none focus:border-[#fc4c02] cursor-pointer"
                >
                  {modelsData?.freeTextModels?.map((m: any) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  )) || (
                    <>
                      <option value="gemini-4-hydrogen">Gemini 4 Hydrogen (Fastest — Recommended)</option>
                      <option value="gemini-2.5-flash">Gemini 2.5 Flash</option>
                      <option value="gemini-flash-latest">Gemini Flash Latest</option>
                    </>
                  )}
                </select>
              </div>

              <div className="flex justify-end pt-2">
                <Button variant="accent" size="sm" onClick={handleSavePreferences} className="text-xs h-9 px-5 font-semibold">
                  Save Preferences
                </Button>
              </div>
            </div>
          </div>

          {/* Account Profile & Optional Developer Tools */}
          <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-[14px] p-5 sm:p-7 space-y-4">
            <div className="pb-3 border-b border-[#e4e4e0] dark:border-[#262623]">
              <h3 className="text-base font-medium flex items-center gap-2 text-[#0f0f0e] dark:text-white font-headline">
                <User className="w-5 h-5 text-[#fc4c02]" />
                <span>Account Profile</span>
              </h3>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              {authData?.user ? (
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-[#fc4c02]/15 border border-[#fc4c02]/30 flex items-center justify-center font-semibold text-sm text-[#fc4c02]">
                    {authData.user.name?.charAt(0).toUpperCase() || "C"}
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-[#0f0f0e] dark:text-white">{authData.user.name}</p>
                    <p className="text-[#6b6b66] dark:text-[#8e8e88] text-xs">{authData.user.email}</p>
                  </div>
                </div>
              ) : (
                <div>
                  <p className="font-semibold text-sm text-[#0f0f0e] dark:text-white">Creator Workspace</p>
                  <p className="text-[#6b6b66] dark:text-[#8e8e88] text-xs">Authenticated session</p>
                </div>
              )}

              <div className="flex items-center gap-2">
                <a
                  href="/agent-connect"
                  className="text-xs text-[#6b6b66] dark:text-[#8e8e88] hover:text-[#fc4c02] px-3 py-2"
                >
                  Agent MCP
                </a>
                {authData?.user ? (
                  <form action="/api/auth/logout" method="POST">
                    <Button type="submit" variant="secondary" size="sm" className="text-xs h-9 px-3.5 gap-2">
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </Button>
                  </form>
                ) : (
                  <a href="/login">
                    <Button variant="accent" size="sm" className="text-xs h-9 px-4 gap-2">
                      <User className="w-3.5 h-3.5" />
                      <span>Sign In</span>
                    </Button>
                  </a>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>

      <MobileNav />
    </div>
  );
}
