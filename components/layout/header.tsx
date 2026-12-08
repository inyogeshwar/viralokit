"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Plus, Sun, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useTheme } from "@/components/providers";

interface HeaderProps {
  user?: {
    name: string;
    email: string;
    avatarUrl?: string | null;
    isDemoUser?: boolean;
  } | null;
  accountUsername?: string | null;
  isConnected?: boolean;
}

export function Header({ user, accountUsername, isConnected }: HeaderProps) {
  const [avatarFailed, setAvatarFailed] = React.useState(false);
  const { theme, toggleTheme } = useTheme();

  const { data: fetchedAccount, isLoading: isAccountLoading } = useQuery({
    queryKey: ["meta-account"],
    queryFn: async () => {
      const res = await fetch("/api/meta/account");
      return res.json();
    },
    enabled: isConnected === undefined,
    staleTime: 60000,
  });

  const { data: fetchedUser } = useQuery({
    queryKey: ["auth-user"],
    queryFn: async () => {
      const res = await fetch("/api/auth/me");
      return res.json();
    },
    enabled: user === undefined,
    staleTime: 60000,
  });

  const checkingConnection = isConnected === undefined && isAccountLoading;
  const finalConnected = isConnected !== undefined ? isConnected : Boolean(fetchedAccount?.connected);
  const finalUsername = accountUsername || fetchedAccount?.username || null;
  const finalUser = user !== undefined ? user : (fetchedUser?.user || null);

  return (
    <header className="h-14 sm:h-16 border-b border-[#e4e4e0] dark:border-[#262623] bg-white/90 dark:bg-[#111110]/90 backdrop-blur-md px-3 sm:px-6 flex items-center justify-between gap-2 sticky top-0 z-20">
      <div className="flex items-center gap-2 min-w-0">
        {/* Mobile Brand Mark */}
        <Link href="/dashboard" className="flex md:hidden items-center gap-1 pr-2 border-r border-[#e4e4e0] dark:border-[#262623] shrink-0">
          <span className="font-mono text-base font-medium text-[#fc4c02]">/</span>
          <span className="font-brand text-base tracking-[-0.02em] text-[#0f0f0e] dark:text-[#f5f5f3]">viralokit</span>
        </Link>

        {checkingConnection ? (
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#8e8e88] animate-pulse shrink-0" />
            <span className="text-xs font-mono text-[#6b6b66] dark:text-[#8e8e88] truncate">Syncing...</span>
          </div>
        ) : finalConnected && finalUsername ? (
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-[#1f9d55] dark:bg-[#34d399] shrink-0" />
            <span className="text-xs font-mono font-medium text-[#0f0f0e] dark:text-[#f5f5f3] truncate">
              @{finalUsername}
            </span>
            <Badge variant="success" className="text-[10px] hidden sm:inline-flex py-0 px-2 font-mono">
              Active
            </Badge>
          </div>
        ) : (
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-[#fc4c02] shrink-0" />
            <span className="text-xs text-[#6b6b66] dark:text-[#8e8e88] hidden xs:inline truncate">Not connected</span>
            <Link href="/connect" className="text-xs text-[#fc4c02] hover:underline font-medium whitespace-nowrap">
              Connect Account
            </Link>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          title={theme === "dark" ? "Light mode" : "Dark mode"}
          className="w-9 h-9 rounded-full border border-[#e4e4e0] dark:border-[#262623] bg-[#fafaf9] dark:bg-[#181816] text-[#3a3a37] dark:text-[#c9c9c4] hover:border-[#fc4c02] flex items-center justify-center transition-colors cursor-pointer"
        >
          {theme === "dark" ? <Sun className="w-4 h-4 text-[#fc4c02]" /> : <Moon className="w-4 h-4 text-[#0f0f0e]" />}
        </button>

        <Link href="/create">
          <Button size="sm" className="gap-1.5 text-xs h-9 px-3.5 font-medium whitespace-nowrap">
            <Plus className="w-3.5 h-3.5 text-[#fc4c02]" />
            <span className="hidden sm:inline">Create Post</span>
            <span className="sm:hidden">Post</span>
          </Button>
        </Link>

        {finalUser && (
          <Link
            href="/settings"
            className="flex items-center gap-2 pl-2 border-l border-[#e4e4e0] dark:border-[#262623]"
          >
            <div className="w-8 h-8 rounded-full bg-[#f2f2f0] dark:bg-[#1c1c1a] border border-[#e4e4e0] dark:border-[#2e2e2a] flex items-center justify-center text-xs font-mono font-medium text-[#0f0f0e] dark:text-[#f5f5f3] overflow-hidden shrink-0">
              {finalUser.avatarUrl && !avatarFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={finalUser.avatarUrl}
                  alt={finalUser.name || "User"}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                />
              ) : (
                finalUser.name?.charAt(0).toUpperCase() || "C"
              )}
            </div>
          </Link>
        )}
      </div>
    </header>
  );
}
