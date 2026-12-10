"use client";

import React, { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Smartphone,
  Upload,
  X,
  Loader2,
  Layers,
  ArrowRight,
  CheckCircle,
  ChevronUp,
  ChevronDown,
  GalleryHorizontalEnd,
  Sliders,
} from "lucide-react";
import { toast } from "sonner";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Button } from "@/components/ui/button";
import { Header } from "@/components/layout/header";
import { Badge } from "@/components/ui/badge";
import { InstagramPostPreview } from "@/components/instagram/post-preview";

const MAX_SLIDES = 10;

interface Slide {
  id: string;
  file: File;
  preview: string;
  width: number;
  height: number;
}

type Mode = "carousel" | "stories";
type PreviewRatio = "1:1" | "4:5" | "9:16";

const RATIO_OPTIONS: { value: PreviewRatio; label: string; frame: string }[] = [
  { value: "1:1", label: "1:1 Square", frame: "aspect-square" },
  { value: "4:5", label: "4:5 Portrait", frame: "aspect-[4/5]" },
  { value: "9:16", label: "9:16 Story", frame: "aspect-[9/16]" },
];

async function uploadOne(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/cloudinary/upload", { method: "POST", body: form });
  const data = await res.json();
  if (!res.ok || !data?.success || !data?.asset?.secureUrl) {
    throw new Error(data?.error || "Upload failed.");
  }
  return data.asset.secureUrl as string;
}

