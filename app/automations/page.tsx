"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Zap,
  Check,
  Sparkles,
  MessageCircle,
  Lock,
  Plus,
  RefreshCw,
  Loader2,
  ExternalLink,
  Trash2,
  Image as ImageIcon,
  Heart,
  Bookmark,
  Send,
  Link2,
  ShieldCheck,
  Play,
  Copy,
  Pause,
  RotateCcw,
  Pencil,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { uploadMediaDirect } from "@/lib/cloudinary/client-upload";

const FLOW_TEMPLATES = [
  {
    id: "product_link",
    name: "Product / Affiliate Link",
    keyword: "LINK",
    dmText: "Hey @{username}! Here is the exact link from this reel — tap below to open.",
    buttonLabel: "Open Link",
    publicReplies: [
      "Sent you the link in DM @{username}!",
      "Check your inbox @{username} — just sent it over.",
      "DM'd you the direct link!",
    ],
  },
  {
    id: "free_guide",
    name: "Free Guide / Lead Magnet",
    keyword: "GUIDE",
    dmText: "Hey @{username}! Your free resource is unlocked below. Save it for later!",
    buttonLabel: "Get Free Guide",
    publicReplies: [
      "Just sent the guide to your DM @{username}!",
      "Check your requests @{username} — sent it over!",
      "Delivered in DM!",
    ],
  },
  {
    id: "book_call",
    name: "Booking / Coaching Call",
    keyword: "CALL",
    dmText: "Hey @{username}! Thanks for reaching out. Pick a time slot on my calendar below.",
    buttonLabel: "Book a Session",
    publicReplies: [
      "Sent my booking link in DM @{username}!",
      "Check your messages @{username}!",
      "Shared the link with you!",
    ],
  },
  {
    id: "discount_code",
    name: "Discount / Offer Code",
    keyword: "CODE",
    dmText: "Hey @{username}! Here is your VIP checkout link and offer code.",
    buttonLabel: "Claim Offer",
    publicReplies: [
      "Sent your code in DM @{username}!",
      "Check your inbox @{username}!",
      "Discount sent!",
    ],
  },
  {
    id: "story_reply_vip",
    name: "Story Reply Auto-DM",
    scope: "story_reply" as const,
    keyword: "*",
    dmText: "Hey @{username}! Thanks for replying to my story — here is the link you wanted!",
    buttonLabel: "Open Link",
    publicReplies: [],
  },
  {
    id: "story_mention_thanks",
    name: "Story Mention Reward",
    scope: "story_mention" as const,
    keyword: "STORY_MENTION",
    dmText: "OMG thank you for mentioning me in your story @{username}! Here is a special gift for you.",
    buttonLabel: "Claim Reward",
    publicReplies: [],
  },
];

