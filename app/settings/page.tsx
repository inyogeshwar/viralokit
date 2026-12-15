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
  Smartphone,
  Download,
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

  const [oauthBanner, setOauthBanner] = useState<{ type: "error" | "success"; text: string } | null>(null);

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
        setOauthBanner({ type: "error", text: oauthErr });
        toast.error(oauthErr);
      } else if (oauthSuccess) {
        setOauthBanner({ type: "success", text: oauthSuccess });
        toast.success(oauthSuccess);
      }
    }
  }, []);

  const [profileName, setProfileName] = useState("");
  const [profileBio, setProfileBio] = useState("");
  const [profileAvatarUrl, setProfileAvatarUrl] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  // 1. Fetch system & user status (share ["auth-user"] key with Header so UI stays in sync)
  const { data: authData, isLoading: isAuthLoading, refetch: refetchAuth } = useQuery({
    queryKey: ["auth-user"],
    queryFn: async () => {
      const res = await fetch("/api/auth/me");
      return res.json();
    },
    staleTime: 0,
    refetchOnMount: "always",
  });

  useEffect(() => {
    if (authData?.user) {
      setProfileName(authData.user.name || "");
      setProfileBio(authData.user.bio || "");
      setProfileAvatarUrl(authData.user.avatarUrl || "");
    }
  }, [authData]);

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingAvatar(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/cloudinary/upload", { method: "POST", body: form });
      const data = await res.json();
      if (res.ok && data?.success && data?.asset?.secureUrl) {
        setProfileAvatarUrl(data.asset.secureUrl);
        toast.success("Profile photo uploaded — click Save Profile to apply!");
      } else {
        toast.error(data?.error || "Failed to upload photo.");
      }
    } catch {
      toast.error("Network error uploading photo.");
    } finally {
      setIsUploadingAvatar(false);
      e.target.value = "";
    }
  };

  const handleSaveProfile = async () => {
    setIsSavingProfile(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profileName,
          bio: profileBio,
          avatarUrl: profileAvatarUrl,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Profile updated!");
        refetchAuth();
      } else {
        toast.error(data.error || "Could not update profile.");
      }
    } catch {
      toast.error("Network error saving profile.");
    } finally {
      setIsSavingProfile(false);
    }
  };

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
              Manage your Instagram connection and creator workspace.
            </p>
          </div>

          {oauthBanner && (
            <div
              className={`rounded-[12px] p-4 border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                oauthBanner.type === "error"
                  ? "bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300"
                  : "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
              }`}
            >
              <span>{oauthBanner.text}</span>
              {oauthBanner.type === "error" && (
                <a
                  href="/api/meta/oauth/start?provider=facebook&next=settings&rerequest=1"
                  className="inline-flex items-center justify-center px-3 py-1.5 rounded-md bg-[#fc4c02] hover:bg-[#e04300] text-white font-medium shrink-0"
                >
                  Re-select Facebook Pages
                </a>
              )}
            </div>
          )}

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

          {/* Account Profile & Optional Developer Tools */}
          <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-[14px] p-5 sm:p-7 space-y-4">
            <div className="pb-3 border-b border-[#e4e4e0] dark:border-[#262623]">
              <h3 className="text-base font-medium flex items-center gap-2 text-[#0f0f0e] dark:text-white font-headline">
                <User className="w-5 h-5 text-[#fc4c02]" />
                <span>Account Profile</span>
              </h3>
            </div>

            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                {authData?.user ? (
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-[#fc4c02]/15 border border-[#fc4c02]/30 flex items-center justify-center font-semibold text-sm text-[#fc4c02] overflow-hidden">
                      {profileAvatarUrl ? (
                        <img src={profileAvatarUrl} alt={profileName || "Profile"} className="w-full h-full object-cover" />
                      ) : (
                        (profileName || authData.user.name || "C").charAt(0).toUpperCase()
                      )}
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-[#0f0f0e] dark:text-white">{profileName || authData.user.name}</p>
                      <p className="text-[#6b6b66] dark:text-[#8e8e88] text-xs">{authData.user.email}</p>
                    </div>
                  </div>
                ) : (
                  <div>
                    <p className="font-semibold text-sm text-[#0f0f0e] dark:text-white">
                      {isAuthLoading ? "Loading Account..." : "Creator Workspace"}
                    </p>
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
                  {isAuthLoading ? null : authData?.user ? (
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

              {authData?.user && (
                <div className="pt-4 border-t border-[#e4e4e0] dark:border-[#262623] space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[#6b6b66] dark:text-[#8e8888]">Display Name</label>
                      <input
                        type="text"
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        placeholder="Your display name"
                        className="w-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-[10px] px-3 py-2 text-xs text-[#0f0f0e] dark:text-white focus:outline-none focus:border-[#fc4c02]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[#6b6b66] dark:text-[#8e8888]">Profile Photo URL (or Upload)</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="url"
                          value={profileAvatarUrl}
                          onChange={(e) => setProfileAvatarUrl(e.target.value)}
                          placeholder="https://..."
                          className="flex-1 bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-[10px] px-3 py-2 text-xs text-[#0f0f0e] dark:text-white focus:outline-none focus:border-[#fc4c02]"
                        />
                        <label className="px-3 py-2 rounded-[10px] border border-[#e4e4e0] dark:border-[#262623] bg-[#fafaf9] dark:bg-[#111110] hover:border-[#fc4c02] text-[11px] font-medium cursor-pointer shrink-0">
                          {isUploadingAvatar ? "Uploading..." : "Upload"}
                          <input type="file" accept="image/*" className="hidden" onChange={handleUploadAvatar} />
                        </label>
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-[#6b6b66] dark:text-[#8e8888]">Bio</label>
                    <textarea
                      rows={2}
                      value={profileBio}
                      onChange={(e) => setProfileBio(e.target.value)}
                      placeholder="Short creator bio..."
                      className="w-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-[10px] px-3 py-2 text-xs text-[#0f0f0e] dark:text-white focus:outline-none focus:border-[#fc4c02] resize-none"
                    />
                  </div>
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      variant="accent"
                      onClick={handleSaveProfile}
                      disabled={isSavingProfile}
                      className="h-9 px-5 text-xs font-semibold"
                    >
                      {isSavingProfile ? "Saving..." : "Save Profile"}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Mobile & Android App (APK) */}
          <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-[14px] p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-base font-medium flex items-center gap-2 text-[#0f0f0e] dark:text-white font-headline">
                <Smartphone className="w-5 h-5 text-[#fc4c02]" />
                <span>ViraloKit Android App (APK)</span>
              </h3>
              <p className="text-xs text-[#6b6b66] dark:text-[#8e8e88] max-w-xl">
                Install ViraloKit full-screen on your Android phone for faster uploads, notifications, and creator studio access. On iPhone, use Safari Share → Add to Home Screen.
              </p>
            </div>
            <a
              href="https://github.com/inyogeshwar/viralokit/releases/latest"
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0"
            >
              <Button variant="secondary" size="sm" className="text-xs h-10 px-4 gap-2 w-full sm:w-auto">
                <Download className="w-3.5 h-3.5 text-[#fc4c02]" />
                <span>Download Latest APK</span>
              </Button>
            </a>
          </div>
        </main>
      </div>

      <MobileNav />
    </div>
  );
}
