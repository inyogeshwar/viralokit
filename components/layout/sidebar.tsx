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
  Bot,
  Link2,
  Users,
  MessageCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

const navItems = [
  { name: "Home", href: "/dashboard", icon: LayoutDashboard },
  { name: "Auto-DM & Flows", href: "/automations", icon: Zap, badge: "Hot" },
  { name: "Direct Inbox", href: "/messages", icon: MessageSquare, badge: "DM" },
  { name: "Create Post", href: "/create", icon: PlusSquare },
  { name: "Posts & Reels", href: "/posts", icon: Images },
  { name: "Channels", href: "/channels", icon: Share2 },
  { name: "Links & Bio", href: "/links", icon: Link2 },
  { name: "Leads & Logs", href: "/leads", icon: Users },
  { name: "WhatsApp CRM", href: "/whatsapp", icon: MessageCircle },
  { name: "Agent Connect", href: "/agent-connect", icon: Bot },
  { name: "Analytics", href: "/analytics", icon: BarChart3 },
  { name: "Settings", href: "/settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden md:flex flex-col w-64 border-r border-[#e4e4e0] dark:border-[#262623] bg-white dark:bg-[#111110] h-screen sticky top-0 p-4 justify-between z-30 shrink-0 overflow-y-auto">
      <div className="space-y-5">
        <Link href="/dashboard" className="flex items-center gap-2 px-2 py-2 min-h-[44px]">
          <span className="font-mono text-lg font-medium text-[#fc4c02]">/</span>
          <div>
            <span className="text-[20px] font-brand tracking-[-0.02em] text-[#0f0f0e] dark:text-[#f5f5f3] block leading-none">
              viralokit
            </span>
            <span className="text-[10px] font-mono text-[#6b6b66] dark:text-[#8e8e88] block mt-1 tracking-wider uppercase">
              Creator Studio
            </span>
          </div>
        </Link>

        <div className="px-1">
          <Link
            href="/create"
            className="w-full bg-[#fc4c02] hover:bg-[#e04300] text-white text-xs font-medium py-2.5 px-3 rounded-full flex justify-center items-center gap-2 transition-colors min-h-[42px] shadow-sm"
          >
            <PlusSquare className="w-4 h-4" />
            <span>New Post</span>
          </Link>
        </div>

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
                    ? "bg-[#f2f2f0] dark:bg-[#1c1c1a] text-[#0f0f0e] dark:text-[#f5f5f3] border-l-2 border-[#fc4c02]"
                    : "text-[#6b6b66] dark:text-[#8e8e88] hover:text-[#0f0f0e] dark:hover:text-[#f5f5f3] hover:bg-[#fafaf9] dark:hover:bg-[#181816]"
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={cn(
                      "w-4 h-4 shrink-0",
                      isActive ? "text-[#fc4c02]" : "text-[#8e8e88] dark:text-[#6b6b66]"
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

      <div className="p-3 bg-[#fafaf9] dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-[12px] space-y-1">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[#0f0f0e] dark:text-[#f5f5f3] flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#fc4c02]" />
            ViraloKit Studio
          </span>
          <Badge variant="success" className="text-[9px] font-mono px-1.5 py-0">
            Live
          </Badge>
        </div>
        <p className="text-[11px] text-[#6b6b66] dark:text-[#8e8e88] leading-snug">
          Auto-DM, Posts, Reels &amp; Inbox
        </p>
      </div>
    </aside>
  );
}