function AutomationsWorkspace() {
  const searchParams = useSearchParams();
  const initialMediaId = searchParams.get("mediaId");
  const initialTemplateId = searchParams.get("template");
  const initialTab = searchParams.get("tab") as "create" | "flows" | "basics" | "rewind" | null;

  const [activeTab, setActiveTab] = useState<"create" | "flows" | "basics" | "rewind">(
    initialTab && ["create", "flows", "basics", "rewind"].includes(initialTab) ? initialTab : "create"
  );
  const [previewScreen, setPreviewScreen] = useState<"post" | "comment" | "follow" | "dm">("dm");
  const [showMobilePreview, setShowMobilePreview] = useState(false);

  // Flow Builder State
  const [postScope, setPostScope] = useState<
    "specific" | "next" | "all" | "story_reply" | "story_mention"
  >("specific");
  const [selectedPost, setSelectedPost] = useState<any | null>(null);
  const [storyScope, setStoryScope] = useState<"all_stories" | "specific_story">("all_stories");
  const [selectedStory, setSelectedStory] = useState<any | null>(null);
  const [keyword, setKeyword] = useState("LINK");
  const [excludedWords, setExcludedWords] = useState("");
  const [enablePublicReply, setEnablePublicReply] = useState(true);
  const [publicReplies, setPublicReplies] = useState<[string, string, string]>([
    "Sent you the link in DM @{username}!",
    "Check your inbox @{username} — sent it over!",
    "Just DM'd you the link!",
  ]);
  const [requireFollow, setRequireFollow] = useState(true);
  const [followGateMsg, setFollowGateMsg] = useState(
    "Hey @{username}! Follow my account first so I can unlock this link for you — once followed, reply DONE!"
  );
  const [dmText, setDmText] = useState(
    "Hey @{username}! As promised, here is the exact link you asked for below."
  );
  const [buttonLabel, setButtonLabel] = useState("Open Link");
  const [buttonUrl, setButtonUrl] = useState("");
  const [attachments, setAttachments] = useState<
    Array<{ type: "file" | "image" | "video" | "audio"; url: string; name?: string }>
  >([]);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // DM Basics State (Ice Breakers + Persistent Menu)
  const [iceBreakers, setIceBreakers] = useState<Array<{ question: string; payload: string }>>([
    { question: "Where can I get the link?", payload: "LINK" },
    { question: "Tell me about your services", payload: "SERVICES" },
    { question: "Send me your free guide", payload: "GUIDE" },
  ]);
  const [menuItems, setMenuItems] = useState<Array<{ title: string; url: string }>>([
    { title: "Visit Website", url: "" },
    { title: "Book a Session", url: "" },
  ]);
  const [isSavingBasics, setIsSavingBasics] = useState(false);

  // Rewind State
  const [rewindMediaId, setRewindMediaId] = useState("latest");
  const [isRunningRewind, setIsRunningRewind] = useState(false);
  const [rewindLogs, setRewindLogs] = useState<any[] | null>(null);
  const [copiedIgMe, setCopiedIgMe] = useState(false);

  const { data: authData } = useQuery({
    queryKey: ["auth-me"],
    queryFn: async () => (await fetch("/api/auth/me")).json(),
  });

  const { data: capabilities } = useQuery({
    queryKey: ["meta-account"],
    queryFn: async () => (await fetch("/api/meta/account")).json(),
  });

  const { data: funnelsData, isLoading: isFunnelsLoading, refetch: refetchFunnels } = useQuery({
    queryKey: ["growth-funnels"],
    queryFn: async () => (await fetch("/api/meta/growth-funnel")).json(),
  });

  const { data: postsData, isLoading: isPostsLoading, refetch: refetchPosts } = useQuery({
    queryKey: ["recent-posts-picker"],
    queryFn: async () => (await fetch("/api/meta/posts?limit=30")).json(),
  });

  const { data: storiesData, isLoading: isStoriesLoading, refetch: refetchStories } = useQuery({
    queryKey: ["active-stories-picker"],
    queryFn: async () => (await fetch("/api/meta/stories")).json(),
  });

  const { data: basicsData, refetch: refetchBasics } = useQuery({
    queryKey: ["meta-basics"],
    queryFn: async () => (await fetch("/api/meta/basics")).json(),
  });

  const { data: autoReplyData, refetch: refetchAutoReply } = useQuery({
    queryKey: ["auto-reply-setting"],
    queryFn: async () => (await fetch("/api/meta/auto-reply")).json(),
  });
  const [isAutoReplySaving, setIsAutoReplySaving] = useState(false);
  const [isUploadingFlowMedia, setIsUploadingFlowMedia] = useState(false);

  const handleUploadFlowAttachments = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const remainingSlots = Math.max(0, 5 - attachments.length);
    if (remainingSlots === 0) {
      toast.error("Maximum 5 attachments allowed per Auto-DM flow.");
      return;
    }

    const toUpload = files.slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      toast.info(`Uploading first ${remainingSlots} files (max 5 attachments per flow).`);
    }

    setIsUploadingFlowMedia(true);
    try {
      const uploadedItems: Array<{ type: "file" | "image" | "video" | "audio"; url: string; name?: string }> = [];
      for (const file of toUpload) {
        const uploaded = await uploadMediaDirect(file);
        const mime = (file.type || "").toLowerCase();
        const lowerName = file.name.toLowerCase();
        const detectedType: "file" | "image" | "video" | "audio" =
          mime === "application/pdf" || lowerName.endsWith(".pdf")
            ? "file"
            : mime.startsWith("video/") || /\.(mp4|mov|m4v|webm)$/.test(lowerName)
              ? "video"
              : mime.startsWith("audio/") || /\.(m4a|mp3|wav|ogg|aac|webm)$/.test(lowerName)
                ? "audio"
                : "image";
        uploadedItems.push({
          type: detectedType,
          url: uploaded.secureUrl,
          name: file.name,
        });
      }
      setAttachments((prev) => [...prev, ...uploadedItems].slice(0, 5));
      setPreviewScreen("dm");
      toast.success(
        uploadedItems.length > 1
          ? `${uploadedItems.length} attachments uploaded & ready!`
          : "Attachment uploaded & ready!"
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to upload file.");
    } finally {
      setIsUploadingFlowMedia(false);
    }
  };

  const activeFunnels = funnelsData?.funnels || [];
  const funnelStats = funnelsData?.stats || { dmsSent: 0, followersGained: 0, followGateSent: 0 };
  const recentPosts = postsData?.posts || [];
  const liveStories = storiesData?.stories || [];

  // Hydrate post & template from deep links (?mediaId=...&template=...)
  useEffect(() => {
    if (initialMediaId && recentPosts.length > 0 && !selectedPost) {
      const match = recentPosts.find((p: any) => String(p.id) === String(initialMediaId));
      if (match) {
        setPostScope("specific");
        setSelectedPost(match);
      }
    }
  }, [initialMediaId, recentPosts, selectedPost]);

  useEffect(() => {
    if (initialTemplateId) {
      const tmpl = FLOW_TEMPLATES.find((t) => t.id === initialTemplateId);
      if (tmpl) applyTemplate(tmpl);
    }
  }, [initialTemplateId]);

  useEffect(() => {
    if (basicsData?.iceBreakers?.length > 0) {
      setIceBreakers(
        basicsData.iceBreakers.map((ib: any) => ({
          question: ib.question || "",
          payload: ib.payload || ib.question || "",
        }))
      );
    }
    if (basicsData?.persistentMenu?.length > 0) {
      setMenuItems(
        basicsData.persistentMenu.map((m: any) => ({
          title: m.title || "",
          url: m.url || "",
        }))
      );
    }
  }, [basicsData]);

  const applyTemplate = (tmpl: any) => {
    if (tmpl.scope === "story_reply" || tmpl.scope === "story_mention") {
      setPostScope(tmpl.scope);
      setEnablePublicReply(false);
    } else if (postScope === "story_reply" || postScope === "story_mention") {
      setPostScope("specific");
      setEnablePublicReply(true);
    }
    setKeyword(tmpl.keyword);
    setDmText(tmpl.dmText);
    setButtonLabel(tmpl.buttonLabel);
    setPublicReplies([
      tmpl.publicReplies?.[0] || "Sent you the link in DM @{username}!",
      tmpl.publicReplies?.[1] || "Check your inbox @{username}!",
      tmpl.publicReplies?.[2] || "Just DM'd you the link!",
    ]);
  };

  const handleActivateFlow = async (e: React.FormEvent) => {
    e.preventDefault();
    const isStoryFlow = postScope === "story_reply" || postScope === "story_mention";
    const resolvedKeyword =
      postScope === "story_mention"
        ? "STORY_MENTION"
        : keyword.trim() || (postScope === "story_reply" ? "*" : "");
    if (!resolvedKeyword) {
      toast.error("Please type a trigger keyword like LINK or BUY.");
      return;
    }
    if (!dmText.trim()) {
      toast.error("Please enter the DM message your followers will receive.");
      return;
    }
    if (postScope === "specific" && !selectedPost) {
      toast.error("Pick a post/reel in Step 1, or choose 'Any post or reel'.");
      return;
    }
    if (postScope === "story_reply" && storyScope === "specific_story" && !selectedStory) {
      toast.error("Pick a live story or choose 'Any active Story'.");
      return;
    }

    const validAttachments = attachments
      .map((a) => ({ ...a, url: a.url.trim() }))
      .filter((a) => a.url.length > 0)
      .slice(0, 5);

    const resolvedTargetMediaId =
      postScope === "story_mention"
        ? "STORY_MENTION"
        : postScope === "story_reply"
          ? storyScope === "specific_story"
            ? selectedStory?.id
            : "ALL_STORIES"
          : postScope === "specific"
            ? selectedPost?.id
            : postScope === "next"
              ? "NEXT_POST"
              : undefined;

    const resolvedFunnelType =
      postScope === "story_mention"
        ? "story_mention"
        : postScope === "story_reply"
          ? "story_reply"
          : buttonUrl.trim()
            ? "wishlink"
            : "keyword";

    setIsSaving(true);
    try {
      const res = await fetch("/api/meta/growth-funnel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: editingRuleId ? "update_rule" : "save_rule",
          ...(editingRuleId ? { ruleId: editingRuleId } : {}),
          keyword: resolvedKeyword.toUpperCase(),
          excludedKeywords: excludedWords.trim() || undefined,
          publicReplyTemplate: !isStoryFlow && enablePublicReply ? publicReplies[0].trim() : undefined,
          publicReplyVariations:
            !isStoryFlow && enablePublicReply
              ? publicReplies.map((r) => r.trim()).filter(Boolean)
              : [],
          requireFollow,
          followGateMessage: followGateMsg.trim(),
          unlockedContentText: dmText.trim(),
          buttonLabel: buttonLabel.trim() || undefined,
          buttonUrl: buttonUrl.trim() || undefined,
          attachments: validAttachments,
          attachmentType: validAttachments[0]?.type || undefined,
          attachmentUrl: validAttachments[0]?.url || undefined,
          targetMediaId: resolvedTargetMediaId,
          targetMediaCaption:
            postScope === "specific"
              ? selectedPost?.caption?.slice(0, 100)
              : postScope === "story_reply" && storyScope === "specific_story"
                ? selectedStory?.caption?.slice(0, 100) || "Instagram Story"
                : undefined,
          targetMediaPermalink:
            postScope === "specific"
              ? selectedPost?.permalink
              : postScope === "story_reply" && storyScope === "specific_story"
                ? selectedStory?.permalink
                : undefined,
          funnelType: resolvedFunnelType,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(
          editingRuleId
            ? `Updated Auto-DM flow "${keyword.trim().toUpperCase()}"!`
            : `Auto-DM is live for "${keyword.trim().toUpperCase()}"!`
        );
        setEditingRuleId(null);
        refetchFunnels();
        setActiveTab("flows");
      } else {
        toast.error(data.error || "Could not save Auto-DM flow.");
      }
    } catch (err: any) {
      toast.error(err.message || "Network error saving Auto-DM.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditRule = (funnel: any) => {
    setEditingRuleId(funnel.id);
    setKeyword(String(funnel.keyword || "LINK"));
    setExcludedWords(String(funnel.excluded_keywords || ""));
    const vars = Array.isArray(funnel.public_reply_variations) && funnel.public_reply_variations.length > 0
      ? funnel.public_reply_variations
      : funnel.public_reply_template
      ? [funnel.public_reply_template]
      : [];
    setEnablePublicReply(vars.length > 0);
    setPublicReplies([
      vars[0] || "Sent you the link in DM @{username}!",
      vars[1] || "Check your inbox @{username} — sent it over!",
      vars[2] || "Just DM'd you the link!",
    ]);
    setRequireFollow(funnel.require_follow !== false);
    setFollowGateMsg(
      String(
        funnel.follow_gate_message ||
          "Hey @{username}! Follow my account first so I can unlock this link for you — once followed, reply DONE!"
      )
    );
    setDmText(String(funnel.unlocked_content_text || ""));
    setButtonLabel(String(funnel.button_label || "Open Link"));
    setButtonUrl(String(funnel.button_url || ""));
    if (Array.isArray(funnel.attachments) && funnel.attachments.length > 0) {
      setAttachments(
        funnel.attachments
          .filter((a: any) => a?.url)
          .map((a: any) => ({
            type: (a.type as "file" | "audio" | "image" | "video") || "file",
            url: String(a.url),
            name: a.name ? String(a.name) : undefined,
          }))
      );
    } else if (funnel.attachment_url) {
      setAttachments([
        {
          type: (funnel.attachment_type as "file" | "audio" | "image" | "video") || "file",
          url: String(funnel.attachment_url),
        },
      ]);
    } else {
      setAttachments([]);
    }
    if (funnel.funnel_type === "story_mention" || funnel.target_media_id === "STORY_MENTION") {
      setPostScope("story_mention");
      setSelectedPost(null);
      setSelectedStory(null);
    } else if (funnel.funnel_type === "story_reply" || funnel.target_media_id === "ALL_STORIES") {
      setPostScope("story_reply");
      setSelectedPost(null);
      if (funnel.target_media_id && funnel.target_media_id !== "ALL_STORIES") {
        setStoryScope("specific_story");
        const matchedStory = liveStories.find((s: any) => String(s.id) === String(funnel.target_media_id));
        setSelectedStory(
          matchedStory || {
            id: funnel.target_media_id,
            caption: funnel.target_media_caption || "Instagram Story",
            permalink: funnel.target_media_permalink || "",
          }
        );
      } else {
        setStoryScope("all_stories");
        setSelectedStory(null);
      }
    } else if (funnel.target_media_id === "NEXT_POST") {
      setPostScope("next");
      setSelectedPost(null);
    } else if (funnel.target_media_id) {
      setPostScope("specific");
      const matchedPost = recentPosts.find((p: any) => String(p.id) === String(funnel.target_media_id));
      setSelectedPost(
        matchedPost || {
          id: funnel.target_media_id,
          caption: funnel.target_media_caption || "",
          permalink: funnel.target_media_permalink || "",
        }
      );
    } else {
      setPostScope("all");
      setSelectedPost(null);
    }
    setActiveTab("create");
    toast.info(`Editing "${funnel.keyword}" — update fields and save.`);
  };

  const handleToggleRule = async (ruleId: string, currentActive: boolean) => {
    try {
      const res = await fetch("/api/meta/growth-funnel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_rule", ruleId, isActive: !currentActive }),
      });
      if (res.ok) {
        toast.success(!currentActive ? "Automation resumed." : "Automation paused.");
        refetchFunnels();
      }
    } catch {
      toast.error("Could not update automation.");
    }
  };

  const handleDeleteRule = async (ruleId: string) => {
    try {
      const res = await fetch("/api/meta/growth-funnel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_rule", ruleId }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Automation deleted.");
        refetchFunnels();
      }
    } catch {
      toast.error("Failed to delete automation.");
    }
  };

  const handleToggleAutoReply = async (nextEnabled: boolean) => {
    setIsAutoReplySaving(true);
    try {
      const res = await fetch("/api/meta/auto-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: nextEnabled }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(nextEnabled ? "AI Auto-Reply turned ON." : "AI Auto-Reply turned OFF.");
        refetchAutoReply();
      } else {
        toast.error(data.error || "Could not update AI Auto-Reply.");
      }
    } catch {
      toast.error("Could not update AI Auto-Reply.");
    } finally {
      setIsAutoReplySaving(false);
    }
  };

  const handleSaveIceBreakers = async () => {
    const valid = iceBreakers.filter((ib) => ib.question.trim());
    if (valid.length === 0) {
      toast.error("Add at least one Ice Breaker question before saving.");
      return;
    }
    setIsSavingBasics(true);
    try {
      const res = await fetch("/api/meta/basics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "set_ice_breakers", iceBreakers: valid }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("DM Ice Breakers saved to Instagram!");
        refetchBasics();
      } else {
        toast.error(data.error || "Failed to save Ice Breakers.");
      }
    } catch (err: any) {
      toast.error(err?.message || "Network error saving Ice Breakers.");
    } finally {
      setIsSavingBasics(false);
    }
  };

  const handleSaveMenu = async () => {
    const valid = menuItems.filter((m) => m.title.trim() && m.url.trim());
    if (valid.length === 0) {
      toast.error("Add at least one DM menu button with a title and HTTPS URL.");
      return;
    }
    setIsSavingBasics(true);
    try {
      const res = await fetch("/api/meta/basics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_persistent_menu",
          menuItems: valid.map((m) => ({ type: "web_url", title: m.title, url: m.url })),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Persistent DM Menu updated on Instagram!");
        refetchBasics();
      } else {
        toast.error(data.error || "Failed to save DM menu.");
      }
    } catch (err: any) {
      toast.error(err?.message || "Network error saving DM menu.");
    } finally {
      setIsSavingBasics(false);
    }
  };

  const handleRunRewind = async () => {
    if (!keyword.trim() || !dmText.trim()) {
      toast.error("Enter a trigger keyword and DM message in New Auto-DM first.");
      return;
    }
    const validAttachments = attachments
      .map((a) => ({ ...a, url: a.url.trim() }))
      .filter((a) => a.url.length > 0)
      .slice(0, 5);

    setIsRunningRewind(true);
    setRewindLogs(null);
    try {
      const res = await fetch("/api/meta/growth-funnel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "run_manual",
          mediaId: rewindMediaId.trim() || "latest",
          keyword: keyword.trim(),
          excludedKeywords: excludedWords.trim() || undefined,
          publicReplyTemplate: enablePublicReply ? publicReplies[0] : undefined,
          publicReplyVariations: enablePublicReply ? publicReplies.filter(Boolean) : [],
          requireFollow,
          followGateMessage: followGateMsg,
          unlockedContentText: dmText,
          buttonLabel: buttonLabel.trim() || undefined,
          buttonUrl: buttonUrl.trim() || undefined,
          attachments: validAttachments,
          attachmentType: validAttachments[0]?.type || undefined,
          attachmentUrl: validAttachments[0]?.url || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setRewindLogs(data.results || []);
        toast.success(
          `Checked ${data.totalCommentsChecked} comments and sent ${data.processedCount} Auto-DMs!`
        );
      } else {
        toast.error(data.error || "Could not scan comments.");
      }
    } catch (err: any) {
      toast.error(err?.message || "Network error scanning comments.");
    } finally {
      setIsRunningRewind(false);
    }
  };

  const handleCopyIgMe = (link: string) => {
    navigator.clipboard.writeText(link);
    setCopiedIgMe(true);
    setTimeout(() => setCopiedIgMe(false), 1800);
    toast.success("Direct DM link copied!");
  };

  const accountHandle = capabilities?.username || "youraccount";

  return (
    <div className="flex min-h-screen bg-[#fafaf9] dark:bg-[#111110] text-[#0f0f0e] dark:text-[#f5f5f3] font-sans overflow-x-clip">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        <Header
          user={authData?.user}
          accountUsername={capabilities?.username}
          isConnected={capabilities?.connected}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-7xl mx-auto w-full space-y-6">
          {/* Header + Outcome KPIs */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#e4e4e0] dark:border-[#262623] pb-5">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-[11px] font-mono text-[#fc4c02] uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-[#fc4c02]" />
                <span>Instagram Auto-DM Studio</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-normal tracking-[-0.025em] text-[#0f0f0e] dark:text-[#f5f5f3] font-headline">
                Turn comments into DMs &amp; clicks
              </h1>
              <p className="text-sm text-[#6b6b66] dark:text-[#8e8e88]">
                Pick a reel or post, choose a keyword, optionally ask for a follow, and send your link automatically.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3 shrink-0">
              <div className="px-2.5 sm:px-4 py-2.5 rounded-[12px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] min-w-0">
                <span className="text-[9px] sm:text-[10px] font-mono uppercase text-[#6b6b66] dark:text-[#8e8e88] block whitespace-nowrap">DMs Sent</span>
                <span className="text-base sm:text-lg font-mono font-medium text-[#0f0f0e] dark:text-[#f5f5f3] tabular-nums">
                  {funnelStats.dmsSent}
                </span>
              </div>
              <div
                className="px-2.5 sm:px-4 py-2.5 rounded-[12px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] min-w-0"
                title="Unique users who converted after hitting Follow Gate"
              >
                <span className="text-[9px] sm:text-[10px] font-mono uppercase text-[#6b6b66] dark:text-[#8e8e88] block whitespace-nowrap">New Followers</span>
                <span className="text-base sm:text-lg font-mono font-medium text-[#1f9d55] dark:text-[#34d399] tabular-nums">
                  {funnelStats.followersGained}
                </span>
              </div>
              <div className="px-2.5 sm:px-4 py-2.5 rounded-[12px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] min-w-0">
                <span className="text-[9px] sm:text-[10px] font-mono uppercase text-[#6b6b66] dark:text-[#8e8e88] block whitespace-nowrap">Active</span>
                <span className="text-base sm:text-lg font-mono font-medium text-[#fc4c02] tabular-nums">
                  {activeFunnels.filter((f: any) => f.is_active).length}
                </span>
              </div>
            </div>
          </div>

          {/* Navigation Pill Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex w-full sm:w-auto overflow-x-auto no-scrollbar gap-1 p-1 rounded-full bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623]">
              {[
                { id: "create", label: "New Auto-DM", icon: Plus },
                { id: "flows", label: `My Flows (${activeFunnels.length})`, icon: Zap },
                { id: "basics", label: "DM Basics & Starters", icon: MessageCircle },
                { id: "rewind", label: "Rewind", icon: RotateCcw },
              ].map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id as any)}
                    className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                      active
                        ? "bg-[#0f0f0e] text-white dark:bg-[#fafaf9] dark:text-[#0f0f0e]"
                        : "text-[#6b6b66] dark:text-[#8e8e88] hover:text-[#0f0f0e] dark:hover:text-[#f5f5f3]"
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${active ? "text-[#fc4c02]" : ""}`} />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {activeTab === "create" && (
              <button
                type="button"
                onClick={() => setShowMobilePreview((v) => !v)}
                className="lg:hidden w-full py-2.5 px-4 rounded-full bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] text-xs font-medium flex items-center justify-between cursor-pointer"
              >
                <span>{showMobilePreview ? "Hide Phone Preview" : "Show Live Phone Preview"}</span>
                <span className="font-mono text-[#fc4c02]">{showMobilePreview ? "▲" : "▼"}</span>
              </button>
            )}
          </div>

          {/* ================================================================= */}
          {/* TAB 1: CREATORFLOW-STYLE TWO-PANE VISUAL FLOW BUILDER */}
          {/* ================================================================= */}
          {activeTab === "create" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* LEFT PANE: LIVE INTERACTIVE IPHONE PREVIEW */}
              <div
                className={`lg:col-span-5 lg:sticky lg:top-20 rounded-[14px] border border-[#e4e4e0] dark:border-[#262623] bg-[#f2f2f0] dark:bg-[#141413] p-5 space-y-4 ${
                  showMobilePreview ? "block" : "hidden lg:block"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-[#8e8e88] uppercase">
                    Live Preview
                  </span>
                  <span className="text-[11px] text-[#34d399] font-mono flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#34d399]" /> Updates as you type
                  </span>
                </div>

                {/* Phone Frame (always dark Instagram screen inside) */}
                <div className="max-w-[310px] mx-auto rounded-[28px] border-[4px] border-[#262623] bg-[#0b0b0a] text-[#f5f5f3] overflow-hidden shadow-2xl">
                  {/* Notch Header */}
                  <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between text-[11px] bg-[#121211]">
                    <span className="font-semibold text-white">@{accountHandle}</span>
                    <span className="text-[10px] font-mono text-[#8e8e88]">Instagram</span>
                  </div>

                  {/* Screen Content by Preview Tab */}
                  <div className="p-3.5 min-h-[340px] flex flex-col justify-between bg-[#0f0f0e] text-[#f5f5f3]">
                    {previewScreen === "post" && (
                      <div className="space-y-3">
                        <div className="aspect-square rounded-[10px] bg-[#1c1c1a] border border-white/10 overflow-hidden flex items-center justify-center">
                          {(postScope === "story_reply" && (selectedStory?.media_url || selectedStory?.thumbnail_url)) ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={selectedStory.thumbnail_url || selectedStory.media_url}
                              alt="Selected story"
                              className="w-full h-full object-cover"
                            />
                          ) : selectedPost?.media_url || selectedPost?.thumbnail_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={
                                selectedPost.media_type === "VIDEO" || selectedPost.media_type === "REELS"
                                  ? selectedPost.thumbnail_url || selectedPost.media_url
                                  : selectedPost.media_url || selectedPost.thumbnail_url
                              }
                              alt="Selected reel"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="text-center p-4 space-y-1.5">
                              <ImageIcon className="w-7 h-7 text-[#6b6b66] mx-auto" />
                              <p className="text-[11px] text-[#8e8e88]">
                                {postScope === "story_mention"
                                  ? "Triggers when anyone @mentions you in their Story"
                                  : postScope === "story_reply"
                                    ? storyScope === "all_stories"
                                      ? "Applies to replies on any live Story"
                                      : "Pick a live Story on the right"
                                    : postScope === "all"
                                      ? "Applies to every post & reel"
                                      : postScope === "next"
                                        ? "Applies to your next post"
                                        : "Pick a post on the right"}
                              </p>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-zinc-400">
                          <div className="flex items-center gap-3">
                            <Heart className="w-4 h-4" />
                            <MessageCircle className="w-4 h-4 text-[#fc4c02]" />
                            <Send className="w-4 h-4" />
                          </div>
                          <Bookmark className="w-4 h-4" />
                        </div>
                        <p className="text-[11px] text-zinc-300 line-clamp-2">
                          <span className="font-semibold text-white mr-1">@{accountHandle}</span>
                          {selectedPost?.caption || `Comment "${keyword || "LINK"}" below and I'll DM you right away!`}
                        </p>
                      </div>
                    )}

                    {previewScreen === "comment" && (
                      <div className="space-y-3 my-auto">
                        <div className="p-3 rounded-[10px] bg-[#181816] border border-white/10 space-y-2">
                          <div className="flex items-start gap-2">
                            <div className="w-6 h-6 rounded-full bg-zinc-800 shrink-0 flex items-center justify-center text-[10px] text-white font-bold">
                              S
                            </div>
                            <div className="text-xs space-y-1">
                              <span className="font-semibold text-white">sarah.creates</span>
                              <p className="text-zinc-200">
                                Please send the{" "}
                                <span className="px-1.5 py-0.5 rounded bg-[#fc4c02]/20 text-[#fc4c02] font-mono text-[11px]">
                                  {keyword.toUpperCase() || "LINK"}
                                </span>
                              </p>
                            </div>
                          </div>

                          {enablePublicReply && publicReplies[0]?.trim() && (
                            <div className="ml-6 pl-3 border-l border-[#2e2e2a] pt-1">
                              <span className="text-[11px] font-semibold text-white block">
                                @{accountHandle}
                              </span>
                              <p className="text-[11px] text-[#c9c9c4]">
                                {publicReplies[0].replace(/\{username\}/gi, "sarah.creates")}
                              </p>
                            </div>
                          )}
                        </div>
                        <p className="text-[10px] text-center text-[#6b6b66] font-mono">
                          Public replies rotate randomly to look human
                        </p>
                      </div>
                    )}

                    {previewScreen === "follow" && (
                      <div className="space-y-3 my-auto">
                        <div className="p-3.5 rounded-2xl rounded-bl-sm bg-[#1f1f1c] border border-white/10 text-xs text-zinc-100 space-y-2.5">
                          <p className="leading-relaxed">
                            {requireFollow
                              ? followGateMsg.replace(/\{username\}/gi, "sarah.creates")
                              : "Follow Gate is turned OFF — everyone gets your link right away."}
                          </p>
                          {requireFollow && (
                            <div className="space-y-1.5 pt-1">
                              <div className="w-full py-1.5 text-center rounded-lg bg-[#2c2c28] text-white text-[11px] font-medium">
                                Visit Profile
                              </div>
                              <div className="w-full py-1.5 text-center rounded-lg bg-[#fc4c02] text-white text-[11px] font-medium">
                                I&apos;m following
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {previewScreen === "dm" && (
                      <div className="space-y-3 my-auto">
                        <div className="flex justify-end">
                          <div className="px-3 py-1.5 rounded-2xl rounded-br-sm bg-zinc-800 text-[11px] text-zinc-300">
                            Commented &quot;{keyword.toUpperCase() || "LINK"}&quot;
                          </div>
                        </div>

                        <div className="max-w-[90%] rounded-2xl rounded-bl-sm bg-[#2563eb] text-white p-3.5 text-xs space-y-2.5 shadow-lg">
                          <p className="leading-relaxed whitespace-pre-wrap">
                            {dmText.replace(/\{username\}/gi, "sarah.creates")}
                          </p>

                          {(buttonLabel.trim() || buttonUrl.trim()) && (
                            <div className="pt-1 border-t border-white/20">
                              <div className="w-full py-2 px-3 rounded-xl bg-white text-[#0f0f0e] font-semibold text-center text-[11px] flex items-center justify-center gap-1.5">
                                <span>{buttonLabel.trim() || "Open Link"}</span>
                                <ExternalLink className="w-3 h-3" />
                              </div>
                            </div>
                          )}

                          {attachments
                            .filter((a) => a.type === "file" && a.url.trim())
                            .map((att, idx, arr) => (
                              <div
                                key={`${att.url}-${idx}`}
                                className="w-full py-2 px-3 rounded-xl bg-white text-[#0f0f0e] font-semibold text-center text-[11px] flex items-center justify-center gap-1.5"
                              >
                                <span className="truncate">
                                  {att.name
                                    ? att.name.replace(/\.pdf$/i, "").slice(0, 20)
                                    : arr.length > 1
                                      ? `Open PDF ${idx + 1}`
                                      : "Open PDF"}
                                </span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </div>
                            ))}

                          {attachments
                            .filter((a) => a.type !== "file" && a.url.trim())
                            .map((att, idx) => (
                              <div
                                key={`${att.url}-${idx}`}
                                className="px-2.5 py-1.5 rounded-lg bg-black/20 text-[10px] font-mono truncate"
                              >
                                {att.type.toUpperCase()}: {att.name || att.url}
                              </div>
                            ))}
                        </div>
                      </div>
                    )}

                    <div className="pt-3 border-t border-white/10 text-[10px] text-center text-[#6b6b66]">
                      Preview of what followers see on Instagram
                    </div>
                  </div>
                </div>

                {/* Preview Switcher Pills */}
                <div className="grid grid-cols-4 gap-1 p-1 rounded-full bg-[#1c1c1a] border border-[#262623]">
                  {[
                    { id: "post", label: "Post" },
                    { id: "comment", label: "Comment" },
                    { id: "follow", label: "Follow" },
                    { id: "dm", label: "DM Card" },
                  ].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setPreviewScreen(s.id as any)}
                      className={`py-1.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                        previewScreen === s.id
                          ? "bg-[#fafaf9] text-[#0f0f0e]"
                          : "text-[#8e8e88] hover:text-white"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* RIGHT PANE: NUMBERED 1-4 CREATOR STEPS */}
              <form onSubmit={handleActivateFlow} className="lg:col-span-7 space-y-5">
                {/* Quick-Start Creator Templates */}
                <div className="p-4 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#3a3a37] dark:text-[#c9c9c4] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#fc4c02]" />
                      Starter Templates
                    </span>
                    <span className="text-[11px] text-[#6b6b66]">Click to pre-fill steps</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {FLOW_TEMPLATES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => applyTemplate(t)}
                        className="text-left p-2.5 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] hover:bg-[#f2f2f0] dark:hover:bg-[#1c1c1a] border border-[#e4e4e0] dark:border-[#262623] text-xs transition-colors cursor-pointer"
                      >
                        <span className="font-medium text-[#0f0f0e] dark:text-[#f5f5f3] block truncate">{t.name}</span>
                        <span className="font-mono text-[10px] text-[#fc4c02]">
                          {t.keyword === "*" ? "Any Story Reply" : t.keyword === "STORY_MENTION" ? "Auto on @Mention" : `Keyword: ${t.keyword}`}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* STEP 1: TRIGGER SOURCE (POST / REEL / STORY REPLY / STORY MENTION) */}
                <div className="p-5 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-[#0f0f0e] text-white dark:bg-[#fafaf9] dark:text-[#0f0f0e] font-mono text-xs font-semibold flex items-center justify-center">
                        1
                      </span>
                      <h2 className="text-sm font-medium text-[#0f0f0e] dark:text-[#f5f5f3]">
                        When someone interacts on
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        refetchPosts();
                        refetchStories();
                      }}
                      className="text-[11px] text-[#8e8e88] hover:text-[#0f0f0e] dark:text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${isPostsLoading || isStoriesLoading ? "animate-spin" : ""}`} />
                      Refresh
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                    {[
                      { id: "specific", label: "Specific post" },
                      { id: "next", label: "Next post" },
                      { id: "all", label: "All posts" },
                      { id: "story_reply", label: "Story Reply" },
                      { id: "story_mention", label: "Story @Mention" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setPostScope(opt.id as any);
                          if (opt.id === "story_mention") {
                            setKeyword("STORY_MENTION");
                          } else if (opt.id === "story_reply" && keyword === "STORY_MENTION") {
                            setKeyword("*");
                          } else if (keyword === "STORY_MENTION" || keyword === "*") {
                            setKeyword("LINK");
                          }
                          setPreviewScreen("post");
                        }}
                        className={`py-2 px-2.5 rounded-[10px] border text-center font-medium transition-colors cursor-pointer truncate ${
                          postScope === opt.id
                            ? "bg-[#0f0f0e] text-white border-[#0f0f0e] dark:bg-[#fafaf9] dark:text-[#0f0f0e] dark:border-[#fafaf9]"
                            : "bg-[#fafaf9] dark:bg-[#111110] text-[#8e8e88] border-[#e4e4e0] dark:border-[#262623] hover:text-[#0f0f0e] dark:text-white"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {postScope === "story_mention" && (
                    <div className="p-3 rounded-[10px] bg-[#fc4c02]/10 border border-[#fc4c02]/25 text-xs text-[#0f0f0e] dark:text-[#f5f5f3]">
                      Triggers automatically whenever any user <span className="font-mono font-semibold text-[#fc4c02]">@mentions</span> your account in their Instagram Story — no keyword needed!
                    </div>
                  )}

                  {postScope === "story_reply" && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setStoryScope("all_stories");
                            setSelectedStory(null);
                          }}
                          className={`py-2 px-3 rounded-[10px] border font-medium cursor-pointer ${
                            storyScope === "all_stories"
                              ? "border-[#fc4c02] bg-[#fc4c02]/10 text-[#0f0f0e] dark:text-white"
                              : "border-[#e4e4e0] dark:border-[#262623] text-[#8e8e88]"
                          }`}
                        >
                          Any Active Story
                        </button>
                        <button
                          type="button"
                          onClick={() => setStoryScope("specific_story")}
                          className={`py-2 px-3 rounded-[10px] border font-medium cursor-pointer ${
                            storyScope === "specific_story"
                              ? "border-[#fc4c02] bg-[#fc4c02]/10 text-[#0f0f0e] dark:text-white"
                              : "border-[#e4e4e0] dark:border-[#262623] text-[#8e8e88]"
                          }`}
                        >
                          Specific Live Story ({liveStories.length})
                        </button>
                      </div>

                      {storyScope === "specific_story" && (
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 max-h-48 overflow-y-auto p-1">
                          {isStoriesLoading ? (
                            <div className="col-span-full py-5 text-center text-xs text-[#8e8e88]">
                              Loading your active 24h Stories...
                            </div>
                          ) : liveStories.length === 0 ? (
                            <div className="col-span-full py-5 text-center text-xs text-[#8e8e88]">
                              No active Instagram Stories right now (Stories stay live for 24h) — use &quot;Any Active Story&quot; to automate every Story automatically!
                            </div>
                          ) : (
                            liveStories.map((st: any) => {
                              const isSel = selectedStory?.id === st.id;
                              return (
                                <button
                                  key={st.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedStory(st);
                                    setPreviewScreen("post");
                                  }}
                                  className={`relative aspect-[9/16] rounded-[10px] overflow-hidden border-2 transition-all cursor-pointer ${
                                    isSel
                                      ? "border-[#fc4c02] ring-2 ring-[#fc4c02]/30"
                                      : "border-[#e4e4e0] dark:border-[#262623] opacity-80 hover:opacity-100"
                                  }`}
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={st.thumbnail_url || st.media_url}
                                    alt={st.caption || "Instagram Story"}
                                    className="w-full h-full object-cover"
                                  />
                                  {isSel && (
                                    <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#fc4c02] text-white flex items-center justify-center">
                                      <Check className="w-3 h-3" />
                                    </span>
                                  )}
                                </button>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {postScope === "specific" && (
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 max-h-48 overflow-y-auto p-1">
                      {isPostsLoading ? (
                        <div className="col-span-full py-6 text-center text-xs text-[#8e8e88]">
                          Loading your Reels &amp; Posts...
                        </div>
                      ) : recentPosts.length === 0 ? (
                        <div className="col-span-full py-6 text-center text-xs text-[#8e8e88]">
                          Connect Instagram in Settings to browse your Reels &amp; Posts.
                        </div>
                      ) : (
                        recentPosts.map((p: any) => {
                          const isSel = selectedPost?.id === p.id;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                setSelectedPost(p);
                                setPreviewScreen("post");
                              }}
                              className={`relative aspect-square rounded-[10px] overflow-hidden border-2 transition-all cursor-pointer ${
                                isSel
                                  ? "border-[#fc4c02] ring-2 ring-[#fc4c02]/30"
                                  : "border-[#e4e4e0] dark:border-[#262623] opacity-75 hover:opacity-100"
                              }`}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={p.thumbnail_url || p.media_url}
                                alt={p.caption || "Instagram post"}
                                className="w-full h-full object-cover"
                              />
                              {isSel && (
                                <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#fc4c02] text-white flex items-center justify-center">
                                  <Check className="w-3 h-3" />
                                </span>
                              )}
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                {/* STEP 2: AND THEIR COMMENT / REPLY INCLUDES */}
                {postScope !== "story_mention" && (
                  <div className="p-5 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-4">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-[#0f0f0e] text-white dark:bg-[#fafaf9] dark:text-[#0f0f0e] font-mono text-xs font-semibold flex items-center justify-center">
                        2
                      </span>
                      <h2 className="text-sm font-medium text-[#0f0f0e] dark:text-[#f5f5f3]">
                        {postScope === "story_reply" ? "And their Story reply includes" : "And their comment includes"}
                      </h2>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="space-y-1.5">
                        <label className="text-[#3a3a37] dark:text-[#c9c9c4] font-medium block">
                          {postScope === "story_reply" ? "Trigger word (or * for Any Reply)" : "Trigger word (case-insensitive)"}
                        </label>
                        <input
                          type="text"
                          value={keyword}
                          onFocus={() => setPreviewScreen("comment")}
                          onChange={(e) => setKeyword(e.target.value)}
                          placeholder={postScope === "story_reply" ? "*" : "LINK"}
                          className="w-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-[10px] px-3 py-2 text-xs text-[#0f0f0e] dark:text-white font-mono uppercase focus:outline-none focus:border-[#fc4c02]"
                          required
                        />
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {(postScope === "story_reply" ? ["*", "LINK", "YES", "PRICE", "GUIDE"] : ["LINK", "BUY", "GUIDE", "PRICE", "CODE", "DETAILS"]).map((k) => (
                            <button
                              key={k}
                              type="button"
                              onClick={() => {
                                setKeyword(k);
                                setPreviewScreen("comment");
                              }}
                              className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-[#8e8e88] hover:text-[#0f0f0e] dark:text-white cursor-pointer"
                            >
                              {k === "*" ? "* (Any Reply)" : k}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[#3a3a37] dark:text-[#c9c9c4] font-medium block">
                          Excluded words (optional, comma-separated)
                        </label>
                        <input
                          type="text"
                          value={excludedWords}
                          onChange={(e) => setExcludedWords(e.target.value)}
                          placeholder="e.g. spam, scam, fake"
                          className="w-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-[10px] px-3 py-2 text-xs text-[#0f0f0e] dark:text-white placeholder:text-[#6b6b66] focus:outline-none focus:border-[#fc4c02]"
                        />
                      </div>
                    </div>

                    {/* 3 Rotating Public Comment Replies (posts/reels only) */}
                    {postScope !== "story_reply" && (
                      <div className="pt-2 border-t border-[#e4e4e0] dark:border-[#262623] space-y-2.5 text-xs">
                        <label className="flex items-center justify-between cursor-pointer">
                          <span className="font-medium text-[#3a3a37] dark:text-[#c9c9c4]">
                            Also reply publicly to their comment (3 rotating replies so it feels natural)
                          </span>
                          <input
                            type="checkbox"
                            checked={enablePublicReply}
                            onChange={(e) => setEnablePublicReply(e.target.checked)}
                            className="accent-[#fc4c02] w-4 h-4 cursor-pointer"
                          />
                        </label>

                        {enablePublicReply && (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            {[0, 1, 2].map((i) => (
                              <input
                                key={i}
                                type="text"
                                value={publicReplies[i]}
                                onFocus={() => setPreviewScreen("comment")}
                                onChange={(e) => {
                                  const next = [...publicReplies] as [string, string, string];
                                  next[i] = e.target.value;
                                  setPublicReplies(next);
                                }}
                                placeholder={`Variation ${i + 1}`}
                                className="bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-[10px] px-2.5 py-2 text-xs text-[#0f0f0e] dark:text-white placeholder:text-[#6b6b66] focus:outline-none focus:border-[#fc4c02]"
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* STEP 3: PRE-DM FOLLOW GATE */}
                <div className="p-5 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-[#0f0f0e] text-white dark:bg-[#fafaf9] dark:text-[#0f0f0e] font-mono text-xs font-semibold flex items-center justify-center">
                        3
                      </span>
                      <div>
                        <h2 className="text-sm font-medium text-[#0f0f0e] dark:text-[#f5f5f3]">
                          Ask them to follow you first (Follow Gate)
                        </h2>
                        <p className="text-[11px] text-[#8e8e88]">
                          Grows your follower count automatically before unlocking links.
                        </p>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={requireFollow}
                      onChange={(e) => {
                        setRequireFollow(e.target.checked);
                        setPreviewScreen("follow");
                      }}
                      className="accent-[#fc4c02] w-4 h-4 cursor-pointer"
                    />
                  </div>

                  {requireFollow && (
                    <textarea
                      rows={2}
                      value={followGateMsg}
                      onFocus={() => setPreviewScreen("follow")}
                      onChange={(e) => setFollowGateMsg(e.target.value)}
                      className="w-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-[10px] p-3 text-xs text-[#0f0f0e] dark:text-white focus:outline-none focus:border-[#fc4c02] resize-none"
                    />
                  )}
                </div>

                {/* STEP 4: PRIMARY DM + CLICKABLE BUTTON LINK */}
                <div className="p-5 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-4 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-[#0f0f0e] text-white dark:bg-[#fafaf9] dark:text-[#0f0f0e] font-mono text-xs font-semibold flex items-center justify-center">
                      4
                    </span>
                    <h2 className="text-sm font-medium text-[#0f0f0e] dark:text-[#f5f5f3]">
                      Then send this DM &amp; Button Link
                    </h2>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[#3a3a37] dark:text-[#c9c9c4] font-medium block">DM Message</label>
                    <textarea
                      rows={3}
                      value={dmText}
                      onFocus={() => setPreviewScreen("dm")}
                      onChange={(e) => setDmText(e.target.value)}
                      className="w-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-[10px] p-3 text-xs text-[#0f0f0e] dark:text-white focus:outline-none focus:border-[#fc4c02] resize-none"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[#3a3a37] dark:text-[#c9c9c4] font-medium block">
                        Button Label (max 20)
                      </label>
                      <input
                        type="text"
                        maxLength={20}
                        value={buttonLabel}
                        onFocus={() => setPreviewScreen("dm")}
                        onChange={(e) => setButtonLabel(e.target.value)}
                        placeholder="Open Link"
                        className="w-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-[10px] px-3 py-2 text-xs text-[#0f0f0e] dark:text-white focus:outline-none focus:border-[#fc4c02]"
                      />
                    </div>
                    <div className="sm:col-span-2 space-y-1">
                      <label className="text-[#3a3a37] dark:text-[#c9c9c4] font-medium block">
                        Destination URL (Store, Wishlink, Topmate, PDF...)
                      </label>
                      <input
                        type="url"
                        value={buttonUrl}
                        onFocus={() => setPreviewScreen("dm")}
                        onChange={(e) => setButtonUrl(e.target.value)}
                        placeholder="https://yourstore.com/link"
                        className="w-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-[10px] px-3 py-2 text-xs text-[#0f0f0e] dark:text-white placeholder:text-[#6b6b66] focus:outline-none focus:border-[#fc4c02]"
                      />
                    </div>
                  </div>

                  {/* Optional Multi-Attachment Builder (up to 5 PDFs / Images / Videos / Voice Notes) */}
                  <div className="space-y-2.5 pt-3 border-t border-[#e4e4e0] dark:border-[#262623]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-medium text-[#3a3a37] dark:text-[#c9c9c4] block">
                          Attachments ({attachments.length}/5) — PDFs, Images, Videos, Voice Notes
                        </span>
                        <span className="text-[11px] text-[#6b6b66] dark:text-[#8e8e88]">
                          PDFs are sent as direct clickable DM buttons; photos, videos &amp; audio are sent in sequence.
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {attachments.length < 5 && (
                          <button
                            type="button"
                            onClick={() =>
                              setAttachments((prev) => [...prev, { type: "file", url: "" }])
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#e4e4e0] dark:border-[#262623] bg-[#fafaf9] dark:bg-[#111110] hover:border-[#fc4c02] text-[11px] font-medium text-[#0f0f0e] dark:text-white cursor-pointer"
                          >
                            <Plus className="w-3 h-3 text-[#fc4c02]" />
                            <span>Add Link</span>
                          </button>
                        )}
                        <label
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#e4e4e0] dark:border-[#262623] bg-[#fafaf9] dark:bg-[#111110] hover:border-[#fc4c02] text-[11px] font-medium text-[#0f0f0e] dark:text-white ${
                            attachments.length >= 5 ? "opacity-50 pointer-events-none" : "cursor-pointer"
                          }`}
                        >
                          <Upload className="w-3.5 h-3.5 text-[#fc4c02] shrink-0" />
                          <span>{isUploadingFlowMedia ? "Uploading..." : "Upload Files"}</span>
                          <input
                            type="file"
                            multiple
                            accept=".pdf,.mp4,.mov,.webm,.jpg,.jpeg,.png,.webp,.m4a,.mp3,.wav,application/pdf,video/*,image/*,audio/*"
                            className="hidden"
                            onChange={(e) => {
                              if (e.target.files?.length) {
                                handleUploadFlowAttachments(e.target.files);
                              }
                              e.target.value = "";
                            }}
                          />
                        </label>
                      </div>
                    </div>

                    {attachments.length > 0 && (
                      <div className="space-y-2">
                        {attachments.map((att, idx) => (
                          <div
                            key={idx}
                            className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623]"
                          >
                            <select
                              value={att.type}
                              onChange={(e) => {
                                const val = e.target.value as "file" | "image" | "video" | "audio";
                                setAttachments((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, type: val } : item))
                                );
                                setPreviewScreen("dm");
                              }}
                              className="sm:col-span-3 bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg px-2.5 py-1.5 text-xs text-[#0f0f0e] dark:text-white"
                            >
                              <option value="file">PDF / File</option>
                              <option value="image">Image</option>
                              <option value="video">Video (.mp4)</option>
                              <option value="audio">Voice Note</option>
                            </select>
                            <div className="sm:col-span-7 flex items-center gap-1.5 min-w-0">
                              <input
                                type="url"
                                value={att.url}
                                onFocus={() => setPreviewScreen("dm")}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setAttachments((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, url: val } : item))
                                  );
                                }}
                                placeholder={att.type === "file" ? "PDF HTTPS URL..." : "Media HTTPS URL..."}
                                className="w-full bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-lg px-2.5 py-1.5 text-xs text-[#0f0f0e] dark:text-white placeholder:text-[#6b6b66] focus:outline-none focus:border-[#fc4c02]"
                              />
                            </div>
                            <div className="sm:col-span-2 flex items-center justify-end gap-1.5">
                              {att.url.trim().startsWith("https://") && (
                                <a
                                  href={att.url.trim()}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Open file in new tab to test"
                                  className="p-1.5 rounded-lg border border-[#e4e4e0] dark:border-[#262623] text-[#6b6b66] hover:text-[#fc4c02]"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setAttachments((prev) => prev.filter((_, i) => i !== idx))
                                }
                                title="Remove attachment"
                                className="p-1.5 rounded-lg border border-[#e4e4e0] dark:border-[#262623] text-[#6b6b66] hover:text-red-500 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span className="text-[11px] text-[#8e8e88] flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#34d399]" />
                      Official Meta DM delivery · Zero scraping risk
                    </span>
                    <div className="flex items-center gap-2">
                      {editingRuleId && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            setEditingRuleId(null);
                            setActiveTab("flows");
                          }}
                          className="h-10 px-4 text-xs"
                        >
                          Cancel Edit
                        </Button>
                      )}
                      <Button
                        type="submit"
                        variant="accent"
                        disabled={isSaving}
                        className="h-10 px-6 text-xs font-semibold gap-2"
                      >
                        {isSaving ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Zap className="w-4 h-4" />
                        )}
                        <span>{editingRuleId ? "Save Changes" : "Activate Auto-DM Flow"}</span>
                      </Button>
                    </div>
                  </div>
                </div>
              </form>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 2: MY ACTIVE FLOWS */}
          {/* ================================================================= */}
          {activeTab === "flows" && (
            <div className="space-y-4">
              <div className="p-5 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <span className="text-sm font-medium text-[#0f0f0e] dark:text-[#f5f5f3] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#fc4c02]" />
                    AI Auto-Reply to new comments
                  </span>
                  <p className="text-[11px] text-[#6b6b66] dark:text-[#8e8e88] max-w-xl">
                    OFF by default. When ON, ViraloKit writes a friendly AI reply to each new comment
                    on your last 3 posts, once a day. Your keyword flows above work without this switch.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleAutoReply(!(autoReplyData?.enabled === true))}
                  disabled={isAutoReplySaving || !autoReplyData?.connected}
                  className={`shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    autoReplyData?.enabled
                      ? "bg-[#0f0f0e] text-white border-[#0f0f0e] dark:bg-[#fafaf9] dark:text-[#0f0f0e] dark:border-[#fafaf9]"
                      : "bg-[#fafaf9] dark:bg-[#111110] text-[#8e8e88] border-[#e4e4e0] dark:border-[#262623]"
                  }`}
                >
                  {isAutoReplySaving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        autoReplyData?.enabled ? "bg-[#34d399]" : "bg-[#8e8e88]"
                      }`}
                    />
                  )}
                  <span>{autoReplyData?.enabled ? "ON" : "OFF"}</span>
                </button>
              </div>

              {isFunnelsLoading ? (
                <div className="p-10 text-center text-sm text-[#8e8e88]">
                  Loading your Auto-DM flows...
                </div>
              ) : activeFunnels.length === 0 ? (
                <div className="p-12 text-center rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-3">
                  <Zap className="w-8 h-8 text-[#fc4c02] mx-auto" />
                  <h3 className="font-headline text-xl text-[#0f0f0e] dark:text-white">No Auto-DM flows yet</h3>
                  <p className="text-xs text-[#8e8e88] max-w-sm mx-auto">
                    Create your first comment-to-DM automation in under a minute.
                  </p>
                  <Button
                    variant="accent"
                    onClick={() => setActiveTab("create")}
                    className="text-xs h-9 px-5"
                  >
                    Create First Flow
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {activeFunnels.map((funnel: any) => {
                    const matchedPost =
                      funnel.targetMedia ||
                      (funnel.target_media_id && funnel.target_media_id !== "NEXT_POST"
                        ? recentPosts.find((p: any) => String(p.id) === String(funnel.target_media_id))
                        : null);
                    const targetThumb = matchedPost
                      ? matchedPost.thumbnailUrl ||
                        (matchedPost.media_type === "VIDEO" || matchedPost.media_type === "REELS"
                          ? matchedPost.thumbnail_url || matchedPost.media_url
                          : matchedPost.media_url || matchedPost.thumbnail_url)
                      : null;
                    const targetPermalink =
                      matchedPost?.permalink || funnel.target_media_permalink || null;
                    const targetCaption =
                      matchedPost?.caption || funnel.target_media_caption || null;

                    return (
                    <div
                      key={funnel.id}
                      className="p-5 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-[#fc4c02]/15 text-[#ff7d47] border border-[#fc4c02]/30">
                            {funnel.keyword}
                          </span>
                          <Badge variant={funnel.is_active ? "success" : "secondary"}>
                            {funnel.is_active ? "Live" : "Paused"}
                          </Badge>
                        </div>

                        {/* Attached Post / Reel / Story Thumbnail Strip */}
                        {funnel.funnel_type === "story_mention" || funnel.target_media_id === "STORY_MENTION" ? (
                          <div className="px-2.5 py-1.5 rounded-[8px] bg-[#fc4c02]/10 border border-[#fc4c02]/25 text-[10px] font-mono text-[#fc4c02] flex items-center gap-1.5">
                            <Sparkles className="w-3 h-3 shrink-0" />
                            <span>Story @Mention Auto-DM (Triggers on any Story tag)</span>
                          </div>
                        ) : funnel.target_media_id === "ALL_STORIES" ? (
                          <div className="px-2.5 py-1.5 rounded-[8px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-[10px] font-mono text-[#fc4c02] flex items-center gap-1.5">
                            <ImageIcon className="w-3 h-3 shrink-0" />
                            <span>Story Reply · Applies to ANY live Story</span>
                          </div>
                        ) : funnel.target_media_id && funnel.target_media_id !== "NEXT_POST" ? (
                          <div className="p-2 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] flex items-center gap-2.5">
                            <div className="w-11 h-11 rounded-lg bg-[#181816] overflow-hidden shrink-0 border border-[#e4e4e0] dark:border-[#262623] flex items-center justify-center">
                              {targetThumb ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={targetThumb}
                                  alt={targetCaption || "Attached post"}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <ImageIcon className="w-4 h-4 text-[#6b6b66]" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="text-[10px] font-mono uppercase text-[#fc4c02] block">
                                {funnel.funnel_type === "story_reply"
                                  ? "STORY · Story Reply"
                                  : `${matchedPost?.mediaType || matchedPost?.media_type || "POST"} · Specific Post`}
                              </span>
                              <p className="text-[11px] text-[#3a3a37] dark:text-[#c9c9c4] truncate">
                                {targetCaption || `Media ID: ${funnel.target_media_id}`}
                              </p>
                            </div>
                            {targetPermalink && (
                              <a
                                href={targetPermalink}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Open post on Instagram"
                                className="p-1.5 rounded-lg text-[#6b6b66] hover:text-[#fc4c02] shrink-0"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                        ) : (
                          <div className="px-2.5 py-1.5 rounded-[8px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-[10px] font-mono text-[#6b6b66] dark:text-[#8e8e88] flex items-center gap-1.5">
                            <ImageIcon className="w-3 h-3 text-[#fc4c02] shrink-0" />
                            <span>
                              {funnel.target_media_id === "NEXT_POST"
                                ? "Applies to your next uploaded post"
                                : "Applies to ALL Posts & Reels"}
                            </span>
                          </div>
                        )}

                        <p className="text-xs text-[#3a3a37] dark:text-[#c9c9c4] line-clamp-2 leading-relaxed">
                          {funnel.unlocked_content_text}
                        </p>

                        {funnel.button_url && (
                          <div className="text-[11px] font-mono text-[#8e8e88] flex items-center gap-1.5 truncate">
                            <Link2 className="w-3 h-3 text-[#fc4c02] shrink-0" />
                            <span>{funnel.button_label || "Button"}:</span>
                            <span className="truncate text-[#0f0f0e] dark:text-[#f5f5f3]">{funnel.button_url}</span>
                          </div>
                        )}

                        {((Array.isArray(funnel.attachments) && funnel.attachments.length > 0) ||
                          funnel.attachment_url) && (
                          <div className="flex flex-wrap gap-1">
                            {(Array.isArray(funnel.attachments) && funnel.attachments.length > 0
                              ? funnel.attachments
                              : [{ type: funnel.attachment_type || "file", url: funnel.attachment_url }]
                            ).map((att: any, idx: number) => (
                              <a
                                key={`${att.url}-${idx}`}
                                href={att.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-[#3a3a37] dark:text-[#c9c9c4] hover:border-[#fc4c02]"
                              >
                                <span>{att.type === "file" ? "PDF" : String(att.type || "file").toUpperCase()}</span>
                                {att.name && <span className="truncate max-w-[90px]">{att.name}</span>}
                                <ExternalLink className="w-2.5 h-2.5 text-[#fc4c02]" />
                              </a>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap gap-1.5 text-[10px] font-mono text-[#8e8e88]">
                          <span>{funnel.require_follow ? "Follow Gate ON" : "Instant DM"}</span>
                          <span>·</span>
                          <span>
                            {funnel.funnel_type === "story_mention" || funnel.target_media_id === "STORY_MENTION"
                              ? "Story Mention"
                              : funnel.funnel_type === "story_reply" || funnel.target_media_id === "ALL_STORIES"
                                ? "Story Reply"
                                : funnel.target_media_id === "NEXT_POST"
                                  ? "Next Post"
                                  : funnel.target_media_id
                                    ? "Specific Post"
                                    : "All Posts"}
                          </span>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#e4e4e0] dark:border-[#262623] flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleRule(funnel.id, Boolean(funnel.is_active))}
                          className="text-xs text-[#3a3a37] dark:text-[#c9c9c4] hover:text-[#0f0f0e] dark:text-white inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {funnel.is_active ? (
                            <>
                              <Pause className="w-3.5 h-3.5" /> Pause
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 text-[#34d399]" /> Resume
                            </>
                          )}
                        </button>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleEditRule(funnel)}
                            className="text-xs text-[#fc4c02] hover:underline inline-flex items-center gap-1 cursor-pointer font-medium"
                          >
                            <Pencil className="w-3.5 h-3.5" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRule(funnel.id)}
                            className="text-xs text-[#8e8e88] hover:text-red-400 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        </div>
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 3: DM BASICS (ICE BREAKERS + PERSISTENT MENU + IG.ME LINK) */}
          {/* ================================================================= */}
          {activeTab === "basics" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Ice Breakers Card */}
                <div className="p-6 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-headline text-xl text-[#0f0f0e] dark:text-white">DM Ice Breakers</h2>
                    <p className="text-xs text-[#6b6b66] dark:text-[#8e8e88] mt-0.5">
                      Show tap-to-send FAQ prompts whenever a fan opens a DM. Create an Auto-DM rule using the Payload as its keyword so taps send an automatic DM back!
                    </p>
                  </div>
                  <Badge variant="outline">Max 4</Badge>
                </div>

                <div className="space-y-2.5 text-xs">
                  {iceBreakers.map((ib, idx) => (
                    <div key={idx} className="space-y-1.5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={ib.question}
                          onChange={(e) => {
                            const next = [...iceBreakers];
                            next[idx] = { ...next[idx], question: e.target.value };
                            setIceBreakers(next);
                          }}
                          placeholder="Prompt question shown to fan"
                          className="sm:col-span-2 bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-[10px] px-3 py-2 text-[#0f0f0e] dark:text-white"
                        />
                        <input
                          type="text"
                          value={ib.payload}
                          onChange={(e) => {
                            const next = [...iceBreakers];
                            next[idx] = { ...next[idx], payload: e.target.value };
                            setIceBreakers(next);
                          }}
                          placeholder="Payload (e.g. GET_FREE_GUIDE)"
                          className="bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-[10px] px-3 py-2 font-mono text-[#0f0f0e] dark:text-[#c9c9c4]"
                        />
                      </div>
                      {ib.payload?.trim() && (
                        <button
                          type="button"
                          onClick={() => {
                            setPostScope("all");
                            setKeyword(ib.payload.trim().toUpperCase());
                            setDmText(`Thanks for asking "${ib.question}"! Here are the details you requested.`);
                            setActiveTab("create");
                            toast.info(`Pre-filled Auto-DM flow for payload "${ib.payload.trim()}"`);
                          }}
                          className="text-[11px] text-[#fc4c02] hover:underline font-medium cursor-pointer"
                        >
                          + Create Auto-DM reply for payload &quot;{ib.payload.trim()}&quot; →
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-2">
                  {iceBreakers.length < 4 ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setIceBreakers([...iceBreakers, { question: "", payload: "" }])}
                      className="text-xs"
                    >
                      + Add Prompt
                    </Button>
                  ) : (
                    <span />
                  )}
                  <Button
                    type="button"
                    variant="accent"
                    size="sm"
                    disabled={isSavingBasics}
                    onClick={handleSaveIceBreakers}
                    className="text-xs px-4"
                  >
                    Save Ice Breakers
                  </Button>
                </div>
              </div>

              {/* Persistent Menu & Direct ig.me Link */}
              <div className="space-y-6">
                <div className="p-6 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-headline text-xl text-[#0f0f0e] dark:text-white">Persistent DM Menu</h2>
                      <p className="text-xs text-[#8e8e88] mt-0.5">
                        Always-visible drawer links inside your Instagram DM thread.
                      </p>
                    </div>
                    <Badge variant="outline">Max 5 Links</Badge>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    {menuItems.map((item, idx) => (
                      <div key={idx} className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) => {
                            const next = [...menuItems];
                            next[idx] = { ...next[idx], title: e.target.value };
                            setMenuItems(next);
                          }}
                          placeholder="Button label"
                          className="bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-[10px] px-3 py-2 text-[#0f0f0e] dark:text-white"
                        />
                        <input
                          type="url"
                          value={item.url}
                          onChange={(e) => {
                            const next = [...menuItems];
                            next[idx] = { ...next[idx], url: e.target.value };
                            setMenuItems(next);
                          }}
                          placeholder="https://..."
                          className="col-span-2 bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-[10px] px-3 py-2 text-[#0f0f0e] dark:text-white"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    {menuItems.length < 5 ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setMenuItems([...menuItems, { title: "", url: "" }])}
                        className="text-xs"
                      >
                        + Add Link
                      </Button>
                    ) : (
                      <span />
                    )}
                    <Button
                      type="button"
                      variant="accent"
                      size="sm"
                      disabled={isSavingBasics}
                      onClick={handleSaveMenu}
                      className="text-xs px-4"
                    >
                      Save DM Menu
                    </Button>
                  </div>
                </div>

                {basicsData?.igMeLink && (
                  <div className="p-5 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-xs font-medium text-[#0f0f0e] dark:text-white block">Your Direct DM Link</span>
                      <span className="font-mono text-xs text-[#fc4c02] truncate block mt-0.5">
                        {basicsData.igMeLink}
                      </span>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => handleCopyIgMe(basicsData.igMeLink)}
                      className="text-xs gap-1.5 shrink-0"
                    >
                      {copiedIgMe ? <Check className="w-3.5 h-3.5 text-[#34d399]" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedIgMe ? "Copied" : "Copy"}</span>
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 4: REWIND MISSED COMMENTS */}
          {/* ================================================================= */}
          {activeTab === "rewind" && (
            <div className="max-w-2xl p-6 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-4 text-xs">
              <div>
                <h2 className="font-headline text-2xl text-[#0f0f0e] dark:text-white">Rewind missed comments</h2>
                <p className="text-[#8e8e88] mt-1">
                  Already posted a Reel before turning Auto-DM on? Scan recent comments and send your current DM flow to anyone you missed.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={rewindMediaId}
                  onChange={(e) => setRewindMediaId(e.target.value)}
                  placeholder="latest (or paste Media ID)"
                  className="flex-1 bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-[10px] px-3 py-2 text-[#0f0f0e] dark:text-white font-mono"
                />
                <Button
                  type="button"
                  variant="accent"
                  disabled={isRunningRewind}
                  onClick={handleRunRewind}
                  className="text-xs px-5 h-9 gap-1.5"
                >
                  {isRunningRewind ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                  <span>Scan &amp; Send DMs</span>
                </Button>
              </div>

              {rewindLogs && (
                <div className="pt-3 border-t border-[#e4e4e0] dark:border-[#262623] space-y-2 max-h-60 overflow-y-auto">
                  {rewindLogs.length === 0 ? (
                    <p className="text-[#8e8e88]">No matching comments found on that post.</p>
                  ) : (
                    rewindLogs.map((l: any, idx: number) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-[8px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] flex items-center justify-between"
                      >
                        <div>
                          <span className="font-medium text-[#0f0f0e] dark:text-white">@{l.username}</span>
                          <span className="text-[#8e8e88] ml-2">&quot;{l.comment_text}&quot;</span>
                        </div>
                        <Badge variant={l.dm_sent ? "success" : "destructive"}>{l.status}</Badge>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      <MobileNav />
    </div>
  );
}

export default function AutomationsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#fafaf9] dark:bg-[#111110] flex items-center justify-center text-sm text-[#8e8e88]">
          Loading Auto-DM Studio...
        </div>
      }
    >
      <AutomationsWorkspace />
    </Suspense>
  );
}
