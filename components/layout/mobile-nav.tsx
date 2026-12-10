"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Zap,
  Search,
  MessageSquare,
  Share2,
  PlusSquare,
  X,
  Images,
  BarChart3,
  Sparkles,
  Settings,
  Menu,
  Instagram,
  Bot,
} from "lucide-react";
import { cn } from "@/lib/utils";

const primaryItems = [
  { name: "Home", href: "/dashboard", icon: LayoutDashboard },
  { name: "Auto-DM", href: "/automations", icon: Zap },
  { name: "Create", href: "/create", icon: PlusSquare },
  { name: "Inbox", href: "/messages", icon: MessageSquare },
  { name: "More", href: "#more", icon: Menu, isDrawer: true },
];

const drawerItems = [
  { name: "Connect Account", href: "/connect", icon: Instagram },
  { name: "Posts & Reels", href: "/posts", icon: Images },
  { name: "Channels (Threads & FB)", href: "/channels", icon: Share2 },
  { name: "Agent Connect (MCP)", href: "/agent-connect", icon: Bot },
  { name: "Analytics", href: "/analytics", icon: BarChart3 },
  { name: "Discovery", href: "/discovery", icon: Search },
  { name: "Settings", href: "/settings", icon: Settings },
];

export function MobileNav() {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <>
      <nav
        aria-label="Primary navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#111110]/95 backdrop-blur-md border-t border-[#e4e4e0] dark:border-[#262623] pb-safe"
      >
        <div className="flex items-stretch justify-around h-[60px] px-1 gap-0.5">
          {primaryItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;

            if (item.isDrawer) {
              return (
                <button
                  key="drawer"
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  aria-label="Open navigation menu"
                  className={cn(
                    "flex flex-col items-center justify-center gap-1 flex-1 min-w-0 px-1 py-1.5 text-[10px] font-medium transition-colors",
                    drawerOpen ? "text-[#fc4c02]" : "text-[#6b6b66] dark:text-[#8e8e88]"
                  )}
                >
                  <Icon className="w-[22px] h-[22px] shrink-0" />
                  <span className="w-full text-center leading-none truncate">{item.name}</span>
                </button>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 flex-1 min-w-0 px-1 py-1.5 text-[10px] font-medium transition-colors",
                  isActive ? "text-[#fc4c02]" : "text-[#6b6b66] dark:text-[#8e8e88] hover:text-[#0f0f0e] dark:hover:text-[#f5f5f3]"
                )}
              >
                <Icon className={cn("w-[22px] h-[22px] shrink-0", isActive ? "text-[#fc4c02]" : "")} />
                <span className="w-full text-center leading-none truncate">{item.name}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {drawerOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="w-full bg-white dark:bg-[#181816] border-t border-[#e4e4e0] dark:border-[#262623] rounded-t-2xl p-4 pb-safe max-h-[82vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 mb-2 border-b border-[#e4e4e0] dark:border-[#262623]">
              <span className="text-sm font-medium text-[#0f0f0e] dark:text-[#f5f5f3] font-headline">
                ViraloKit Menu
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#6b6b66] hover:text-[#0f0f0e] dark:text-zinc-400 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-1.5">
              {drawerItems.map((item) => {
                const isActive = pathname === item.href;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className={cn(
                      "flex items-center gap-3 px-4 py-3 rounded-[10px] text-sm font-medium min-h-[48px] transition-colors",
                      isActive
                        ? "bg-[#fc4c02]/12 text-[#fc4c02] border border-[#fc4c02]/30"
                        : "text-[#3a3a37] dark:text-zinc-300 hover:bg-[#f2f2f0] dark:hover:bg-zinc-900"
                    )}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
