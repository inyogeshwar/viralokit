"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Instagram,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Zap,
  MessageSquare,
  Calendar,
  Loader2,
  Share2,
} from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";

export default function ConnectAccountPage() {
  useEffect(() => {
    if (typeof window !== "undefined") {
      const err = new URLSearchParams(window.location.search).get("error");
      if (err) toast.error(err);
    }
  }, []);

  const { data: authData } = useQuery({
    queryKey: ["auth-me"],
    queryFn: async () => (await fetch("/api/auth/me")).json(),
  });

  const { data: capabilities, isLoading } = useQuery({
    queryKey: ["meta-account-fast"],
    queryFn: async () => (await fetch("/api/meta/account?fast=1")).json(),
  });

  const isConnected = Boolean(capabilities?.connected);

  return (
    <div className="min-h-screen bg-[#fafaf9] dark:bg-[#111110] text-[#0f0f0e] dark:text-[#f5f5f3] font-sans flex flex-col">
      <Header
        user={authData?.user}
        accountUsername={capabilities?.username}
        isConnected={isConnected}
      />

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-xl rounded-[18px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] p-6 sm:p-8 shadow-sm space-y-6">
          {/* Step badge */}
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#fc4c02]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#fc4c02]" />
              <span>Quick Setup · 1 Step Left</span>
            </span>
            <span className="text-[11px] font-mono text-[#6b6b66] dark:text-[#8e8e88]">
              {isConnected ? "Connected" : "Required to start"}
            </span>
          </div>

          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-sm text-[#6b6b66] dark:text-[#8e8e88]">
              <Loader2 className="w-6 h-6 animate-spin text-[#fc4c02]" />
              <span>Checking your account status...</span>
            </div>
          ) : isConnected ? (
            <div className="space-y-6 text-center py-4">
              <div className="w-14 h-14 rounded-full bg-[#1f9d55]/15 text-[#1f9d55] dark:text-[#34d399] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h1 className="font-headline text-3xl text-[#0f0f0e] dark:text-[#f5f5f3]">
                  @{capabilities?.username || "Your Instagram"} is connected!
                </h1>
                <p className="text-sm text-[#6b6b66] dark:text-[#8e8e88] max-w-md mx-auto">
                  Everything is ready. You can now launch Comment Auto-DMs, publish Reels &amp; Carousels, and reply inside your Live Inbox.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                <Link href="/dashboard" className="w-full sm:w-auto">
                  <Button variant="accent" size="lg" className="w-full gap-2">
                    <span>Open ViraloKit Studio</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
                <Link href="/automations" className="w-full sm:w-auto">
                  <Button variant="secondary" size="lg" className="w-full gap-2">
                    <Zap className="w-4 h-4 text-[#fc4c02]" />
                    <span>Create First Auto-DM</span>
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <h1 className="font-headline text-3xl sm:text-4xl font-normal tracking-[-0.025em] text-[#0f0f0e] dark:text-[#f5f5f3]">
                  Connect your Instagram account
                </h1>
                <p className="text-sm text-[#6b6b66] dark:text-[#8e8e88] leading-relaxed">
                  Link your Instagram Creator or Business profile once using official Meta Login to unlock every ViraloKit automation.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-[12px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] space-y-1">
                  <Zap className="w-4 h-4 text-[#fc4c02]" />
                  <p className="font-medium text-[#0f0f0e] dark:text-white">Comment Auto-DM</p>
                  <p className="text-[#6b6b66] dark:text-[#8e8e88]">Instant replies + Follow Gate links</p>
                </div>
                <div className="p-3.5 rounded-[12px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] space-y-1">
                  <Calendar className="w-4 h-4 text-[#fc4c02]" />
                  <p className="font-medium text-[#0f0f0e] dark:text-white">Post &amp; Reel Studio</p>
                  <p className="text-[#6b6b66] dark:text-[#8e8e88]">Schedule Carousels, Reels &amp; Stories</p>
                </div>
                <div className="p-3.5 rounded-[12px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] space-y-1">
                  <MessageSquare className="w-4 h-4 text-[#fc4c02]" />
                  <p className="font-medium text-[#0f0f0e] dark:text-white">Live DM Inbox</p>
                  <p className="text-[#6b6b66] dark:text-[#8e8e88]">Ice Breakers, Menu &amp; Real-time Sync</p>
                </div>
              </div>

              <div className="space-y-3 pt-1">
                <Button
                  type="button"
                  variant="accent"
                  size="lg"
                  onClick={() => {
                    window.location.href = "/api/meta/oauth/start?next=dashboard";
                  }}
                  className="w-full h-12 text-sm font-semibold gap-2.5"
                >
                  <Instagram className="w-5 h-5" />
                  <span>Connect Instagram Account</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  onClick={() => {
                    window.location.href = "/api/meta/oauth/start?provider=facebook&next=dashboard";
                  }}
                  className="w-full h-11 text-xs font-medium gap-2"
                >
                  <Share2 className="w-4 h-4 text-[#fc4c02]" />
                  <span>Or Connect Instagram + Facebook Page</span>
                </Button>
              </div>

              <div className="pt-4 border-t border-[#e4e4e0] dark:border-[#262623] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#6b6b66] dark:text-[#8e8e88]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#1f9d55] dark:text-[#34d399] shrink-0" />
                  Official Meta permissions · Zero password stored
                </span>
                <Link href="/dashboard?explore=1" className="hover:text-[#0f0f0e] dark:hover:text-white underline underline-offset-4">
                  Explore studio first
                </Link>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
