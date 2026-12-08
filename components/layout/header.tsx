"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Plus, Instagram } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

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

  // Automatically fallback to live query if parent component didn't provide props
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
    <header className="h-16 border-b border-[#262623] bg-[#111110]/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20">
      <div className="flex items-center gap-3">
        {checkingConnection ? (
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#6b6b66] animate-pulse" />
            <span className="text-xs font-mono text-[#8e8e88]">Checking account...</span>
          </div>
        ) : finalConnected && finalUsername ? (
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#34d399]" />
            <span className="text-xs font-mono font-medium text-[#f5f5f3]">
              @{finalUsername}
            </span>
            <Badge variant="success" className="text-[10px] hidden sm:inline-flex py-0 px-2 font-mono">
              Live Meta v27.0
            </Badge>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#fc4c02]" />
            <span className="text-xs text-[#8e8e88]">Instagram Disconnected</span>
            <Link href="/settings" className="text-xs text-[#fc4c02] hover:underline font-medium">
              Connect
            </Link>
          </div>
        )}
      </div>

      <div className="flex items-center gap-3">
        <Link href="/create">
          <Button size="sm" className="gap-1.5 text-xs h-8 bg-[#fafaf9] hover:bg-white text-[#0f0f0e] font-medium whitespace-nowrap">
            <Plus className="w-3.5 h-3.5 text-[#fc4c02]" />
            <span className="hidden sm:inline">Create Post</span>
            <span className="sm:hidden">Create</span>
          </Button>
        </Link>

        {finalUser && (
          <div className="flex items-center gap-2 pl-2 border-l border-[#262623]">
            <div className="w-7 h-7 rounded-full bg-[#1c1c1a] border border-[#2e2e2a] flex items-center justify-center text-xs font-mono font-medium text-[#f5f5f3] overflow-hidden shrink-0">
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
                (finalUser.name || "U").charAt(0).toUpperCase()
              )}
            </div>
            {finalUser.isDemoUser && (
              <Badge variant="secondary" className="text-[9px] py-0 px-1 text-[#8e8e88]">
                Dev
              </Badge>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
