"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Zap,
  MessageSquare,
  Share2,
  PlusSquare,
  Images,
  BarChart3,
  Sparkles,
  Settings,
  Instagram,
  Search,
  BookOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

const navItems = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Automations", href: "/automations", icon: Zap, badge: "Funnels" },
  { name: "Discovery", href: "/discovery", icon: Search, badge: "v27.0" },
  { name: "Messages", href: "/messages", icon: MessageSquare, badge: "Direct" },
  { name: "Channels", href: "/channels", icon: Share2, badge: "FB · Threads" },
  { name: "Meta Docs", href: "/docs", icon: BookOpen, badge: "Guides" },
  { name: "Create Post", href: "/create", icon: PlusSquare, badge: "Publish" },
  { name: "Posts", href: "/posts", icon: Images },
  { name: "Analytics", href: "/analytics", icon: BarChart3 },
  { name: "AI Analysis", href: "/ai-analysis", icon: Sparkles, badge: "BYOK" },
  { name: "Settings", href: "/settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden md:flex flex-col w-64 border-r border-[#262623] bg-[#111110] h-screen sticky top-0 p-4 justify-between z-30 shrink-0">
      <div className="space-y-5">
        {/* Logo */}
        <Link
          href="/dashboard"
          className="flex items-center gap-2 px-2 py-2 min-h-[44px]"
        >
          <span className="font-mono text-lg font-medium text-[#fc4c02]">/</span>
          <div>
            <span className="text-[20px] font-brand tracking-[-0.02em] text-[#f5f5f3] block leading-none">
              viralokit
            </span>
            <span className="text-[10px] font-mono text-[#8e8e88] block mt-1 tracking-wider uppercase">
              Creator Studio
            </span>
          </div>
        </Link>

        {/* New Post CTA */}
        <div className="px-1">
          <Link
            href="/create"
            className="w-full bg-[#fafaf9] text-[#0f0f0e] hover:bg-white text-xs font-medium py-2.5 px-3 rounded-full flex justify-center items-center gap-2 transition-colors min-h-[42px]"
          >
            <PlusSquare className="w-4 h-4 text-[#fc4c02]" />
            <span>New Post</span>
          </Link>
        </div>

        {/* Navigation */}
        <nav className="space-y-0.5">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center justify-between px-3 rounded-[10px] text-[13px] font-medium transition-colors min-h-[40px]",
                  isActive
                    ? "bg-[#1c1c1a] text-[#f5f5f3] border-l-2 border-[#fc4c02]"
                    : "text-[#8e8e88] hover:text-[#f5f5f3] hover:bg-[#181816]"
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={cn(
                      "w-4 h-4 shrink-0",
                      isActive ? "text-[#fc4c02]" : "text-[#6b6b66]"
                    )}
                  />
                  <span className="truncate whitespace-nowrap">{item.name}</span>
                </div>
                {item.badge && (
                  <Badge
                    variant={isActive ? "default" : "secondary"}
                    className="text-[10px] py-0 px-1.5 font-mono font-normal whitespace-nowrap shrink-0 ml-2"
                  >
                    {item.badge}
                  </Badge>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Status footer */}
      <div className="p-3 bg-[#181816] border border-[#262623] rounded-[12px] space-y-1">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[#f5f5f3] flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#fc4c02]" />
            Meta Social Suite
          </span>
          <Badge variant="outline" className="text-[9px] font-mono px-1.5 py-0 border-[#2e2e2a] text-[#c9c9c4]">
            v27.0
          </Badge>
        </div>
        <p className="text-[11px] text-[#8e8e88] leading-snug">
          Instagram DMs, Funnels, Facebook &amp; Threads
        </p>
      </div>
    </aside>
  );
}
