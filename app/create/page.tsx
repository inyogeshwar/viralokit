"use client";

import React, { useState, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  UploadCloud,
  Sparkles,
  Layers,
  Image as ImageIcon,
  Film,
  Trash2,
  MoveLeft,
  MoveRight,
  Send,
  Loader2,
  CheckCircle2,
  RefreshCw,
  Wand2,
  Hash,
  AlertCircle,
  Calendar,
  Bookmark,
  Plus,
  X,
  Sliders,
  Check,
  ShieldCheck,
  Eye,
  Info,
  Clock,
  Link as LinkIcon,
  Music,
  Volume2,
  MapPin,
} from "lucide-react";
import { toast } from "sonner";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Header } from "@/components/layout/header";
import { InstagramPostPreview } from "@/components/instagram/post-preview";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ImageAnalysisResult } from "@/lib/ai/image-analysis";
import { HOOK_FORMULAS, scoreHook } from "@/lib/ai/hooks-data";
import { humanizeCaption } from "@/lib/ai/humanizer";
import { lintInstagramCaption } from "@/lib/ai/caption-linter";
import { DateTimePicker, formatIndianDateTimeDisplay } from "@/components/ui/date-time-picker";
import { uploadMediaDirect } from "@/lib/cloudinary/client-upload";

function sanitizeCaption(text: string): string {
  if (!text) return "";
  const trimmed = text.trim();
  if (trimmed.startsWith("{") && (trimmed.includes('"caption"') || trimmed.includes("'caption'"))) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && parsed.caption) return String(parsed.caption);
    } catch {
      const match = trimmed.match(/"caption"\s*:\s*"([\s\S]*?)(?:"\s*,\s*"(?:cta|hashtags)"|"$|(?<!\\)")/);
      if (match && match[1]) {
        return match[1].replace(/\\n/g, "\n").replace(/\\"/g, '"').trim();
      }
    }
  }
  return text;
}

