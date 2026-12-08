"use client";

import React from "react";
import { CheckCircle2, XCircle, Instagram, AlertCircle, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AccountCapabilities } from "@/lib/meta/types";

interface CapabilityBadgesProps {
  capabilities: AccountCapabilities | null;
  isLoading?: boolean;
  onRefresh?: () => void;
}

export function CapabilityBadges({ capabilities, isLoading, onRefresh }: CapabilityBadgesProps) {
  if (isLoading) {
    return (
      <div className="flex items-center gap-2 p-3 bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-[12px] animate-pulse">
        <div className="w-4 h-4 bg-[#e4e4e0] dark:bg-[#262623] rounded-full" />
        <div className="h-4 bg-[#e4e4e0] dark:bg-[#262623] rounded w-48" />
      </div>
    );
  }

  if (!capabilities || !capabilities.connected) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-amber-500/10 border border-amber-500/25 rounded-[12px] text-xs text-amber-800 dark:text-amber-200">
        <div className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[#fc4c02] shrink-0" />
          <span>
            {capabilities?.reason || "Instagram account not connected or access token expired."}
          </span>
        </div>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 rounded-full font-medium transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            Check Connection
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="p-4 bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-[14px] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e4e0] dark:border-[#262623] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full border border-[#fc4c02]/50 bg-[#fafaf9] dark:bg-[#111110] flex items-center justify-center p-0.5">
            <div className="w-full h-full bg-[#fafaf9] dark:bg-[#111110] rounded-full flex items-center justify-center overflow-hidden">
              {capabilities.profilePictureUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={capabilities.profilePictureUrl}
                  alt={capabilities.username || "IG"}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Instagram className="w-4 h-4 text-[#0f0f0e] dark:text-[#f5f5f3]" />
              )}
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm text-[#0f0f0e] dark:text-white">
                @{capabilities.username || "instagram_user"}
              </span>
              <Badge variant="success" className="text-[10px] py-0 px-1.5">
                Connected
              </Badge>
            </div>
            {capabilities.publishingLimit && (
              <p className="text-[11px] text-[#6b6b66] dark:text-[#8e8e88]">
                Daily publishing quota: {capabilities.publishingLimit.quotaUsage}{" "}
                {capabilities.publishingLimit.configType ? `(${capabilities.publishingLimit.configType})` : ""}
              </p>
            )}
          </div>
        </div>

        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            className="p-1.5 text-[#6b6b66] dark:text-[#8e8e88] hover:text-[#0f0f0e] dark:hover:text-white hover:bg-[#f2f2f0] dark:hover:bg-[#262623] rounded-full transition-colors cursor-pointer"
            title="Refresh Account Status"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <div className="flex items-center gap-1.5 p-2 bg-[#fafaf9] dark:bg-[#111110] rounded-lg border border-[#e4e4e0] dark:border-[#262623]">
          {capabilities.canPublish ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-[#1f9d55] dark:text-[#34d399] shrink-0" />
          ) : (
            <XCircle className="w-3.5 h-3.5 text-[#e5484d] shrink-0" />
          )}
          <span className="text-[#3a3a37] dark:text-[#c9c9c4]">Publishing</span>
        </div>

        <div className="flex items-center gap-1.5 p-2 bg-[#fafaf9] dark:bg-[#111110] rounded-lg border border-[#e4e4e0] dark:border-[#262623]">
          {capabilities.canPublishCarousel ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-[#1f9d55] dark:text-[#34d399] shrink-0" />
          ) : (
            <XCircle className="w-3.5 h-3.5 text-[#e5484d] shrink-0" />
          )}
          <span className="text-[#3a3a37] dark:text-[#c9c9c4]">Carousels (2-10)</span>
        </div>

        <div className="flex items-center gap-1.5 p-2 bg-[#fafaf9] dark:bg-[#111110] rounded-lg border border-[#e4e4e0] dark:border-[#262623]">
          {capabilities.canFetchInsights ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-[#1f9d55] dark:text-[#34d399] shrink-0" />
          ) : (
            <XCircle className="w-3.5 h-3.5 text-[#fc4c02] shrink-0" />
          )}
          <span className="text-[#3a3a37] dark:text-[#c9c9c4]">Insights</span>
        </div>

        <div className="flex items-center gap-1.5 p-2 bg-[#fafaf9] dark:bg-[#111110] rounded-lg border border-[#e4e4e0] dark:border-[#262623]">
          {capabilities.canDeleteMedia ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-[#1f9d55] dark:text-[#34d399] shrink-0" />
          ) : (
            <XCircle className="w-3.5 h-3.5 text-[#8e8e88] shrink-0" />
          )}
          <span className="text-[#3a3a37] dark:text-[#c9c9c4]">Protected Archive</span>
        </div>
      </div>
    </div>
  );
}
