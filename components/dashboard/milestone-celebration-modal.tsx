"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  X,
  Download,
  Send,
  Sparkles,
  Loader2,
  Share2,
  Check,
  Image as ImageIcon,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { uploadMediaDirect } from "@/lib/cloudinary/client-upload";

export const FOLLOWER_MILESTONES = [
  100,
  500,
  1_000,
  2_000,
  5_000,
  10_000,
  25_000,
  50_000,
  100_000,
  250_000,
  500_000,
  1_000_000,
  5_000_000,
  10_000_000,
  50_000_000,
  100_000_000,
] as const;

export function formatMilestoneLabel(val: number): string {
  if (val >= 1_000_000) {
    const m = val / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (val >= 1_000) {
    const k = val / 1_000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}K`;
  }
  return val.toLocaleString();
}

export function getMilestoneProgress(followers: number | null | undefined) {
  const count = typeof followers === "number" && followers >= 0 ? followers : 0;
  let reached: number | null = null;
  let next: number | null = FOLLOWER_MILESTONES[0];

  for (const m of FOLLOWER_MILESTONES) {
    if (count >= m) {
      reached = m;
    } else {
      next = m;
      break;
    }
    next = null;
  }

  return { count, reached, next };
}

type TemplateId = "obsidian" | "editorial" | "aurelia" | "ember";
type ShareFormat = "POST" | "STORIES";

const TEMPLATES: Array<{
  id: TemplateId;
  name: string;
  swatch: string;
  desc: string;
}> = [
  { id: "obsidian", name: "Obsidian Noir", swatch: "#0f0f0e", desc: "Editorial dark studio" },
  { id: "editorial", name: "Magazine Paper", swatch: "#f6f4ef", desc: "Warm print poster" },
  { id: "aurelia", name: "Gold Crest", swatch: "#e5c158", desc: "Champagne gold frame" },
  { id: "ember", name: "Aurora Ember", swatch: "#fc4c02", desc: "Gradient glass glow" },
];

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function renderMilestoneCanvas(
  canvas: HTMLCanvasElement,
  opts: {
    template: TemplateId;
    format: ShareFormat;
    username: string;
    milestoneText: string;
    exactCount: number;
    tagline: string;
  }
) {
  const W = 1080;
  const H = opts.format === "STORIES" ? 1920 : 1080;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const isStory = opts.format === "STORIES";
  const cx = W / 2;
  const cy = H / 2;

  const palettes: Record<
    TemplateId,
    {
      bg1: string;
      bg2: string;
      accent: string;
      text: string;
      muted: string;
      border: string;
      pillBg: string;
      pillText: string;
    }
  > = {
    obsidian: {
      bg1: "#0c0c0b",
      bg2: "#161614",
      accent: "#fc4c02",
      text: "#fafaf9",
      muted: "#a1a19a",
      border: "rgba(255,255,255,0.12)",
      pillBg: "rgba(252,76,2,0.16)",
      pillText: "#ff7d47",
    },
    editorial: {
      bg1: "#f6f4ef",
      bg2: "#ece8df",
      accent: "#fc4c02",
      text: "#111110",
      muted: "#62605a",
      border: "rgba(17,17,16,0.16)",
      pillBg: "#111110",
      pillText: "#fafaf9",
    },
    aurelia: {
      bg1: "#11100d",
      bg2: "#1b1812",
      accent: "#e5c158",
      text: "#fcfaf2",
      muted: "#b8aa83",
      border: "rgba(229,193,88,0.38)",
      pillBg: "rgba(229,193,88,0.16)",
      pillText: "#f3d87d",
    },
    ember: {
      bg1: "#12132a",
      bg2: "#4d1b3f",
      accent: "#ff6b2b",
      text: "#ffffff",
      muted: "rgba(255,255,255,0.74)",
      border: "rgba(255,255,255,0.22)",
      pillBg: "rgba(255,255,255,0.14)",
      pillText: "#ffffff",
    },
  };

  const p = palettes[opts.template];

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, p.bg1);
  grad.addColorStop(1, p.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Atmospheric glow
  const glow = ctx.createRadialGradient(
    cx,
    isStory ? cy - 120 : cy - 40,
    40,
    cx,
    cy,
    isStory ? 760 : 540
  );
  glow.addColorStop(
    0,
    opts.template === "editorial"
      ? "rgba(252,76,2,0.10)"
      : opts.template === "aurelia"
        ? "rgba(229,193,88,0.22)"
        : "rgba(252,76,2,0.24)"
  );
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Architectural outer frame
  const pad = isStory ? 64 : 56;
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, pad, pad, W - pad * 2, H - pad * 2, 36);
  ctx.stroke();

  if (opts.template === "aurelia") {
    ctx.strokeStyle = "rgba(229,193,88,0.18)";
    drawRoundedRect(ctx, pad + 18, pad + 18, W - (pad + 18) * 2, H - (pad + 18) * 2, 26);
    ctx.stroke();
  }

  // Subtle decorative confetti dots for celebration feel
  const seedAngles = [0.4, 1.1, 1.9, 2.6, 3.5, 4.2, 5.1, 5.8];
  seedAngles.forEach((a, idx) => {
    const radius = (isStory ? 410 : 350) + (idx % 3) * 35;
    const dx = cx + Math.cos(a) * radius;
    const dy = cy - 40 + Math.sin(a) * radius * (isStory ? 1.25 : 0.88);
    ctx.fillStyle = idx % 2 === 0 ? p.accent : p.border;
    ctx.beginPath();
    ctx.arc(dx, dy, idx % 3 === 0 ? 7 : 4, 0, Math.PI * 2);
    ctx.fill();
  });

  // Top Header Monogram / Handle
  const topY = isStory ? 210 : 165;
  ctx.textAlign = "center";
  ctx.fillStyle = p.pillBg;
  const pillW = 360;
  const pillH = 52;
  drawRoundedRect(ctx, cx - pillW / 2, topY - 36, pillW, pillH, 26);
  ctx.fill();

  ctx.fillStyle = p.pillText;
  ctx.font = '600 22px "JetBrains Mono", "Courier New", monospace';
  ctx.fillText("COMMUNITY MILESTONE", cx, topY - 2);

  // Monogram Crest Circle
  const crestY = isStory ? cy - 360 : cy - 205;
  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, crestY, 54, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = p.text;
  ctx.font = '700 44px Georgia, "Times New Roman", serif';
  const initial = (opts.username.replace(/^@/, "") || "V").charAt(0).toUpperCase();
  ctx.fillText(initial, cx, crestY + 15);

  // Big Milestone Number
  const numY = isStory ? cy - 60 : cy + 25;
  const label = opts.milestoneText;
  const fontSize = label.length >= 6 ? 150 : label.length >= 4 ? 196 : 230;
  ctx.font = `700 ${fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;

  if (opts.template === "aurelia") {
    const tGrad = ctx.createLinearGradient(cx - 240, numY - 120, cx + 240, numY + 20);
    tGrad.addColorStop(0, "#f8e294");
    tGrad.addColorStop(0.5, "#e5c158");
    tGrad.addColorStop(1, "#fff1be");
    ctx.fillStyle = tGrad;
  } else {
    ctx.fillStyle = p.text;
  }
  ctx.fillText(label, cx, numY);

  // "FOLLOWERS" Subtitle
  const subY = numY + (isStory ? 95 : 80);
  ctx.fillStyle = p.accent;
  ctx.font = '700 34px "JetBrains Mono", "Courier New", monospace';
  ctx.fillText("FOLLOWERS ON INSTAGRAM", cx, subY);

  // Exact live counter badge
  ctx.fillStyle = p.muted;
  ctx.font = '500 26px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${opts.exactCount.toLocaleString()} real supporters & counting`, cx, subY + 52);

  // Editorial Divider
  const divY = subY + (isStory ? 130 : 102);
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 120, divY);
  ctx.lineTo(cx + 120, divY);
  ctx.stroke();

  // Creator Thank-You Tagline (wrapped cleanly)
  ctx.fillStyle = p.text;
  ctx.font = 'italic 36px Georgia, "Times New Roman", serif';
  const words = (opts.tagline.trim() || "Grateful for every single one of you.").split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > W - pad * 2 - 140) {
      if (line) lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  lines.slice(0, 3).forEach((l, idx) => {
    ctx.fillText(l, cx, divY + 72 + idx * 50);
  });

  // Footer Handle + ViraloKit signature
  const footY = H - pad - (isStory ? 90 : 62);
  ctx.fillStyle = p.text;
  ctx.font = '600 30px system-ui, -apple-system, sans-serif';
  ctx.fillText(`@${opts.username.replace(/^@/, "")}`, cx, footY - 36);

  ctx.fillStyle = p.muted;
  ctx.font = '500 19px "JetBrains Mono", "Courier New", monospace';
  ctx.fillText("SHARED VIA VIRALOKIT STUDIO", cx, footY);
}

export function MilestoneCelebrationModal({
  open,
  onClose,
  username,
  followersCount,
  defaultMilestone,
}: {
  open: boolean;
  onClose: () => void;
  username: string;
  followersCount: number;
  defaultMilestone: number | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [template, setTemplate] = useState<TemplateId>("obsidian");
  const [format, setFormat] = useState<ShareFormat>("POST");
  const [selectedMilestone, setSelectedMilestone] = useState<number | "EXACT">(
    defaultMilestone || "EXACT"
  );
  const [tagline, setTagline] = useState<string>(
    "Thank you for being part of this journey. Just getting started!"
  );
  const [caption, setCaption] = useState<string>("");
  const [isPublishing, setIsPublishing] = useState<ShareFormat | null>(null);

  useEffect(() => {
    if (defaultMilestone) {
      setSelectedMilestone(defaultMilestone);
    } else {
      setSelectedMilestone("EXACT");
    }
  }, [defaultMilestone, open]);

  const milestoneText =
    selectedMilestone === "EXACT"
      ? followersCount.toLocaleString()
      : formatMilestoneLabel(selectedMilestone);

  useEffect(() => {
    const cleanUser = username.replace(/^@/, "") || "creator";
    setCaption(
      `🎉 We just hit ${milestoneText} followers on @${cleanUser}!\n\nThank you to everyone supporting, sharing, and growing with this community. Next stop: even bigger things ahead! 🚀\n\n#milestone #creator #instagramgrowth`
    );
  }, [milestoneText, username]);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    renderMilestoneCanvas(canvasRef.current, {
      template,
      format,
      username,
      milestoneText,
      exactCount: followersCount,
      tagline,
    });
  }, [open, template, format, username, milestoneText, followersCount, tagline]);

  if (!open) return null;

  const exportCanvasBlob = (targetFormat: ShareFormat): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const offscreen = document.createElement("canvas");
      renderMilestoneCanvas(offscreen, {
        template,
        format: targetFormat,
        username,
        milestoneText,
        exactCount: followersCount,
        tagline,
      });
      offscreen.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Could not generate PNG image."));
        },
        "image/png",
        1.0
      );
    });
  };

  const handleDownload = async () => {
    try {
      const blob = await exportCanvasBlob(format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `viralokit-milestone-${milestoneText.replace(/[^a-zA-Z0-9]/g, "")}-${format.toLowerCase()}.png`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Milestone card downloaded!");
    } catch (err: any) {
      toast.error(err?.message || "Failed to download card.");
    }
  };

  const handlePublishMilestone = async (targetType: ShareFormat) => {
    setIsPublishing(targetType);
    try {
      const blob = await exportCanvasBlob(targetType);
      const file = new File(
        [blob],
        `milestone-${Date.now()}.png`,
        { type: "image/png" }
      );
      const uploaded = await uploadMediaDirect(file);
      const res = await fetch("/api/meta/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaType: targetType === "STORIES" ? "STORIES" : "IMAGE",
          caption: targetType === "STORIES" ? "" : caption.trim(),
          imageUrls: [uploaded.secureUrl],
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Could not publish to Instagram.");
      }
      toast.success(
        targetType === "STORIES"
          ? "Milestone shared to your Instagram Story!"
          : "Milestone published to your Instagram Feed!"
      );
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Failed to publish milestone.");
    } finally {
      setIsPublishing(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-[18px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Celebration Header */}
        <div className="px-5 py-4 border-b border-[#e4e4e0] dark:border-[#262623] flex items-center justify-between gap-3 bg-gradient-to-r from-[#fc4c02]/10 via-transparent to-transparent">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#fc4c02] text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#fc4c02] block">
                Milestone Celebration Studio
              </span>
              <h2 className="text-lg sm:text-xl font-headline text-[#0f0f0e] dark:text-white truncate">
                Celebrate {milestoneText} Followers, @{username.replace(/^@/, "")}!
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full border border-[#e4e4e0] dark:border-[#262623] flex items-center justify-center text-[#6b6b66] hover:text-[#0f0f0e] dark:hover:text-white cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-5 max-h-[82vh] overflow-y-auto">
          {/* Left Canvas Preview */}
          <div className="lg:col-span-6 flex flex-col items-center justify-center bg-[#fafaf9] dark:bg-[#111110] rounded-[14px] border border-[#e4e4e0] dark:border-[#262623] p-4 space-y-3">
            <div className="inline-flex rounded-full border border-[#e4e4e0] dark:border-[#262623] p-0.5 bg-white dark:bg-[#181816] text-xs">
              <button
                type="button"
                onClick={() => setFormat("POST")}
                className={`px-3 py-1 rounded-full inline-flex items-center gap-1.5 cursor-pointer ${
                  format === "POST"
                    ? "bg-[#fc4c02] text-white font-medium"
                    : "text-[#6b6b66] dark:text-[#8e8e88]"
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" /> Feed Post (1:1)
              </button>
              <button
                type="button"
                onClick={() => setFormat("STORIES")}
                className={`px-3 py-1 rounded-full inline-flex items-center gap-1.5 cursor-pointer ${
                  format === "STORIES"
                    ? "bg-[#fc4c02] text-white font-medium"
                    : "text-[#6b6b66] dark:text-[#8e8e88]"
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" /> Story (9:16)
              </button>
            </div>

            <div className="w-full flex items-center justify-center">
              <canvas
                ref={canvasRef}
                className={`rounded-[12px] shadow-xl border border-black/10 ${
                  format === "STORIES" ? "max-h-[380px] w-auto" : "w-full max-w-[340px] h-auto"
                }`}
              />
            </div>
          </div>

          {/* Right Controls */}
          <div className="lg:col-span-6 space-y-4 text-xs">
            {/* Template Picker */}
            <div className="space-y-1.5">
              <span className="font-medium text-[#3a3a37] dark:text-[#c9c9c4] block">
                1. Choose Template Style
              </span>
              <div className="grid grid-cols-2 gap-2">
                {TEMPLATES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTemplate(t.id)}
                    className={`p-2.5 rounded-[10px] border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                      template === t.id
                        ? "border-[#fc4c02] bg-[#fc4c02]/10"
                        : "border-[#e4e4e0] dark:border-[#262623] hover:border-[#fc4c02]/50"
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-md border border-black/15 shrink-0"
                      style={{ background: t.swatch }}
                    />
                    <div className="min-w-0">
                      <div className="font-medium text-[#0f0f0e] dark:text-white truncate">
                        {t.name}
                      </div>
                      <div className="text-[10px] text-[#6b6b66] dark:text-[#8e8e88] truncate">
                        {t.desc}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Milestone Selector (Live Exact OR 1K..100M presets) */}
            <div className="space-y-1.5">
              <span className="font-medium text-[#3a3a37] dark:text-[#c9c9c4] block">
                2. Milestone Badge (Live: {followersCount.toLocaleString()})
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedMilestone("EXACT")}
                  className={`px-2.5 py-1 rounded-full font-mono text-[11px] border cursor-pointer ${
                    selectedMilestone === "EXACT"
                      ? "bg-[#0f0f0e] text-white dark:bg-[#fafaf9] dark:text-[#0f0f0e] border-transparent"
                      : "border-[#e4e4e0] dark:border-[#262623] text-[#6b6b66] dark:text-[#8e8e88]"
                  }`}
                >
                  Exact ({followersCount.toLocaleString()})
                </button>
                {[100, 500, 1_000, 2_000, 5_000, 10_000, 50_000, 100_000, 1_000_000, 10_000_000, 100_000_000].map(
                  (m) => {
                    const isUnlocked = followersCount >= m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setSelectedMilestone(m)}
                        className={`px-2.5 py-1 rounded-full font-mono text-[11px] border cursor-pointer inline-flex items-center gap-1 ${
                          selectedMilestone === m
                            ? "bg-[#fc4c02] text-white border-[#fc4c02]"
                            : isUnlocked
                              ? "border-[#1f9d55]/40 text-[#1f9d55] dark:text-[#34d399]"
                              : "border-[#e4e4e0] dark:border-[#262623] text-[#6b6b66] dark:text-[#8e8e88]"
                        }`}
                      >
                        {isUnlocked && <Check className="w-2.5 h-2.5" />}
                        {formatMilestoneLabel(m)}
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            {/* Thank You Tagline */}
            <div className="space-y-1">
              <label className="font-medium text-[#3a3a37] dark:text-[#c9c9c4] block">
                3. Thank-You Message on Card
              </label>
              <input
                type="text"
                maxLength={110}
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-[10px] px-3 py-2 text-xs text-[#0f0f0e] dark:text-white focus:outline-none focus:border-[#fc4c02]"
              />
            </div>

            {/* Feed Caption */}
            <div className="space-y-1">
              <label className="font-medium text-[#3a3a37] dark:text-[#c9c9c4] block">
                4. Post Caption (for Feed Post share)
              </label>
              <textarea
                rows={3}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="w-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-[10px] p-2.5 text-xs text-[#0f0f0e] dark:text-white focus:outline-none focus:border-[#fc4c02] resize-none"
              />
            </div>

            {/* Actions */}
            <div className="pt-2 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="accent"
                disabled={isPublishing !== null}
                onClick={() => handlePublishMilestone("POST")}
                className="flex-1 min-w-[140px] h-10 text-xs font-semibold gap-1.5"
              >
                {isPublishing === "POST" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>Publish Post</span>
              </Button>

              <Button
                type="button"
                variant="secondary"
                disabled={isPublishing !== null}
                onClick={() => handlePublishMilestone("STORIES")}
                className="flex-1 min-w-[140px] h-10 text-xs font-semibold gap-1.5"
              >
                {isPublishing === "STORIES" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Share2 className="w-3.5 h-3.5 text-[#fc4c02]" />
                )}
                <span>Share Story</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                disabled={isPublishing !== null}
                onClick={handleDownload}
                className="h-10 px-4 text-xs gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PNG</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