// Converts Date to local format "YYYY-MM-DDTHH:mm" for HTML5 datetime-local input
function formatToLocalDateTimeInput(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

// Formats a local date-time string into Indian Standard Time (IST) 12-hour AM/PM format
function formatIndianDateTime(isoOrLocalString: string): string {
  if (!isoOrLocalString) return "";
  try {
    const d = new Date(isoOrLocalString);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return isoOrLocalString;
  }
}

// Relative countdown in human-friendly format
function getRelativeTimeIST(isoOrLocalString: string): string {
  if (!isoOrLocalString) return "";
  try {
    const target = new Date(isoOrLocalString).getTime();
    const diffMs = target - Date.now();
    if (diffMs <= 0) return "Right now";
    const diffMins = Math.round(diffMs / (60 * 1000));
    if (diffMins < 60) return `in ${diffMins} min${diffMins > 1 ? "s" : ""}`;
    const diffHours = Math.floor(diffMins / 60);
    const remMins = diffMins % 60;
    if (diffHours < 24) {
      return `in ${diffHours}h ${remMins > 0 ? `${remMins}m` : ""}`;
    }
    const days = Math.floor(diffHours / 24);
    return `in ${days} day${days > 1 ? "s" : ""}`;
  } catch {
    return "";
  }
}

// Quick Indian Time presets generator
function getPresetTime(type: "15m" | "30m" | "1h" | "tonight" | "tomorrow_morning" | "tomorrow_evening"): string {
  const now = new Date();
  if (type === "15m") {
    return formatToLocalDateTimeInput(new Date(now.getTime() + 15 * 60 * 1000));
  }
  if (type === "30m") {
    return formatToLocalDateTimeInput(new Date(now.getTime() + 30 * 60 * 1000));
  }
  if (type === "1h") {
    return formatToLocalDateTimeInput(new Date(now.getTime() + 60 * 60 * 1000));
  }
  if (type === "tonight") {
    const tonight = new Date();
    tonight.setHours(21, 0, 0, 0); // 9:00 PM
    if (tonight.getTime() <= now.getTime()) {
      tonight.setHours(22, 0, 0, 0); // 10:00 PM
    }
    return formatToLocalDateTimeInput(tonight);
  }
  if (type === "tomorrow_morning") {
    const tmrw = new Date();
    tmrw.setDate(tmrw.getDate() + 1);
    tmrw.setHours(9, 0, 0, 0); // 9:00 AM
    return formatToLocalDateTimeInput(tmrw);
  }
  if (type === "tomorrow_evening") {
    const tmrw = new Date();
    tmrw.setDate(tmrw.getDate() + 1);
    tmrw.setHours(19, 0, 0, 0); // 7:00 PM
    return formatToLocalDateTimeInput(tmrw);
  }
  return formatToLocalDateTimeInput(new Date(now.getTime() + 60 * 60 * 1000));
}

export default function CreatePostPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form State
  const [postType, setPostType] = useState<"IMAGE" | "CAROUSEL" | "REELS" | "STORIES">("IMAGE");
  const [aspectRatio, setAspectRatio] = useState<"1:1" | "4:5" | "9:16">("4:5");
  const [images, setImages] = useState<string[]>([]);
  const [caption, setCaption] = useState("");
  const [hashtags, setHashtags] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState("");
  const [scheduledFor, setScheduledFor] = useState<string>("");
  const [isAiGenerated, setIsAiGenerated] = useState<boolean>(false);
  const [locationId, setLocationId] = useState<string>("");
  const [locationQuery, setLocationQuery] = useState<string>("");
  const [locationResults, setLocationResults] = useState<Array<{ id: string; name: string; city?: string; country?: string; hasCoordinates?: boolean }>>([]);
  const [locationSearchUrl, setLocationSearchUrl] = useState("");
  const [isSearchingLocation, setIsSearchingLocation] = useState(false);
  const [locationNote, setLocationNote] = useState<string>("");
  const [audioQuery, setAudioQuery] = useState<string>("");
  const [audioType, setAudioType] = useState<"music" | "original_sound">("music");
  const [audioTracks, setAudioTracks] = useState<
    Array<{
      audio_id: string;
      title: string;
      display_artist: string;
      duration_in_ms: number;
      audio_type: string;
      cover_artwork_thumbnail_uri?: string | null;
      download_url?: string | null;
    }>
  >([]);
  const [selectedAudio, setSelectedAudio] = useState<{
    audioId: string;
    title: string;
    artist: string;
    audioVolume: number;
    videoVolume: number;
  } | null>(null);
  const [isSearchingAudio, setIsSearchingAudio] = useState(false);
  const [audioNote, setAudioNote] = useState<string>("");
  const [audioRequiresFb, setAudioRequiresFb] = useState(false);
  const [captionPresets, setCaptionPresets] = useState<Array<{ id: string; label: string; caption: string; hashtags: string[] }>>([]);
  const [bulkLinksText, setBulkLinksText] = useState<string>("");
  const [showBulkQueue, setShowBulkQueue] = useState(false);
  const [customPrompt, setCustomPrompt] = useState("");
  const [mediaUrlInput, setMediaUrlInput] = useState("");
  const [showUrlInput, setShowUrlInput] = useState(false);

  // Load saved creator theme from settings if available
  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("viralokit_creator_theme");
      if (saved) setCustomPrompt(saved);
      const savedKey = localStorage.getItem("viralokit_gemini_api_key");
      if (savedKey) setUserGeminiKey(savedKey);
      const savedModel = localStorage.getItem("viralokit_gemini_model");
      if (savedModel && savedModel !== "gemini-1.5-flash" && savedModel !== "openrouter/free") {
        setSelectedModel(savedModel);
      } else {
        setSelectedModel("gemini-3.5-flash");
      }
      try {
        const rawPresets = localStorage.getItem("viralokit_caption_presets");
        if (rawPresets) {
          const parsed = JSON.parse(rawPresets);
          if (Array.isArray(parsed)) setCaptionPresets(parsed);
        }
      } catch {}
    }
  }, []);

  // AI & Upload States
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<Record<string, "uploading" | "done" | "error">>({});
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGeneratingCaption, setIsGeneratingCaption] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<ImageAnalysisResult | null>(null);
  const [selectedTone, setSelectedTone] = useState("Creator");
  const [selectedModel, setSelectedModel] = useState("gemini-3.5-flash");
  const [userGeminiKey, setUserGeminiKey] = useState<string>("");
  const [selectedHookFormulaId, setSelectedHookFormulaId] = useState<number | null>(null);
  const [showFeedInspector, setShowFeedInspector] = useState(true);
  const [publishStatus, setPublishStatus] = useState<
    "idle" | "uploading" | "creating_container" | "processing" | "publishing" | "published" | "failed"
  >("idle");

  // Real-time Hook Score & Caption Linter (Jake Schincariol 125-char algorithm logic)
  const hookScore = useMemo(() => {
    const firstLine = (caption || "").split("\n")[0] || "";
    return scoreHook(firstLine);
  }, [caption]);

  const lintReport = useMemo(() => {
    return lintInstagramCaption(caption || "");
  }, [caption]);

  // Fetch Connected Account Info
  const { data: accountData } = useQuery({
    queryKey: ["meta-account"],
    queryFn: async () => {
      const res = await fetch("/api/meta/account");
      return res.json();
    },
  });

  // Fetch Dynamic Free Models
  const { data: modelsData, isLoading: isModelsLoading } = useQuery({
    queryKey: ["ai-models"],
    queryFn: async () => {
      const res = await fetch("/api/ai/models");
      return res.json();
    },
  });

  // Client-side image optimizer to stay well below Vercel's 4.5MB limit
  const optimizeImageForUpload = async (file: File): Promise<File | Blob> => {
    if (file.size <= 1.2 * 1024 * 1024) return file;
    if (!file.type.startsWith("image/") || file.type.includes("gif") || file.type.includes("svg")) return file;

    return new Promise((resolve) => {
      let resolved = false;
      let objectUrl = "";

      const safeResolve = (res: File | Blob) => {
        if (!resolved) {
          resolved = true;
          clearTimeout(timeoutId);
          try {
            if (objectUrl) URL.revokeObjectURL(objectUrl);
          } catch {}
          resolve(res);
        }
      };

      // 3.5s timeout safety: if canvas or image decoding hangs, don't stall upload
      const timeoutId = setTimeout(() => {
        safeResolve(file);
      }, 3500);

      try {
        objectUrl = URL.createObjectURL(file);
      } catch {
        safeResolve(file);
        return;
      }

      const img = new Image();
      img.onload = () => {
        try {
          const maxDimension = 1920;
          let { width, height } = img;

          if (width > maxDimension || height > maxDimension) {
            if (width > height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }

          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            safeResolve(file);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);

          canvas.toBlob(
            (blob) => {
              if (blob && blob.size < file.size) {
                safeResolve(new File([blob], file.name.replace(/\.[^/.]+$/, ".jpg"), { type: "image/jpeg" }));
              } else {
                safeResolve(file);
              }
            },
            "image/jpeg",
            0.88
          );
        } catch {
          safeResolve(file);
        }
      };
      img.onerror = () => {
        safeResolve(file);
      };
      img.src = objectUrl;
    });
  };

  // Auto-populate hook from AI audit blueprint if passed in URL
  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const incomingHook = params.get("hook");
      if (incomingHook) {
        setCaption((prev) => (prev ? prev : `${incomingHook}\n\n`));
      }
    }
  }, []);

  // Process files with instant optimistic local preview + sequential CDN sync
  const processAndUploadFiles = async (files: FileList | File[]) => {
    const fileList = Array.from(files);
    if (fileList.length === 0) return;

    let effectivePostType = postType;
    if (effectivePostType === "IMAGE" && fileList.length > 1) {
      toast.info("Switched to Carousel mode for multiple images.");
      effectivePostType = "CAROUSEL";
      setPostType("CAROUSEL");
    }

    if (effectivePostType === "CAROUSEL" && images.length + fileList.length > 10) {
      toast.error("Instagram carousels support a maximum of 10 images.");
      return;
    }

    if ((effectivePostType === "REELS" || effectivePostType === "STORIES" || effectivePostType === "IMAGE") && fileList.length > 1) {
      toast.error(`Only 1 file can be uploaded for ${effectivePostType}.`);
      return;
    }

    if (effectivePostType === "REELS") {
      const f = fileList[0];
      if (!f.type.startsWith("video/") && !/\.(mp4|mov|webm|m4v)$/i.test(f.name)) {
        toast.error("Instagram Reels only support video files (MP4, MOV).");
        return;
      }
    } else if (effectivePostType === "IMAGE" || effectivePostType === "CAROUSEL") {
      const hasVideo = fileList.some((f) => f.type.startsWith("video/") || /\.(mp4|mov|webm|m4v)$/i.test(f.name));
      if (hasVideo) {
        toast.error("Feed posts & Carousels support images only. Switch to Reels or Stories for video.");
        return;
      }
    }

    // 1. INSTANT LOCAL PREVIEWS: Shows thumbnails in editor & Live Phone Preview IMMEDIATELY!
    const localPreviews = fileList.map((file) => URL.createObjectURL(file));

    if (effectivePostType === "IMAGE" || effectivePostType === "REELS" || effectivePostType === "STORIES") {
      setImages([localPreviews[0]]);
    } else {
      setImages((prev) => [...prev, ...localPreviews].slice(0, 10));
    }

    // Mark newly selected previews as actively syncing to CDN
    setUploadProgress((prev) => {
      const next = { ...prev };
      localPreviews.forEach((url) => {
        next[url] = "uploading";
      });
      return next;
    });

    setIsUploading(true);
    let successCount = 0;

    try {
      for (let i = 0; i < fileList.length; i++) {
        const file = fileList[i];
        const localUrl = localPreviews[i];

        toast.loading(`Uploading slide ${i + 1} of ${fileList.length} to Cloudinary...`, { id: "upload-toast" });

        try {
          const optimized = await optimizeImageForUpload(file);
          let uploadedUrl = "";

          if (optimized.type.startsWith("video/") || optimized.size > 3.5 * 1024 * 1024) {
            const direct = await uploadMediaDirect(optimized);
            uploadedUrl = direct.secureUrl;
          } else {
            const formData = new FormData();
            formData.append("file", optimized);

            const res = await fetch("/api/cloudinary/upload", {
              method: "POST",
              body: formData,
            });

            if (!res.ok) {
              const rawText = await res.text();
              let errText = `Upload failed for ${file.name}`;
              try {
                const parsed = JSON.parse(rawText);
                errText = parsed.error || errText;
              } catch {
                if (rawText.includes("Request Entity Too Large") || res.status === 413) {
                  const fallback = await uploadMediaDirect(optimized);
                  uploadedUrl = fallback.secureUrl;
                }
              }
              if (!uploadedUrl) throw new Error(errText);
            } else {
              const data = await res.json();
              uploadedUrl = data.assets?.[0]?.secureUrl || data.asset?.secureUrl || "";
            }
          }

          if (!uploadedUrl) {
            throw new Error("No secure URL returned from upload.");
          }

          // Swap local preview URL with secure Cloudinary CDN URL immediately
          setImages((prev) =>
            prev.map((img) => (img === localUrl ? uploadedUrl : img))
          );

          setUploadProgress((prev) => ({
            ...prev,
            [localUrl]: "done",
            [uploadedUrl]: "done",
          }));

          successCount++;
        } catch (slideErr: any) {
          console.error(`Slide ${i + 1} upload failed:`, slideErr);
          setUploadProgress((prev) => ({
            ...prev,
            [localUrl]: "error",
          }));
          toast.error(`Slide ${i + 1} upload failed: ${slideErr?.message || "CDN error"}`, {
            id: `upload-err-${i}`,
          });
        }
      }

      if (successCount === fileList.length) {
        toast.success(`Successfully uploaded all ${successCount} slide(s) to Cloudinary CDN!`, { id: "upload-toast" });
      } else if (successCount > 0) {
        toast.info(`${successCount} of ${fileList.length} slide(s) uploaded. Remove failed slides before publishing.`, { id: "upload-toast" });
      } else {
        toast.error("Failed to upload slides to CDN. Please check connection and try again.", { id: "upload-toast" });
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to upload images.", { id: "upload-toast" });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      processAndUploadFiles(e.target.files);
    }
  };

  const handleAddMediaUrl = async () => {
    const rawUrl = mediaUrlInput.trim();
    if (!rawUrl) return;
    if (!rawUrl.startsWith("http://") && !rawUrl.startsWith("https://")) {
      toast.error("Please enter a valid HTTP or HTTPS media URL.");
      return;
    }

    let finalUrl = rawUrl;
    setIsUploading(true);
    try {
      const res = await fetch("/api/cloudinary/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: rawUrl }),
      });
      const data = await res.json();
      if (res.ok && data?.success && data?.asset?.secureUrl) {
        finalUrl = data.asset.secureUrl;
      }
    } catch {
      // Keep original direct URL as fallback if CDN mirror fails
    } finally {
      setIsUploading(false);
    }

    if (postType === "REELS" || postType === "STORIES") {
      setImages([finalUrl]);
    } else if (postType === "IMAGE" && images.length >= 1) {
      toast.info("Switched to Carousel mode for multiple images.");
      setPostType("CAROUSEL");
      setImages((prev) => [...prev, finalUrl].slice(0, 10));
    } else {
      setImages((prev) => [...prev, finalUrl].slice(0, 10));
    }

    setMediaUrlInput("");
    setShowUrlInput(false);
    toast.success(finalUrl !== rawUrl ? "Media fetched & synced to CDN!" : "Media URL added!");
  };

  // Reordering carousel slides
  const handleSaveCaptionPreset = () => {
    const cleanCap = caption.trim();
    if (!cleanCap && hashtags.length === 0) {
      toast.error("Write a caption or add hashtags first to save a preset.");
      return;
    }
    const label = cleanCap ? cleanCap.split("\n")[0].slice(0, 28) : hashtags.slice(0, 2).join(" ");
    const next = [
      { id: String(Date.now()), label, caption: cleanCap, hashtags },
      ...captionPresets,
    ].slice(0, 12);
    setCaptionPresets(next);
    try {
      localStorage.setItem("viralokit_caption_presets", JSON.stringify(next));
    } catch {}
    toast.success("Saved caption & hashtag preset!");
  };

  const handleDeleteCaptionPreset = (id: string) => {
    const next = captionPresets.filter((p) => p.id !== id);
    setCaptionPresets(next);
    try {
      localStorage.setItem("viralokit_caption_presets", JSON.stringify(next));
    } catch {}
  };

  const parsedBulkUrls = useMemo(() => {
    return bulkLinksText
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter((s) => s.startsWith("http://") || s.startsWith("https://"));
  }, [bulkLinksText]);

  const handleSearchLocation = async (q: string) => {
    const trimmed = q.trim();
    if (/^\d+$/.test(trimmed)) {
      setLocationId(trimmed);
      setLocationResults([]);
      setLocationNote(`Using Location ID: ${trimmed}`);
      return;
    }
    if (trimmed.length < 2) {
      setLocationResults([]);
      setLocationNote("");
      setLocationSearchUrl("");
      return;
    }
    setIsSearchingLocation(true);
    setLocationNote("");
    setLocationSearchUrl("");
    try {
      const res = await fetch(`/api/meta/locations?q=${encodeURIComponent(trimmed)}`);
      const data = await res.json();
      const places = data.places || [];
      setLocationResults(places);
      if (data.facebookSearchUrl) {
        setLocationSearchUrl(String(data.facebookSearchUrl));
      }
      if (places.length === 1 && (trimmed.includes("facebook.com") || trimmed.includes("fb.com"))) {
        setLocationId(places[0].id);
        setLocationNote(`Selected: ${places[0].name} (ID: ${places[0].id})`);
      } else if (data.message && places.length === 0) {
        setLocationNote(data.message);
      }
    } catch {
      setLocationNote("Could not search locations.");
    } finally {
      setIsSearchingLocation(false);
    }
  };

  const handleSearchAudio = async (q = audioQuery) => {
    setIsSearchingAudio(true);
    setAudioNote("");
    setAudioRequiresFb(false);
    try {
      const res = await fetch(
        `/api/meta/audio?audioType=${audioType}${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ""}`
      );
      const data = await res.json();
      setAudioTracks(data.tracks || []);
      if (data.requiresFacebookLogin) {
        setAudioRequiresFb(true);
      }
      if (data.message && (!data.tracks || data.tracks.length === 0)) {
        setAudioNote(data.message);
      }
    } catch {
      setAudioNote("Could not search Reels audio.");
    } finally {
      setIsSearchingAudio(false);
    }
  };

  const moveImage = (index: number, direction: "left" | "right") => {
    const newIndex = direction === "left" ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= images.length) return;
    const copy = [...images];
    const temp = copy[index];
    copy[index] = copy[newIndex];
    copy[newIndex] = temp;
    setImages(copy);
  };

  const removeImage = (index: number) => {
    const target = images[index];
    if (target && target.startsWith("blob:")) {
      try {
        URL.revokeObjectURL(target);
      } catch {}
    }
    setImages((prev) => prev.filter((_, i) => i !== index));
    if (target) {
      setUploadProgress((prev) => {
        const copy = { ...prev };
        delete copy[target];
        return copy;
      });
    }
  };

  const handlePurgeFromCloudinary = async () => {
    try {
      toast.loading("Purging images from Cloudinary to free CDN space...", { id: "purge-cdn" });
      const res = await fetch("/api/cloudinary/cleanup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_all" }),
      });
      const data = await res.json();
      if (data.success) {
        setImages([]);
        toast.success(data.message || "All uploads purged from Cloudinary! CDN quota freed.", { id: "purge-cdn" });
      } else {
        toast.error(data.error || "Failed to purge CDN media", { id: "purge-cdn" });
      }
    } catch {
      toast.error("Network error while purging CDN storage", { id: "purge-cdn" });
    }
  };

  // AI Image Analysis
  const handleAnalyzeImage = async () => {
    if (images.length === 0) {
      toast.error("Please upload an image first to analyze.");
      return;
    }

    if (isUploading || images[0].startsWith("blob:")) {
      toast.info("Please wait a moment for the image to finish syncing to CDN before AI analysis.");
      return;
    }

    setIsAnalyzing(true);
    try {
      const res = await fetch("/api/ai/analyze-image", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(userGeminiKey ? { "x-gemini-api-key": userGeminiKey } : {}),
        },
        body: JSON.stringify({
          imageUrl: images[0],
          modelId: selectedModel,
          apiKey: userGeminiKey || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || "Failed to analyze image");
      }

      setAnalysisResult(data);
      toast.success("AI Image Analysis complete!");
    } catch (err: any) {
      toast.error(err?.message || "AI Analysis unavailable. Check your Gemini API key in Settings.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  // AI Caption Generation
  const handleGenerateCaption = async (action: string = "generate") => {
    setIsGeneratingCaption(true);
    try {
      const context = analysisResult
        ? `Subject: ${analysisResult.subject}. Mood: ${analysisResult.mood}. Style: ${analysisResult.style}. Keywords: ${analysisResult.keywords.join(", ")}`
        : "Visual creator Instagram post.";

      const res = await fetch("/api/ai/generate-caption", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(userGeminiKey ? { "x-gemini-api-key": userGeminiKey } : {}),
        },
        body: JSON.stringify({
          imageUrl: images.length > 0 ? images[0] : undefined,
          customPrompt: customPrompt.trim() || undefined,
          context,
          tone: selectedTone,
          action,
          currentCaption: caption,
          modelId: selectedModel,
          apiKey: userGeminiKey || undefined,
          hookFormulaId: selectedHookFormulaId || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || "Caption generation failed");
      }

      const cleanCaption = sanitizeCaption(data.caption);
      setCaption(cleanCaption);
      if (Array.isArray(data.hashtags) && data.hashtags.length > 0) {
        setHashtags(data.hashtags.slice(0, 5));
      }
      toast.success(
        data.hookScore?.grade === "STRONG"
          ? `Generated with Hook Score: ${data.hookScore.score}/100 (Strong)!`
          : "Caption generated with AI!"
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to generate caption.");
    } finally {
      setIsGeneratingCaption(false);
    }
  };

  // Instant Anti-AI Slop Humanizer (Strips buzzwords & em dashes)
  const handleHumanize = () => {
    if (!caption) {
      toast.error("Write or generate a caption first.");
      return;
    }
    const res = humanizeCaption(caption);
    setCaption(res.humanized);
    if (res.flaggedWords.length > 0) {
      toast.success(`Humanized! Cleaned AI words: ${res.flaggedWords.join(", ")}`);
    } else {
      toast.success("Caption is already 100% human-grade!");
    }
  };

  // Publish Post Flow
  const handlePublish = async () => {
    if (images.length === 0) {
      toast.error("Please upload at least one image before publishing.");
      return;
    }

    if (isUploading) {
      toast.error("Please wait for all images to finish syncing to Cloudinary CDN.");
      return;
    }

    if (images.some((img) => img.startsWith("blob:"))) {
      toast.error("Some slides haven't finished uploading to CDN. Please wait or remove failed slides.");
      return;
    }

    if (postType === "CAROUSEL" && images.length < 2) {
      toast.error("Instagram carousel posts require at least 2 images (up to 10).");
      return;
    }

    if (!accountData?.connected) {
      toast.error("No Instagram account connected. Please visit Settings to connect.");
      return;
    }

    setPublishStatus("uploading");

    try {
      setPublishStatus("creating_container");
      // Sanitize and append hashtags to caption if not already present (not used for Stories)
      const cleanUserCaption = postType === "STORIES" ? "" : sanitizeCaption(caption);
      let finalCaption = cleanUserCaption;
      if (postType !== "STORIES" && hashtags.length > 0 && !finalCaption.includes("#")) {
        finalCaption = `${finalCaption}\n\n${hashtags.join(" ")}`;
      }

      setPublishStatus("processing");
      const res = await fetch("/api/meta/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaType: postType,
          caption: finalCaption,
          imageUrls: images,
          scheduledFor: scheduledFor ? new Date(scheduledFor).toISOString() : undefined,
          locationId: postType !== "STORIES" && /^\d+$/.test(locationId.trim()) ? locationId.trim() : undefined,
          isAiGenerated: postType !== "STORIES" && !scheduledFor ? isAiGenerated : undefined,
          audioConfig:
            postType === "REELS" && selectedAudio && !scheduledFor
              ? {
                  audioId: selectedAudio.audioId,
                  audioVolume: selectedAudio.audioVolume,
                  videoVolume: selectedAudio.videoVolume,
                }
              : undefined,
        }),
      });

      const rawText = await res.text();
      let data: any = null;
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error(
          res.status === 504 || rawText.includes("An error occurred")
            ? "Instagram took longer than 60s to finish processing the Reel. Wait 30 seconds and check your Posts/Reels tab — it may have already published!"
            : rawText.slice(0, 180) || "Publishing failed."
        );
      }
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || "Publishing rejected by Meta Graph API");
      }

      if (data.status === "scheduled") {
        setPublishStatus("idle");
        toast.success(`Post successfully scheduled for ${formatIndianDateTimeDisplay(scheduledFor)} (IST)!`);
        setTimeout(() => {
          router.push("/posts");
        }, 1200);
        return;
      }

      setPublishStatus("published");
      toast.success("Successfully published to Instagram!");
      setTimeout(() => {
        router.push("/posts");
      }, 1500);
    } catch (err: any) {
      setPublishStatus("failed");
      toast.error(err?.message || "Failed to publish post.");
    }
  };

  const addHashtag = (rawTag: string) => {
    let clean = rawTag.trim();
    if (!clean) return;
    if (!clean.startsWith("#")) clean = `#${clean}`;
    if (!hashtags.includes(clean)) {
      setHashtags((prev) => [...prev, clean]);
      toast.success(`Added ${clean}`);
    }
    setCustomTagInput("");
  };

  const removeHashtag = (tagToRemove: string) => {
    setHashtags((prev) => prev.filter((t) => t !== tagToRemove));
  };

  const handleSaveDraft = () => {
    try {
      localStorage.setItem(
        "viralokit_post_draft",
        JSON.stringify({
          postType,
          aspectRatio,
          images,
          caption,
          hashtags,
          selectedTone,
          savedAt: new Date().toISOString(),
        })
      );
      toast.success("Draft saved to browser storage!");
    } catch {
      toast.error("Failed to save draft locally.");
    }
  };

  const tones = ["Creator", "Aesthetic", "Minimal", "Casual", "Professional", "Hinglish", "Hindi", "English"];
  const suggestedTags = ["#growth", "#creatorlife", "#instatips", "#aesthetic", "#reelstrending", "#foryou"];

  return (
    <div className="flex min-h-screen bg-[#fafaf9] dark:bg-[#111110] overflow-x-clip text-[#0f0f0e] dark:text-zinc-100 font-sans">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        <Header
          accountUsername={accountData?.username}
          isConnected={accountData?.connected}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-8 relative z-10">
          {/* ambient glow removed */}
          
          
          {/* Top Bar: Title & Primary Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e4e4e0] dark:border-white/[0.08] pb-6">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#fc4c02] bg-[#fc4c02]/10 border border-[#fc4c02]/25 px-2.5 py-0.5 rounded-full">
                  Post Studio
                </span>
                <span className="text-[11px] text-zinc-500">• Meta Graph v27.0 Verified</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-normal tracking-[-0.025em] text-[#0f0f0e] dark:text-white font-headline flex items-center gap-2">
                Create & Publish
              </h1>
              <p className="text-xs sm:text-sm text-[#6b6b66] dark:text-[#8e8e88] mt-1">
                Craft, analyze, and publish high-definition carousels and posts to @{accountData?.username || "Instagram"}.
              </p>
            </div>

            {/* Quick Top Actions */}
            <div className="flex items-center gap-2.5 flex-wrap">
              <Button
                variant="outline"
                size="sm"
                onClick={handleSaveDraft}
                className="glass-panel text-xs gap-1.5 text-[#3a3a37] dark:text-zinc-300 hover:text-white border-[#e4e4e0] dark:border-[#262623] hover:border-zinc-700"
              >
                <Bookmark className="w-3.5 h-3.5 text-zinc-400" />
                <span>Save Draft</span>
              </Button>

              <div className="relative flex items-center">
                {scheduledFor ? (
                  <div className="flex items-center gap-1.5 bg-purple-950/40 border border-purple-500/40 px-2.5 py-1 rounded-lg text-xs">
                    <Clock className="w-3.5 h-3.5 text-purple-400" />
                    <span className="text-purple-200 font-medium text-[11px]">
                      🇮🇳 {formatIndianDateTimeDisplay(scheduledFor)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setScheduledFor("")}
                      className="text-zinc-400 hover:text-white ml-1 text-xs cursor-pointer"
                      title="Clear schedule (Publish immediately)"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    type="button"
                    onClick={() => {
                      const d = new Date(Date.now() + 60 * 60 * 1000);
                      const pad = (n: number) => String(n).padStart(2, "0");
                      setScheduledFor(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`);
                    }}
                    className="glass-panel text-xs gap-1.5 text-[#3a3a37] dark:text-zinc-300 hover:text-white border-[#e4e4e0] dark:border-[#262623] hover:border-zinc-700 h-8 cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5 text-purple-400" />
                    <span>Schedule Post</span>
                  </Button>
                )}
              </div>

              <Button
                size="sm"
                onClick={handlePublish}
                disabled={
                  images.length === 0 ||
                  isUploading ||
                  images.some((img) => img.startsWith("blob:")) ||
                  (postType === "CAROUSEL" && images.length < 2) ||
                  (publishStatus !== "idle" && publishStatus !== "failed")
                }
                className="primary-gradient-bg glow-primary text-white text-xs font-semibold gap-1.5 border-0 hover:opacity-95 shadow-lg transition-all"
              >
                {isUploading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : publishStatus === "creating_container" ||
                publishStatus === "processing" ||
                publishStatus === "publishing" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>
                  {isUploading
                    ? "Syncing CDN..."
                    : scheduledFor
                    ? "Schedule Post"
                    : "Publish Now"}
                </span>
              </Button>
            </div>
          </div>

          {/* Publishing Workspace Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Media Upload & AI Studio (7 Cols) */}
            <div className="lg:col-span-7 space-y-6">
              {/* Media Assets Section */}
              <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#e4e4e0] dark:border-white/[0.08]">
                  <div>
                    <h2 className="text-base font-bold text-[#0f0f0e] dark:text-white font-headline flex items-center gap-2">
                      <UploadCloud className="w-4 h-4 text-[#fc4c02]" />
                      <span>Media Assets</span>
                      {images.length > 0 && (
                        <Badge variant="secondary" className="text-[10px] py-0.5 px-2 bg-[#fc4c02]/10 text-[#fc4c02] border-[#fc4c02]/20">
                          {images.length} {postType === "CAROUSEL" ? "/ 10 slides" : "selected"}
                        </Badge>
                      )}
                    </h2>
                    <p className="text-xs text-[#6b6b66] dark:text-zinc-400 mt-1">
                      Upload photos, carousels, reels, or stories to publish or schedule
                    </p>
                  </div>

                  {/* Post Type Selector (Single Image vs Carousel) */}
                  <div className="flex items-center gap-1 p-1 bg-white/5 backdrop-blur-md border border-white/10 rounded-xl w-full sm:w-auto max-w-full overflow-x-auto no-scrollbar">
                    <button
                      onClick={() => {
                        setPostType("IMAGE");
                        setAspectRatio("4:5");
                        if (images.length > 1) setImages([images[0]]);
                      }}
                      className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-medium cursor-pointer transition-all shrink-0 whitespace-nowrap ${
                        postType === "IMAGE"
                          ? "bg-zinc-800 text-white font-semibold border-b-2 border-[#fc4c02]"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Single</span>
                    </button>

                    <button
                      onClick={() => {
                        setPostType("CAROUSEL");
                        setAspectRatio("4:5");
                      }}
                      className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-medium cursor-pointer transition-all shrink-0 whitespace-nowrap ${
                        postType === "CAROUSEL"
                          ? "bg-zinc-800 text-white font-semibold border-b-2 border-[#fc4c02]"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Carousel</span>
                    </button>

                    <button
                      onClick={() => {
                        setPostType("REELS");
                        setAspectRatio("9:16");
                        if (images.length > 1) setImages([images[0]]);
                      }}
                      className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-medium cursor-pointer transition-all shrink-0 whitespace-nowrap ${
                        postType === "REELS"
                          ? "bg-zinc-800 text-white font-semibold border-b-2 border-[#fc4c02]"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      <Film className="w-3.5 h-3.5" />
                      <span>
                        Reels<span className="hidden sm:inline"> (9:16)</span>
                      </span>
                    </button>

                    <button
                      onClick={() => {
                        setPostType("STORIES");
                        setAspectRatio("9:16");
                        if (images.length > 1) setImages([images[0]]);
                      }}
                      className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-medium cursor-pointer transition-all shrink-0 whitespace-nowrap ${
                        postType === "STORIES"
                          ? "bg-zinc-800 text-white font-semibold border-b-2 border-[#fc4c02]"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>
                        Stories<span className="hidden sm:inline"> (9:16)</span>
                      </span>
                    </button>
                  </div>
                </div>

                {/* Aspect Ratio Selector Pills (Single: 1:1 & 4:5; Carousel: 1:1, 4:5 & 9:16) */}
                {postType !== "STORIES" && postType !== "REELS" && (
                  <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                    <span className="text-zinc-400 text-xs font-medium flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-zinc-500" />
                      Preview Aspect Ratio:
                    </span>
                    <div className="flex items-center gap-2">
                      {(postType === "CAROUSEL"
                        ? (["1:1", "4:5", "9:16"] as const)
                        : (["1:1", "4:5"] as const)
                      ).map((ratio) => (
                        <button
                          key={ratio}
                          onClick={() => setAspectRatio(ratio)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all ${
                            aspectRatio === ratio
                              ? "bg-[#fc4c02]/15 text-[#fc4c02] border border-[#fc4c02]/50 shadow-sm font-semibold"
                              : "bg-[#141414] border border-[#e4e4e0] dark:border-white/[0.08] text-zinc-400 hover:text-zinc-200 hover:border-white/20"
                          }`}
                        >
                          {ratio === "1:1" && "1:1 Square"}
                          {ratio === "4:5" && "4:5 Portrait"}
                          {ratio === "9:16" && "9:16 Story"}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Dotted Upload Dropzone */}
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                      processAndUploadFiles(e.dataTransfer.files);
                    }
                  }}
                  className="border-2 border-dashed border-zinc-700 hover:border-[#fc4c02]/50 bg-zinc-900/30 hover:bg-zinc-900/50 rounded-lg p-7 text-center cursor-pointer transition-colors group"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={postType === "REELS" ? "video/*" : postType === "STORIES" ? "image/*,video/*" : "image/*"}
                    multiple={postType === "CAROUSEL"}
                    className="hidden"
                    onChange={handleFileUpload}
                  />
                  <div className="w-12 h-12 rounded-md bg-zinc-800 border border-zinc-700 flex items-center justify-center mx-auto mb-3 text-[#fc4c02]">
                    {isUploading ? (
                      <Loader2 className="w-6 h-6 animate-spin text-[#fc4c02]" />
                    ) : (
                      <UploadCloud className="w-6 h-6" />
                    )}
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-[#3a3a37] dark:text-zinc-200">
                    {isUploading
                      ? "Syncing slides to Cloudinary CDN..."
                      : images.length > 0
                      ? postType === "CAROUSEL"
                        ? "Add more slides (Drag & Drop or Browse)"
                        : "Replace media (Drag & Drop or Browse)"
                      : postType === "REELS"
                      ? "Drag and drop your Reel video here"
                      : "Drag and drop your media here"}
                  </p>
                  <p className="text-[11px] text-zinc-400 mt-1">
                    {postType === "REELS"
                      ? "Supports MP4, MOV (9:16 vertical video) • Select 1 video for Reels"
                      : postType === "STORIES"
                      ? "Supports JPG, PNG, WEBP, MP4 • Select 1 image or video for Stories"
                      : postType === "CAROUSEL"
                      ? "Supports JPG, PNG, WEBP • Select 2 to 10 images for Carousel"
                      : "Supports JPG, PNG, WEBP • Select 1 image for Single Post"}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-3.5 bg-zinc-900/80 border-zinc-700/80 hover:border-[#fc4c02]/50 text-xs text-[#3a3a37] dark:text-zinc-200 pointer-events-none group-hover:border-[#fc4c02]/60"
                  >
                    Browse Files
                  </Button>
                </div>

                {/* Direct URL Input Toggle & Field */}
                <div className="pt-1">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setShowUrlInput(!showUrlInput)}
                      className="text-xs text-[#fc4c02] hover:text-[#fc4c02] flex items-center gap-1.5 font-medium cursor-pointer transition-colors"
                    >
                      <LinkIcon className="w-3.5 h-3.5" />
                      <span>{showUrlInput ? "Hide Direct URL Input" : "Or paste image/video URL directly"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowBulkQueue(!showBulkQueue)}
                      className="text-xs text-zinc-400 hover:text-[#fc4c02] flex items-center gap-1.5 font-medium cursor-pointer transition-colors"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>{showBulkQueue ? "Hide Bulk Link Queue" : "Bulk Link Queue (10+ URLs)"}</span>
                    </button>
                  </div>
                  {showBulkQueue && (
                    <div className="mt-2.5 p-3 rounded-xl bg-zinc-900/50 border border-[#e4e4e0] dark:border-[#262623] space-y-2.5">
                      <div className="flex items-center justify-between text-[11px] text-zinc-400">
                        <span>Paste 10–100 image/video URLs (one per line)</span>
                        <span className="font-mono text-[#fc4c02]">{parsedBulkUrls.length} links detected</span>
                      </div>
                      <textarea
                        rows={4}
                        value={bulkLinksText}
                        onChange={(e) => setBulkLinksText(e.target.value)}
                        placeholder={"https://example.com/slide1.jpg\nhttps://example.com/slide2.jpg\n..."}
                        className="w-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-md p-2.5 text-xs text-[#0f0f0e] dark:text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#fc4c02]"
                      />
                      {parsedBulkUrls.length > 0 && (
                        <div className="space-y-2">
                          <div className="grid grid-cols-5 sm:grid-cols-8 gap-1.5 max-h-28 overflow-y-auto">
                            {parsedBulkUrls.slice(0, 24).map((u, idx) => (
                              <div key={idx} className="aspect-square rounded overflow-hidden border border-zinc-700 bg-black relative">
                                {/\.(mp4|mov|webm|m4v|ogg)$/i.test(u.split("?")[0]) ? (
                                  <video src={u} className="w-full h-full object-cover" muted playsInline />
                                ) : (
                                  <img src={u} alt={`Link ${idx + 1}`} className="w-full h-full object-cover" />
                                )}
                                <span className="absolute bottom-0 right-0 bg-black/75 text-[9px] text-white px-1">{idx + 1}</span>
                              </div>
                            ))}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {Array.from({ length: Math.ceil(parsedBulkUrls.length / 10) }).map((_, batchIdx) => {
                              const start = batchIdx * 10;
                              const slice = parsedBulkUrls.slice(start, start + 10);
                              return (
                                <button
                                  key={batchIdx}
                                  type="button"
                                  onClick={() => {
                                    if (slice.length >= 2) setPostType("CAROUSEL");
                                    setImages(slice);
                                    toast.success(`Loaded Batch ${batchIdx + 1} (${slice.length} links)`);
                                  }}
                                  className="px-2.5 py-1 rounded-md bg-[#fc4c02]/15 text-[#fc4c02] border border-[#fc4c02]/40 text-[11px] font-medium cursor-pointer hover:bg-[#fc4c02]/25"
                                >
                                  Load Batch {batchIdx + 1} ({start + 1}–{start + slice.length})
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  {showUrlInput && (
                    <div className="flex items-center gap-2 mt-2.5">
                      <input
                        type="url"
                        value={mediaUrlInput}
                        onChange={(e) => setMediaUrlInput(e.target.value)}
                        placeholder="https://example.com/image.jpg or CDN link..."
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddMediaUrl();
                          }
                        }}
                        className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-[#3a3a37] dark:text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-[#fc4c02]"
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleAddMediaUrl}
                        className="bg-[#fc4c02] hover:bg-[#fc4c02] text-white text-xs h-9 px-3.5 rounded-xl cursor-pointer"
                      >
                        Add URL
                      </Button>
                    </div>
                  )}
                </div>

                {/* Uploaded Thumbnails Carousel Manager */}
                {images.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-zinc-800/80">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-zinc-400 flex items-center gap-2">
                        <span>
                          {postType === "CAROUSEL"
                            ? "Slides:"
                            : postType === "REELS"
                            ? "Selected Video:"
                            : postType === "STORIES"
                            ? "Selected Media:"
                            : "Selected Image:"}
                        </span>
                        {isUploading && (
                          <span className="text-[10px] text-[#fc4c02] font-normal animate-pulse flex items-center gap-1">
                            <Loader2 className="w-2.5 h-2.5 animate-spin" />
                            Uploading...
                          </span>
                        )}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handlePurgeFromCloudinary}
                          className="text-[11px] text-zinc-400 hover:text-red-400 border-[#e4e4e0] dark:border-[#262623] hover:border-red-500/40 h-6 px-2 gap-1"
                          title="Delete uploaded media files from workspace storage"
                        >
                          <Trash2 className="w-3 h-3 text-zinc-500 hover:text-red-400" />
                          <span>Clear Storage</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setImages([])}
                          className="text-[11px] text-zinc-400 hover:text-white h-6 px-2"
                        >
                          Clear
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 sm:grid-cols-5 gap-2.5">
                      {images.map((img, idx) => (
                        <div
                          key={idx}
                          className={`relative group rounded-xl overflow-hidden border aspect-square shadow-md transition-all ${
                            uploadProgress[img] === "uploading" || img.startsWith("blob:")
                              ? "border-[#fc4c02] shadow-[0_0_12px_rgba(236,72,153,0.3)] bg-[#fc4c02]/10"
                              : uploadProgress[img] === "error"
                              ? "border-red-500/80 bg-red-950/20"
                              : "border-zinc-700 hover:border-zinc-500 bg-white dark:bg-[#181816]"
                          }`}
                        >
                          {postType === "REELS" ||
                          /\.(mp4|mov|webm|m4v|ogg)$/i.test(img.split("?")[0]) ||
                          img.includes("/video/upload/") ? (
                            <video src={img} className="w-full h-full object-cover" autoPlay muted loop playsInline />
                          ) : (
                            <img src={img} alt={`Slide ${idx + 1}`} className="w-full h-full object-cover" />
                          )}

                          <span className="absolute top-1 left-1 bg-black/75 backdrop-blur-sm rounded px-1.5 text-[10px] font-bold text-white z-10">
                            #{idx + 1}
                          </span>

                          {/* CDN Upload Status Indicator Badge */}
                          {uploadProgress[img] === "uploading" || img.startsWith("blob:") ? (
                            <div
                              className="absolute top-1 right-1 bg-black/80 backdrop-blur-sm rounded-full p-1 border border-[#fc4c02]/60 z-10 flex items-center justify-center"
                              title="Syncing to Cloudinary CDN..."
                            >
                              <Loader2 className="w-3 h-3 text-[#fc4c02] animate-spin" />
                            </div>
                          ) : uploadProgress[img] === "error" ? (
                            <div
                              className="absolute top-1 right-1 bg-red-950/90 backdrop-blur-sm rounded px-1 text-[9px] text-red-400 font-bold border border-red-500/50 z-10"
                              title="Failed to upload to CDN"
                            >
                              Err
                            </div>
                          ) : (
                            <div
                              className="absolute top-1 right-1 bg-emerald-950/80 backdrop-blur-sm rounded-full p-0.5 text-emerald-400 border border-emerald-500/30 z-10 flex items-center justify-center"
                              title="Ready on Cloudinary CDN"
                            >
                              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            </div>
                          )}

                          {/* Hover overlay controls */}
                          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-1 transition-opacity">
                            {postType === "CAROUSEL" && idx > 0 && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveImage(idx, "left");
                                }}
                                className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 text-[#0f0f0e] dark:text-white"
                                title="Move Left"
                              >
                                <MoveLeft className="w-3 h-3" />
                              </button>
                            )}

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                removeImage(idx);
                              }}
                              className="p-1 rounded bg-red-600 hover:bg-red-500 text-white"
                              title="Remove"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>

                            {postType === "CAROUSEL" && idx < images.length - 1 && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveImage(idx, "right");
                                }}
                                className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 text-[#0f0f0e] dark:text-white"
                                title="Move Right"
                              >
                                <MoveRight className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Media Preview Clean */}
              </div>

              {/* AI Image Analysis Breakdown Results */}
              {analysisResult && postType !== "STORIES" && (
                <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-5 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-zinc-800/80">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#fc4c02]" />
                      <h3 className="text-sm font-semibold text-[#0f0f0e] dark:text-white">AI Visual Analysis</h3>
                      <Badge variant="default" className="text-[10px] py-0 px-1.5 bg-gradient-to-r bg-[#fc4c02]">
                        Multimodal Verified
                      </Badge>
                    </div>
                    <span className="text-[10px] text-zinc-500 font-mono">
                      {analysisResult.model}
                    </span>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="p-3 rounded-xl bg-zinc-950/60 border border-zinc-800/80">
                        <span className="text-zinc-500 text-[10px] uppercase font-bold block mb-0.5">Subject</span>
                        <span className="text-[#3a3a37] dark:text-zinc-200 font-medium">{analysisResult.subject}</span>
                      </div>
                      <div className="p-3 rounded-xl bg-zinc-950/60 border border-zinc-800/80">
                        <span className="text-zinc-500 text-[10px] uppercase font-bold block mb-0.5">Style & Mood</span>
                        <span className="text-[#3a3a37] dark:text-zinc-200 font-medium">
                          {analysisResult.style} • {analysisResult.mood}
                        </span>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-zinc-950/60 border border-zinc-800/80 space-y-1.5">
                      <span className="text-zinc-500 text-[10px] uppercase font-bold block">Keywords</span>
                      <div className="flex flex-wrap gap-1.5">
                        {analysisResult.keywords.map((kw, i) => (
                          <span key={i} className="px-2 py-0.5 rounded-md bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] text-[#3a3a37] dark:text-zinc-300 text-[10px]">
                            {kw}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-zinc-400">
                        Alt Text: <span className="text-[#3a3a37] dark:text-zinc-300 italic">{analysisResult.altText}</span>
                      </span>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setCaption(analysisResult.suggestedCaption);
                          setHashtags(analysisResult.suggestedHashtags);
                          toast.success("Applied AI caption and hashtags!");
                        }}
                        className="text-xs h-7 gap-1"
                      >
                        Apply to Studio
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* Story Mode Info Banner */}
              {postType === "STORIES" && (
                <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-4 flex items-start gap-3">
                  <Info className="w-4 h-4 text-[#fc4c02] shrink-0 mt-0.5" />
                  <div className="space-y-0.5 text-xs">
                    <p className="font-semibold text-[#0f0f0e] dark:text-white">Story Mode (9:16 Vertical)</p>
                    <p className="text-zinc-500 dark:text-zinc-400">
                      Instagram Stories publish directly without captions or hashtags. Upload 1 photo or video, check the preview, and publish or schedule.
                    </p>
                  </div>
                </div>
              )}

              {/* Clean Caption & Hashtags Studio (Hidden for Stories) */}
              {postType !== "STORIES" && (
              <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-5 sm:p-6 space-y-5">
                {/* Caption Textarea with Character Progress */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span className="font-semibold text-[#0f0f0e] dark:text-white">Caption</span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={handleSaveCaptionPreset}
                        className="text-[11px] text-[#fc4c02] hover:underline font-medium cursor-pointer"
                      >
                        + Save Preset
                      </button>
                      <span className={caption.length > 2200 ? "text-red-400 font-bold" : "text-zinc-400"}>
                        {caption.length} / 2,200 characters
                      </span>
                    </div>
                  </div>
                  {captionPresets.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pb-1">
                      {captionPresets.map((preset) => (
                        <span
                          key={preset.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#fc4c02]/10 border border-[#fc4c02]/30 text-[11px] text-[#fc4c02]"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setCaption(preset.caption);
                              setHashtags(preset.hashtags || []);
                              toast.success("Preset applied!");
                            }}
                            className="hover:underline cursor-pointer font-medium"
                          >
                            {preset.label || "Preset"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCaptionPreset(preset.id)}
                            className="text-zinc-400 hover:text-red-400 cursor-pointer ml-0.5"
                            title="Delete preset"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  <textarea
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Write your Instagram caption here..."
                    rows={4}
                    className="w-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-md p-4 text-xs sm:text-sm text-[#0f0f0e] dark:text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#fc4c02] resize-y leading-relaxed"
                  />
                </div>

                {/* Optional Location Tag (Search by Place, Facebook Page URL, or Numeric Meta ID) */}
                <div className="space-y-2 pt-2 border-t border-[#e4e4e0] dark:border-white/[0.08]">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#3a3a37] dark:text-zinc-300 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#fc4c02]" />
                        Location Tag (Optional)
                      </span>
                      {locationId && (
                        <button
                          type="button"
                          onClick={() => {
                            setLocationId("");
                            setLocationQuery("");
                            setLocationResults([]);
                            setLocationNote("");
                          }}
                          className="text-[11px] text-red-400 hover:underline cursor-pointer"
                        >
                          Clear ({locationId})
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={locationQuery}
                        onChange={(e) => {
                          const val = e.target.value;
                          setLocationQuery(val);
                          if (/^\d+$/.test(val.trim())) {
                            setLocationId(val.trim());
                          } else if (!val.trim()) {
                            setLocationId("");
                            setLocationResults([]);
                            setLocationNote("");
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleSearchLocation(locationQuery);
                          }
                        }}
                        placeholder="Search place, paste Facebook Place URL, or enter Page ID..."
                        className="flex-1 bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-md px-3.5 py-2 text-xs text-[#0f0f0e] dark:text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#fc4c02]"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => handleSearchLocation(locationQuery)}
                        disabled={isSearchingLocation || locationQuery.trim().length < 2}
                        className="text-xs h-9 px-3.5"
                      >
                        {isSearchingLocation ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Find"}
                      </Button>
                    </div>
                    <p className="text-[10px] text-zinc-500 leading-relaxed">
                      Tip (same as Make.com): Instagram tags locations using a physical <strong>Facebook Page ID</strong>. Search a place name or paste any Facebook Place URL/numeric Page ID directly.
                    </p>
                    {locationResults.length > 0 && (
                      <div className="rounded-md border border-[#e4e4e0] dark:border-[#262623] bg-[#fafaf9] dark:bg-[#111110] divide-y divide-[#e4e4e0] dark:divide-[#262623] max-h-40 overflow-y-auto">
                        {locationResults.map((place) => (
                          <button
                            key={place.id}
                            type="button"
                            onClick={() => {
                              setLocationId(place.id);
                              setLocationQuery(
                                [place.name, place.city, place.country].filter(Boolean).join(", ")
                              );
                              setLocationResults([]);
                              setLocationNote(`Selected: ${place.name} (ID: ${place.id})`);
                            }}
                            className="w-full text-left px-3 py-2 text-xs hover:bg-[#fc4c02]/10 transition-colors cursor-pointer flex items-center justify-between gap-2"
                          >
                            <span className="font-medium text-[#0f0f0e] dark:text-zinc-100 truncate">
                              {place.name}
                              {(place.city || place.country) && (
                                <span className="text-zinc-500 font-normal">
                                  {" "}· {[place.city, place.country].filter(Boolean).join(", ")}
                                </span>
                              )}
                            </span>
                            <span className="text-[10px] font-mono text-zinc-500 shrink-0">{place.id}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {locationNote && (
                      <div className="space-y-1.5">
                        <p className="text-[11px] text-[#fc4c02]">{locationNote}</p>
                        {locationSearchUrl && (
                          <a
                            href={locationSearchUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-md border border-[#fc4c02]/40 bg-[#fc4c02]/10 text-[#fc4c02] hover:bg-[#fc4c02]/20 transition-colors"
                          >
                            <span>Search &quot;{locationQuery}&quot; on Facebook Pages →</span>
                          </a>
                        )}
                      </div>
                    )}
                </div>

                {/* Reels Music / Trending Audio (Meta Official Instagram Audio API) */}
                {postType === "REELS" && (
                  <div className="space-y-2.5 pt-2 border-t border-[#e4e4e0] dark:border-white/[0.08]">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#3a3a37] dark:text-zinc-300 flex items-center gap-1.5">
                        <Music className="w-3.5 h-3.5 text-[#fc4c02]" />
                        Reels Song / Audio (Optional)
                      </span>
                      <div className="inline-flex rounded-md border border-[#e4e4e0] dark:border-[#262623] p-0.5 bg-[#fafaf9] dark:bg-[#111110] text-[10px]">
                        {(["music", "original_sound"] as const).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setAudioType(t)}
                            className={`px-2 py-0.5 rounded cursor-pointer ${
                              audioType === t
                                ? "bg-[#fc4c02] text-white font-medium"
                                : "text-zinc-500"
                            }`}
                          >
                            {t === "music" ? "Music" : "Original Audio"}
                          </button>
                        ))}
                      </div>
                    </div>

                    {selectedAudio ? (
                      <div className="p-3 rounded-lg bg-[#fafaf9] dark:bg-[#111110] border border-[#fc4c02]/40 space-y-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-medium text-[#0f0f0e] dark:text-white truncate">
                              🎵 {selectedAudio.title}
                            </div>
                            <div className="text-[11px] text-zinc-500 truncate">
                              {selectedAudio.artist}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedAudio(null)}
                            className="text-[11px] text-red-400 hover:underline shrink-0 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                          <label className="space-y-1">
                            <span className="flex items-center justify-between text-zinc-500">
                              <span className="flex items-center gap-1">
                                <Volume2 className="w-3 h-3" /> Song Volume
                              </span>
                              <span className="font-mono">{selectedAudio.audioVolume}%</span>
                            </span>
                            <input
                              type="range"
                              min={1}
                              max={100}
                              value={selectedAudio.audioVolume}
                              onChange={(e) =>
                                setSelectedAudio({
                                  ...selectedAudio,
                                  audioVolume: Number(e.target.value),
                                })
                              }
                              className="w-full accent-[#fc4c02]"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="flex items-center justify-between text-zinc-500">
                              <span>Video Original Volume</span>
                              <span className="font-mono">{selectedAudio.videoVolume}%</span>
                            </span>
                            <input
                              type="range"
                              min={1}
                              max={100}
                              value={selectedAudio.videoVolume}
                              onChange={(e) =>
                                setSelectedAudio({
                                  ...selectedAudio,
                                  videoVolume: Number(e.target.value),
                                })
                              }
                              className="w-full accent-[#fc4c02]"
                            />
                          </label>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={audioQuery}
                            onChange={(e) => setAudioQuery(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleSearchAudio(audioQuery);
                              }
                            }}
                            placeholder="Search song/artist (leave blank for Trending)..."
                            className="flex-1 bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-md px-3.5 py-2 text-xs text-[#0f0f0e] dark:text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#fc4c02]"
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => handleSearchAudio(audioQuery)}
                            disabled={isSearchingAudio}
                            className="text-xs h-9 px-3.5 shrink-0"
                          >
                            {isSearchingAudio ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : audioQuery.trim() ? (
                              "Search"
                            ) : (
                              "Trending"
                            )}
                          </Button>
                        </div>
                        {audioTracks.length > 0 && (
                          <div className="rounded-md border border-[#e4e4e0] dark:border-[#262623] bg-[#fafaf9] dark:bg-[#111110] divide-y divide-[#e4e4e0] dark:divide-[#262623] max-h-56 overflow-y-auto">
                            {audioTracks.map((t) => (
                              <div key={t.audio_id} className="p-2.5 space-y-1.5 text-xs">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="font-medium text-[#0f0f0e] dark:text-white truncate">
                                      {t.title}
                                    </div>
                                    <div className="text-[11px] text-zinc-500 truncate">
                                      {t.display_artist} · {Math.round(t.duration_in_ms / 1000)}s
                                    </div>
                                  </div>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="accent"
                                    onClick={() =>
                                      setSelectedAudio({
                                        audioId: t.audio_id,
                                        title: t.title,
                                        artist: t.display_artist,
                                        audioVolume: 100,
                                        videoVolume: 20,
                                      })
                                    }
                                    className="text-[11px] h-7 px-2.5 shrink-0"
                                  >
                                    Use Track
                                  </Button>
                                </div>
                                {t.download_url && (
                                  <audio controls src={t.download_url} className="w-full h-7" />
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                        {audioNote && (
                          <div className="p-2.5 rounded-md bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-700 dark:text-amber-300 space-y-1.5">
                            <p>{audioNote}</p>
                            {audioRequiresFb && (
                              <a
                                href="/api/meta/oauth/start?provider=facebook&next=channels"
                                className="inline-flex items-center gap-1 font-medium text-[#fc4c02] hover:underline"
                              >
                                Connect Facebook Page Login →
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Interactive Hashtag Manager */}
                <div className="space-y-3 pt-4 border-t border-[#e4e4e0] dark:border-white/[0.08]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#3a3a37] dark:text-zinc-300 flex items-center gap-1.5">
                      <Hash className="w-3.5 h-3.5 text-[#fc4c02]" />
                      Hashtag Manager ({hashtags.length})
                    </span>
                    {hashtags.length > 0 && (
                      <button
                        onClick={() => setHashtags([])}
                        className="text-[11px] text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
                      >
                        Clear tags
                      </button>
                    )}
                  </div>

                  {/* Interactive Chip List */}
                  <div className="flex flex-wrap items-center gap-2">
                    {hashtags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#141414] border border-white/[0.1] text-xs text-[#fc4c02] group hover:border-[#fc4c02]/40 transition-colors"
                      >
                        <span>{tag}</span>
                        <button
                          type="button"
                          onClick={() => removeHashtag(tag)}
                          className="w-3.5 h-3.5 rounded-full flex items-center justify-center text-zinc-500 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
                          title="Remove hashtag"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </span>
                    ))}

                    {/* Quick Add Tag Input */}
                    <div className="inline-flex items-center gap-1.5">
                      <input
                        type="text"
                        value={customTagInput}
                        onChange={(e) => setCustomTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addHashtag(customTagInput);
                          }
                        }}
                        placeholder="+ Add tag..."
                        className="bg-white/5 backdrop-blur-md border border-white/10 rounded-full px-3.5 py-1 text-xs text-[#3a3a37] dark:text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-[#fc4c02] w-32"
                      />
                      {customTagInput.trim() && (
                        <button
                          type="button"
                          onClick={() => addHashtag(customTagInput)}
                          className="p-1 rounded-full bg-[#fc4c02] hover:bg-[#fc4c02] text-white cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Suggestion Chips */}
                  <div className="flex items-center gap-2 flex-wrap pt-1 text-[11px] text-zinc-500">
                    <span>Suggested:</span>
                    {suggestedTags.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => addHashtag(t)}
                        className="hover:text-[#fc4c02] transition-colors cursor-pointer"
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              )}
            </div>

            {/* Right Column: Live Instagram Preview & Publishing (5 Cols) */}
            <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-20">
              {/* Device Preview Card */}
              <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-5 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#e4e4e0] dark:border-white/[0.08]">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <h3 className="text-sm font-bold text-[#0f0f0e] dark:text-white font-headline">Live Phone Preview</h3>
                  </div>
                  <Badge variant="secondary" className="text-[10px] py-0.5 px-2 bg-black/60 text-zinc-400 border border-white/[0.1]">
                    {aspectRatio}
                  </Badge>
                </div>

                <div className="flex flex-col items-center">
                  <InstagramPostPreview
                    username={accountData?.username || "creator_handle"}
                    avatarUrl={accountData?.profilePictureUrl}
                    mediaType={postType}
                    imageUrls={images}
                    caption={sanitizeCaption(caption)}
                    hashtags={hashtags}
                    aspectRatio={aspectRatio}
                  />
                </div>
              </div>

              {/* Publish Control Card */}
              <div className="bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg p-5 space-y-4">
                {publishStatus !== "idle" && (
                  <div className="p-4 bg-[#fafaf9] dark:bg-[#111110] rounded-md border border-[#e4e4e0] dark:border-[#262623] text-xs space-y-2">
                    <div className="flex items-center gap-2 font-medium">
                      {publishStatus === "published" ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : publishStatus === "failed" ? (
                        <AlertCircle className="w-4 h-4 text-red-400" />
                      ) : (
                        <Loader2 className="w-4 h-4 animate-spin text-[#fc4c02]" />
                      )}
                      <span className="capitalize text-[#3a3a37] dark:text-zinc-200">
                        {publishStatus === "creating_container"
                          ? "Creating Meta Media Container..."
                          : publishStatus === "processing"
                          ? "Polling Instagram Container Status..."
                          : publishStatus === "publishing"
                          ? "Publishing Container to Live Feed..."
                          : publishStatus === "published"
                          ? "Confirmed Published by Meta!"
                          : publishStatus === "failed"
                          ? "Publishing Failed"
                          : "Preparing Media..."}
                      </span>
                    </div>

                    {/* Step Progress Bar */}
                    <div className="w-full bg-zinc-800 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-[#fc4c02] h-full transition-all rounded-full"
                        style={{
                          width:
                            publishStatus === "uploading"
                              ? "25%"
                              : publishStatus === "creating_container"
                              ? "50%"
                              : publishStatus === "processing"
                              ? "75%"
                              : publishStatus === "publishing"
                              ? "90%"
                              : publishStatus === "published"
                              ? "100%"
                              : "0%",
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* Meta v27.0 Made-With-AI Disclosure */}
                {postType !== "STORIES" && !scheduledFor && (
                  <label className="p-3.5 bg-[#fafaf9] dark:bg-[#111110] rounded-md border border-[#e4e4e0] dark:border-[#262623] flex items-center justify-between gap-3 cursor-pointer">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0f0f0e] dark:text-white">
                        <Sparkles className="w-3.5 h-3.5 text-[#fc4c02] shrink-0" />
                        <span>Made with AI Label</span>
                      </div>
                      <p className="text-[11px] text-[#6b6b66] dark:text-[#8e8e88] mt-0.5">
                        Adds Meta&apos;s official AI-generated disclosure tag on publish.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={isAiGenerated}
                      onChange={(e) => setIsAiGenerated(e.target.checked)}
                      className="w-4 h-4 accent-[#fc4c02] rounded cursor-pointer shrink-0"
                    />
                  </label>
                )}

                {/* Post Scheduling Controls */}
                <div className="p-4 bg-[#fafaf9] dark:bg-[#111110] rounded-md border border-[#e4e4e0] dark:border-[#262623] space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-purple-400" />
                      <span className="text-xs font-semibold text-[#0f0f0e] dark:text-white">Schedule for Later (Indian Time IST)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (scheduledFor) {
                          setScheduledFor("");
                        } else {
                          const d = new Date(Date.now() + 60 * 60 * 1000);
                          const pad = (n: number) => String(n).padStart(2, "0");
                          setScheduledFor(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`);
                        }
                      }}
                      className={`text-xs px-2.5 py-1 rounded-lg transition-all cursor-pointer font-medium ${
                        scheduledFor
                          ? "bg-purple-500/25 text-purple-300 border border-purple-500/50 shadow-sm"
                          : "bg-white/5 text-zinc-400 hover:text-white border border-white/10"
                      }`}
                    >
                      {scheduledFor ? "Schedule Active" : "Schedule Post"}
                    </button>
                  </div>

                  {scheduledFor && (
                    <DateTimePicker
                      value={scheduledFor}
                      onChange={(newVal) => setScheduledFor(newVal)}
                      onClear={() => setScheduledFor("")}
                    />
                  )}
                </div>

                <Button
                  size="lg"
                  onClick={handlePublish}
                  disabled={
                    images.length === 0 ||
                    isUploading ||
                    images.some((img) => img.startsWith("blob:")) ||
                    (postType === "CAROUSEL" && images.length < 2) ||
                    (publishStatus !== "idle" && publishStatus !== "failed")
                  }
                  className="w-full bg-[#fc4c02] hover:bg-[#e04300] text-white font-bold text-sm gap-2 h-12 rounded-md cursor-pointer"
                >
                  {isUploading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#0f0f0e] dark:text-white" />
                  ) : publishStatus === "creating_container" ||
                  publishStatus === "processing" ||
                  publishStatus === "publishing" ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>
                    {isUploading
                      ? "Syncing Slides to Cloudinary CDN..."
                      : postType === "STORIES"
                      ? scheduledFor ? "Schedule Story" : "Publish Story"
                      : postType === "REELS"
                      ? scheduledFor ? "Schedule Reel" : "Publish Reel"
                      : postType === "CAROUSEL"
                      ? scheduledFor ? `Schedule Carousel (${images.length} slides)` : `Publish Carousel (${images.length} slides)`
                      : scheduledFor ? "Schedule to Instagram" : "Publish to Instagram"}
                  </span>
                </Button>

                <p className="text-[11px] text-zinc-500 text-center">
                  Official Meta Graph API v27.0 • Direct server-side token connection
                </p>
              </div>
            </div>
          </div>
        </main>
      </div>

      <MobileNav />
    </div>
  );
}