export default function SlidesPage() {
  const [slides, setSlides] = useState<Slide[]>([]);
  const [caption, setCaption] = useState("");
  const [mode, setMode] = useState<Mode>("carousel");
  const [previewRatio, setPreviewRatio] = useState<PreviewRatio>("9:16");
  const [isPublishing, setIsPublishing] = useState(false);
  const [progress, setProgress] = useState("");
  const [lastResult, setLastResult] = useState<{ permalink?: string; count: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: accountData } = useQuery({
    queryKey: ["meta-account"],
    queryFn: async () => (await fetch("/api/meta/account")).json(),
  });

  const handleFiles = useCallback(async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const incoming = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
    if (incoming.length !== fileList.length) {
      toast.error("Only image files are allowed in this studio.");
    }

    const room = MAX_SLIDES - slides.length;
    if (room <= 0) {
      toast.error(`Maximum ${MAX_SLIDES} slides per post.`);
      return;
    }
    if (incoming.length > room) {
      toast.error(`Only ${MAX_SLIDES} slides are allowed. Extra files were skipped.`);
    }

    const next: Slide[] = [];
    for (const file of incoming.slice(0, room)) {
      try {
        const bitmap = await createImageBitmap(file);
        next.push({
          id: `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`,
          file,
          preview: URL.createObjectURL(file),
          width: bitmap.width,
          height: bitmap.height,
        });
      } catch {
        toast.error(`${file.name} could not be read as an image.`);
      }
    }
    setSlides((prev) => [...prev, ...next]);
  }, [slides.length]);

  const removeSlide = (id: string) => {
    setSlides((prev) => {
      const target = prev.find((s) => s.id === id);
      if (target) URL.revokeObjectURL(target.preview);
      return prev.filter((s) => s.id !== id);
    });
  };

  const moveSlide = (index: number, direction: -1 | 1) => {
    setSlides((prev) => {
      const next = [...prev];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const handlePublish = async () => {
    if (slides.length < 2) {
      toast.error("Add at least 2 slides. One slide is a normal post.");
      return;
    }
    if (mode === "carousel" && !caption.trim()) {
      toast.error("Add a caption for the carousel.");
      return;
    }

    setIsPublishing(true);
    setLastResult(null);
    try {
      if (mode === "carousel") {
        const urls: string[] = [];
        for (let i = 0; i < slides.length; i++) {
          setProgress(`Uploading slide ${i + 1} of ${slides.length}...`);
          // Upload the file exactly as it is. No ratio change, no crop.
          urls.push(await uploadOne(slides[i].file));
        }
        setProgress("Publishing carousel to Instagram...");
        const res = await fetch("/api/meta/publish", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mediaType: "CAROUSEL", caption: caption.trim(), imageUrls: urls }),
        });
        const data = await res.json();
        if (!res.ok || !data?.success) throw new Error(data?.error || "Carousel publish failed.");
        setLastResult({ permalink: data?.post?.permalink, count: urls.length });
        toast.success(`${urls.length}-slide carousel published with the original sizes.`);
      } else {
        const urls: string[] = [];
        for (let i = 0; i < slides.length; i++) {
          setProgress(`Uploading story slide ${i + 1} of ${slides.length}...`);
          urls.push(await uploadOne(slides[i].file));
        }
        for (let i = 0; i < urls.length; i++) {
          setProgress(`Posting story ${i + 1} of ${urls.length}...`);
          const res = await fetch("/api/meta/publish", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mediaType: "STORIES", caption: "", imageUrls: [urls[i]] }),
          });
          const data = await res.json();
          if (!res.ok || !data?.success) {
            throw new Error(`Story ${i + 1} failed: ${data?.error || "Unknown error"}`);
          }
          if (i < urls.length - 1) {
            await new Promise((resolve) => setTimeout(resolve, 1500));
          }
        }
        setLastResult({ count: urls.length });
        toast.success(`${urls.length} story slides posted.`);
      }
    } catch (err: any) {
      toast.error(err?.message || "Publish failed.");
    } finally {
      setIsPublishing(false);
      setProgress("");
    }
  };

  const frameClass = RATIO_OPTIONS.find((r) => r.value === previewRatio)?.frame ?? "aspect-[9/16]";

  return (
    <div className="flex min-h-screen bg-[#fafaf9] dark:bg-[#111110] text-[#0f0f0e] dark:text-[#f5f5f3] font-sans overflow-x-hidden">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0 pb-24 md:pb-0">
        <Header accountUsername={accountData?.username} isConnected={accountData?.connected} />

        <main className="flex-1 p-4 sm:p-6 max-w-6xl mx-auto w-full space-y-5">
          <div className="border-b border-[#e4e4e0] dark:border-[#262623] pb-5 space-y-1.5">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono text-[#fc4c02] uppercase tracking-wider">
              <Smartphone className="w-3.5 h-3.5" />
              <span>1080 × 1920 · 9:16</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-normal tracking-[-0.025em] text-[#0f0f0e] dark:text-white font-headline">
              9:16 Slide Studio
            </h1>
            <p className="text-sm text-[#6b6b66] dark:text-[#8e8e88] max-w-2xl">
              Add 2 to 10 full-screen slides and post them as one swipeable carousel or a story series.
              This is the vertical long post the normal Instagram app cannot make.
            </p>
          </div>

          {/* MODE PICKER */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode("carousel")}
              className={`text-left p-4 rounded-[14px] border transition-colors cursor-pointer ${
                mode === "carousel"
                  ? "border-[#fc4c02] bg-[#fc4c02]/5"
                  : "border-[#e4e4e0] dark:border-[#262623] bg-white dark:bg-[#181816]"
              }`}
            >
              <span className="flex items-center gap-2 text-sm font-medium text-[#0f0f0e] dark:text-white">
                <GalleryHorizontalEnd className="w-4 h-4 text-[#fc4c02]" />
                Feed carousel (swipeable)
              </span>
              <span className="block text-xs text-[#6b6b66] dark:text-[#8e8e88] mt-1">
                Slides post at their own size, in order. No crop, no ratio change. Best result: 1080 × 1920.
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMode("stories")}
              className={`text-left p-4 rounded-[14px] border transition-colors cursor-pointer ${
                mode === "stories"
                  ? "border-[#fc4c02] bg-[#fc4c02]/5"
                  : "border-[#e4e4e0] dark:border-[#262623] bg-white dark:bg-[#181816]"
              }`}
            >
              <span className="flex items-center gap-2 text-sm font-medium text-[#0f0f0e] dark:text-white">
                <Layers className="w-4 h-4 text-[#fc4c02]" />
                Story series (true 9:16)
              </span>
              <span className="block text-xs text-[#6b6b66] dark:text-[#8e8e88] mt-1">
                Each slide becomes one story, in order. Full 1080 × 1920, no crop. Caption is not used.
              </span>
            </button>
          </div>

          {/* PREVIEW RATIO PILLS (same as Create > Carousel) */}
          {mode === "carousel" && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 sm:px-4 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623]">
              <span className="text-xs font-medium text-[#6b6b66] dark:text-[#8e8e88] flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5" />
                Preview Aspect Ratio:
              </span>
              <div className="flex items-center gap-2">
                {RATIO_OPTIONS.map((ratio) => (
                  <button
                    key={ratio.value}
                    type="button"
                    onClick={() => setPreviewRatio(ratio.value)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                      previewRatio === ratio.value
                        ? "bg-[#fc4c02]/10 text-[#fc4c02] border border-[#fc4c02]/40"
                        : "text-[#6b6b66] dark:text-[#8e8e88] border border-[#e4e4e0] dark:border-[#262623] hover:text-[#0f0f0e] dark:hover:text-white"
                    }`}
                  >
                    {ratio.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* SLIDES */}
          <div className="p-4 sm:p-6 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-medium text-[#0f0f0e] dark:text-white">
                Slides ({slides.length}/{MAX_SLIDES})
              </h2>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={slides.length >= MAX_SLIDES}
                className="text-xs gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                Add images
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  void handleFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>

            {slides.length === 0 ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[180px] rounded-[12px] border-2 border-dashed border-[#e4e4e0] dark:border-[#262623] flex flex-col items-center justify-center gap-2 text-[#6b6b66] dark:text-[#8e8e88] hover:border-[#fc4c02] transition-colors cursor-pointer p-6"
              >
                <Upload className="w-6 h-6" />
                <span className="text-sm font-medium">Tap to add 2–10 slides</span>
                <span className="text-xs text-center">Best result: 1080 × 1920 pixels each</span>
              </button>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {slides.map((slide, index) => (
                  <div
                    key={slide.id}
                    className="rounded-[10px] overflow-hidden border border-[#e4e4e0] dark:border-[#262623] bg-[#fafaf9] dark:bg-[#111110]"
                  >
                    <div className={`relative ${frameClass} bg-black`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={slide.preview} alt={`Slide ${index + 1}`} className="w-full h-full object-contain" />
                      <span className="absolute top-1.5 left-1.5 text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/70 text-white">
                        {index + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeSlide(slide.id)}
                        aria-label={`Remove slide ${index + 1}`}
                        className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="p-1.5 space-y-1">
                      <p className="text-[10px] font-mono text-[#6b6b66] dark:text-[#8e8e88] truncate">
                        {slide.width}×{slide.height}
                      </p>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveSlide(index, -1)}
                          disabled={index === 0}
                          aria-label="Move slide up"
                          className="flex-1 h-7 rounded border border-[#e4e4e0] dark:border-[#262623] flex items-center justify-center disabled:opacity-40 cursor-pointer"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSlide(index, 1)}
                          disabled={index === slides.length - 1}
                          aria-label="Move slide down"
                          className="flex-1 h-7 rounded border border-[#e4e4e0] dark:border-[#262623] flex items-center justify-center disabled:opacity-40 cursor-pointer"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

          </div>

          {/* CAPTION (carousel only) */}
          {mode === "carousel" && (
            <div className="p-4 sm:p-6 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="carousel-caption" className="text-sm font-medium text-[#0f0f0e] dark:text-white">
                  Caption
                </label>
                <span className="text-[11px] font-mono text-[#6b6b66] dark:text-[#8e8e88]">
                  {caption.length}/2200
                </span>
              </div>
              <textarea
                id="carousel-caption"
                value={caption}
                onChange={(e) => setCaption(e.target.value.slice(0, 2200))}
                rows={4}
                placeholder="Write the caption for the whole carousel..."
                className="w-full rounded-[10px] border border-[#e4e4e0] dark:border-[#262623] bg-[#fafaf9] dark:bg-[#111110] p-3 text-sm focus:outline-none focus:border-[#fc4c02]"
              />
              <p className="text-[11px] text-[#6b6b66] dark:text-[#8e8e88]">
                Instagram does not allow a caption edit after publishing. Check it before you post.
              </p>
            </div>
          )}

          {/* PREVIEW STRIP + LIVE PHONE PREVIEW */}
          {slides.length > 0 && (
            <div className="p-4 sm:p-6 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-medium text-[#0f0f0e] dark:text-white">
                  {mode === "carousel" ? "Preview" : "Story preview"}
                </h2>
                <Badge variant="secondary" className="text-[10px] py-0.5 px-2">
                  {mode === "carousel" ? previewRatio : "9:16"}
                </Badge>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-4 items-start">
                <div className="flex gap-3 overflow-x-auto pb-1 snap-x">
                  {slides.map((slide, index) => (
                    <div key={slide.id} className="w-[132px] shrink-0 snap-start">
                      <div className={`relative ${frameClass} rounded-[10px] overflow-hidden border border-[#e4e4e0] dark:border-[#262623] bg-black`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={slide.preview} alt={`Preview ${index + 1}`} className="w-full h-full object-contain" />
                        <Badge variant="secondary" className="absolute bottom-1.5 left-1.5 text-[10px] py-0 px-1.5">
                          {index + 1}/{slides.length}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>

                {mode === "carousel" && (
                  <div className="w-full lg:w-[300px] lg:justify-self-end">
                    <InstagramPostPreview
                      username={accountData?.username || "creator_handle"}
                      avatarUrl={accountData?.profilePictureUrl}
                      mediaType="CAROUSEL"
                      imageUrls={slides.map((s) => s.preview)}
                      caption={caption}
                      aspectRatio={previewRatio}
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PUBLISH */}
          <div className="p-4 sm:p-6 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-3">
            <Button
              type="button"
              onClick={handlePublish}
              disabled={isPublishing || slides.length < 2}
              className="w-full h-11 text-sm gap-2 rounded-[10px] font-bold bg-[#fc4c02] hover:bg-[#e04300] text-white cursor-pointer"
            >
              {isPublishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
              <span>
                {isPublishing
                  ? progress || "Publishing..."
                  : mode === "carousel"
                    ? `Post ${slides.length || 0}-slide 9:16 carousel`
                    : `Post ${slides.length || 0} story slides`}
              </span>
            </Button>
            {slides.length === 1 && (
              <p className="text-xs text-[#6b6b66] dark:text-[#8e8e88]">Add one more slide to turn this into a carousel.</p>
            )}
            {lastResult && (
              <div className="rounded-[10px] border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs space-y-1">
                <p className="flex items-center gap-1.5 text-emerald-500 font-medium">
                  <CheckCircle className="w-3.5 h-3.5" />
                  {lastResult.count} slide(s) posted.
                </p>
                <div className="flex items-center gap-3">
                  <Link href="/posts" className="text-[#fc4c02] hover:underline">
                    Open Posts &amp; Reels
                  </Link>
                  {lastResult.permalink && (
                    <a href={lastResult.permalink} target="_blank" rel="noreferrer" className="text-[#fc4c02] hover:underline">
                      View on Instagram
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      <MobileNav />
    </div>
  );
}
