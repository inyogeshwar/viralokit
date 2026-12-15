"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  MessageSquare,
  Send,
  Volume2,
  FileText,
  RefreshCw,
  Loader2,
  Eye,
  CornerUpLeft,
  AlertCircle,
  ChevronLeft,
  Mic,
  Square,
  Upload,
  Clock,
  Film,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { uploadMediaDirect } from "@/lib/cloudinary/client-upload";

export default function MessagesPage() {
  const [selectedConversation, setSelectedConversation] = useState<any | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [recipientId, setRecipientId] = useState("");
  const [recipientUsername, setRecipientUsername] = useState("");
  const [inputText, setInputText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [attachmentMode, setAttachmentMode] = useState<"none" | "audio" | "file" | "video" | "image">("none");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [queuedAttachments, setQueuedAttachments] = useState<
    Array<{ type: "audio" | "file" | "video" | "image"; url: string; name?: string }>
  >([]);
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [activeMessageMenu, setActiveMessageMenu] = useState<string | null>(null);
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});
  const [isRecording, setIsRecording] = useState(false);
  const [isUploadingAttachment, setIsUploadingAttachment] = useState(false);
  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const audioChunksRef = React.useRef<Blob[]>([]);

  const {
    data: convData,
    isLoading: isConvLoading,
    error: convError,
    refetch: refetchConversations,
  } = useQuery({
    queryKey: ["conversations"],
    queryFn: async () => {
      const res = await fetch("/api/meta/conversations");
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || "Failed to load direct conversations.");
      }
      return json;
    },
    refetchInterval: 12000,
  });

  const myIds = React.useMemo(
    () =>
      new Set<string>(
        (Array.isArray(convData?.accountIds) ? convData.accountIds : [convData?.myId])
          .filter(Boolean)
          .map(String)
      ),
    [convData?.accountIds, convData?.myId]
  );
  const myUsername = String(convData?.myUsername || "").toLowerCase();

  const getOtherParticipant = (conv: any) => {
    const list = conv?.participants?.data || [];
    const other = list.find(
      (p: any) =>
        !myIds.has(String(p.id)) &&
        String(p.username || "").toLowerCase() !== myUsername
    );
    return (
      other ||
      list.find((p: any) => !myIds.has(String(p.id))) ||
      list[1] ||
      list[0] || { username: "Instagram User", id: conv?.id }
    );
  };

  const {
    data: msgData,
    isLoading: isMsgLoading,
    error: msgError,
    refetch: refetchMessages,
  } = useQuery({
    queryKey: ["conversation-messages", selectedConversation?.id],
    queryFn: async () => {
      if (!selectedConversation?.id) return { messages: [] };
      const res = await fetch(`/api/meta/conversations?conversationId=${encodeURIComponent(selectedConversation.id)}`);
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || "Failed to load conversation messages.");
      }
      return json;
    },
    enabled: !!selectedConversation?.id,
    refetchInterval: 6000,
  });

  const handleSelectConversation = (conv: any) => {
    setSelectedConversation(conv);
    setMobileShowChat(true);
    const other = getOtherParticipant(conv);
    if (other?.id) {
      setRecipientId(String(other.id));
      setRecipientUsername(other.username || "Instagram User");
    }
    setReplyToId(null);
    setActiveMessageMenu(null);
  };

  const handleSendDM = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = inputText.trim();
    const attachUrl = attachmentUrl.trim();
    const combinedAttachments = [
      ...queuedAttachments,
      ...(attachmentMode !== "none" && attachUrl
        ? [{ type: attachmentMode, url: attachUrl }]
        : []),
    ]
      .filter((att, idx, arr) => arr.findIndex((x) => x.url === att.url) === idx)
      .slice(0, 6);

    if (!text && combinedAttachments.length === 0) {
      toast.error("Please enter a message or attach a file.");
      return;
    }

    if (!recipientId.trim()) {
      toast.error("Please select a conversation or enter a Recipient ID.");
      return;
    }

    if (myIds.has(recipientId.trim())) {
      toast.error("Cannot send a message to your own account.");
      return;
    }

    setIsSending(true);
    try {
      const res = await fetch("/api/meta/dm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_dm",
          recipientId: recipientId.trim(),
          messageText: text || undefined,
          attachments: combinedAttachments.map((att) => ({
            attachmentType: att.type,
            attachmentUrl: att.url,
            name: att.name,
          })),
          replyToMessageId: replyToId || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(`Message sent to @${recipientUsername || recipientId}!`);
        setInputText("");
        setAttachmentUrl("");
        setQueuedAttachments([]);
        setAttachmentMode("none");
        setReplyToId(null);
        refetchMessages();
      } else {
        toast.error(data.error || "Failed to deliver message.");
      }
    } catch (err: any) {
      toast.error(err.message || "Network error sending DM.");
    } finally {
      setIsSending(false);
    }
  };

  const handleReact = async (messageId: string, emoji: string) => {
    if (!recipientId) return;
    setActiveMessageMenu(null);
    try {
      const res = await fetch("/api/meta/dm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "react",
          recipientId,
          messageId,
          reaction: emoji,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(`Reacted with ${emoji}`);
      } else {
        toast.error(data.error || "Failed to react.");
      }
    } catch (err: any) {
      toast.error(err.message || "Error reacting to message.");
    }
  };

  const handleMarkSeen = async () => {
    if (!recipientId) return;
    try {
      const res = await fetch("/api/meta/dm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "sender_action",
          recipientId,
          senderAction: "mark_seen",
        }),
      });
      if (res.ok) {
        toast.success("Marked as seen.");
      } else {
        toast.error("Could not mark as seen.");
      }
    } catch {
      toast.error("Network error marking as seen.");
    }
  };

  const uploadAttachmentFiles = async (
    fileInput: File | FileList | File[],
    preferredMode: "audio" | "file" | "video" | "image"
  ) => {
    const files =
      fileInput instanceof File ? [fileInput] : Array.from(fileInput);
    if (files.length === 0) return;

    const slots = Math.max(0, 6 - queuedAttachments.length);
    if (slots === 0) {
      toast.error("Maximum 6 attachments per message.");
      return;
    }

    setIsUploadingAttachment(true);
    try {
      const added: Array<{ type: "audio" | "file" | "video" | "image"; url: string; name?: string }> = [];
      for (const file of files.slice(0, slots)) {
        const uploaded = await uploadMediaDirect(file);
        const url = uploaded.secureUrl;
        const mime = (file.type || "").toLowerCase();
        const lowerName = file.name.toLowerCase();
        const detectedMode: "audio" | "file" | "video" | "image" =
          mime === "application/pdf" || lowerName.endsWith(".pdf")
            ? "file"
            : mime.startsWith("image/")
              ? "image"
              : mime.startsWith("video/")
                ? "video"
                : mime.startsWith("audio/")
                  ? "audio"
                  : preferredMode;
        added.push({ type: detectedMode, url, name: file.name });
      }
      setQueuedAttachments((prev) => [...prev, ...added].slice(0, 6));
      setAttachmentUrl("");
      setAttachmentMode("none");
      toast.success(
        added.length > 1
          ? `${added.length} attachments queued — click Send!`
          : `Attachment ready — click Send!`
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to upload file.");
    } finally {
      setIsUploadingAttachment(false);
    }
  };

  const handleToggleRecording = async () => {
    if (isRecording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      toast.error("Microphone recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const mime = recorder.mimeType || "audio/webm";
        const ext = mime.includes("mp4") || mime.includes("m4a") ? "m4a" : mime.includes("ogg") ? "ogg" : "webm";
        const blob = new Blob(audioChunksRef.current, { type: mime });
        if (blob.size < 256) {
          toast.error("Recording was too short.");
          return;
        }
        const file = new File([blob], `voice-note-${Date.now()}.${ext}`, { type: mime });
        await uploadAttachmentFiles(file, "audio");
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setAttachmentMode("audio");
      setIsRecording(true);
      toast.info("Recording voice note... click Stop when done.");
    } catch {
      toast.error("Microphone permission denied.");
    }
  };

  const conversations = convData?.conversations || [];
  const messages = msgData?.messages || [];

  const dmWindowInfo = React.useMemo(() => {
    const incoming = messages.find((m: any) => {
      const fid = String(m.from?.id || "");
      const fname = String(m.from?.username || "").toLowerCase();
      return !(myIds.has(fid) || (myUsername !== "" && fname === myUsername));
    });
    const refIso = incoming?.created_time || (messages.length === 0 ? selectedConversation?.updated_time : null);
    if (!refIso) return null;
    const msElapsed = Date.now() - new Date(refIso).getTime();
    const msLeft = 24 * 60 * 60 * 1000 - msElapsed;
    if (msLeft > 0) {
      return { open: true, hoursLeft: Math.max(1, Math.ceil(msLeft / (60 * 60 * 1000))) };
    }
    return { open: false, hoursLeft: 0 };
  }, [messages, selectedConversation, myIds, myUsername]);

  const selectedParticipant = selectedConversation ? getOtherParticipant(selectedConversation) : null;

  return (
    <div className="flex h-dvh bg-[#fafaf9] dark:bg-[#111110] text-[#0f0f0e] dark:text-[#f5f5f3] font-sans overflow-hidden">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0 pb-14 md:pb-0 overflow-hidden">
        <Header />

        <main className="flex-1 flex flex-col p-3 sm:p-6 overflow-hidden max-w-7xl mx-auto w-full">
          {/* Header Bar */}
          <div className="flex items-center justify-between pb-3 shrink-0 gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#fc4c02]">
                  <MessageSquare className="w-3.5 h-3.5" />
                  Live Sync Inbox
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-normal font-headline tracking-tight text-[#0f0f0e] dark:text-white mt-0.5 truncate">
                Direct Messages
              </h1>
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                refetchConversations();
                if (selectedConversation?.id) refetchMessages();
              }}
              disabled={isConvLoading}
              className="text-xs h-9 px-3 gap-1.5 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isConvLoading ? "animate-spin text-[#fc4c02]" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
          </div>

          {/* Main Messaging Interface: Responsive Split on Desktop, Switcher on Mobile */}
          <div className="flex-1 grid grid-cols-1 md:grid-cols-3 min-h-0 bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] rounded-[14px] overflow-hidden">
            {/* Left Column: Conversations List */}
            <div
              className={`border-r border-[#e4e4e0] dark:border-[#262623] flex-col min-h-0 ${
                mobileShowChat ? "hidden md:flex" : "flex"
              }`}
            >
              <div className="p-3.5 border-b border-[#e4e4e0] dark:border-[#262623] flex items-center justify-between">
                <span className="text-xs font-medium text-[#0f0f0e] dark:text-[#f5f5f3]">
                  Chats ({conversations.length})
                </span>
                <span className="text-[11px] font-mono text-[#1f9d55] dark:text-[#34d399] flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#1f9d55] dark:bg-[#34d399]" />
                  Live Sync
                </span>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-[#e4e4e0] dark:divide-[#262623]">
                {isConvLoading ? (
                  <div className="p-8 text-center text-[#6b6b66] dark:text-[#8e8e88] text-xs flex flex-col items-center gap-2">
                    <Loader2 className="w-5 h-5 animate-spin text-[#fc4c02]" />
                    <span>Loading Instagram DMs...</span>
                  </div>
                ) : convError ? (
                  <div className="p-6 text-center space-y-2.5 text-xs">
                    <AlertCircle className="w-5 h-5 text-[#e5484d] mx-auto" />
                    <p className="text-[#0f0f0e] dark:text-white font-medium">
                      {(convError as Error).message}
                    </p>
                    <div className="flex justify-center gap-2">
                      <Button size="sm" variant="secondary" onClick={() => refetchConversations()}>
                        Retry
                      </Button>
                      <Link href="/connect">
                        <Button size="sm" variant="accent">
                          Connect Account
                        </Button>
                      </Link>
                    </div>
                  </div>
                ) : conversations.length === 0 ? (
                  <div className="p-6 text-center text-[#6b6b66] dark:text-[#8e8e88] text-xs space-y-1.5">
                    <p className="font-medium text-[#0f0f0e] dark:text-white">No conversations yet</p>
                    <p className="leading-relaxed">
                      DMs sent to your Instagram account will sync right here automatically.
                    </p>
                  </div>
                ) : (
                  conversations.map((c: any) => {
                    const participant = getOtherParticipant(c);
                    const isSelected = selectedConversation?.id === c.id;
                    const initial = (participant?.username || "U").charAt(0).toUpperCase();

                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSelectConversation(c)}
                        className={`w-full text-left p-3.5 min-h-[58px] hover:bg-[#fafaf9] dark:hover:bg-[#1f1f1c] transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                          isSelected ? "bg-[#fc4c02]/10 border-l-2 border-[#fc4c02]" : ""
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-[#fc4c02] flex items-center justify-center text-white text-xs font-semibold shrink-0 overflow-hidden">
                            {participant?.profile_pic && !failedAvatars[String(participant.id || c.id)] ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={participant.profile_pic}
                                alt={participant?.username || "User"}
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setFailedAvatars((prev) => ({
                                    ...prev,
                                    [String(participant.id || c.id)]: true,
                                  }))
                                }
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              initial
                            )}
                          </div>
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-[#0f0f0e] dark:text-white block truncate">
                              @{participant?.username || participant?.name || "Instagram User"}
                            </span>
                            <span className="text-[11px] font-mono text-[#6b6b66] dark:text-[#8e8e88] block truncate">
                              {c.updated_time ? new Date(c.updated_time).toLocaleDateString() : `ID: ${participant?.id || c.id}`}
                            </span>
                          </div>
                        </div>

                        {c.unread_count > 0 && (
                          <Badge variant="default" className="text-[10px] px-1.5 py-0">
                            {c.unread_count}
                          </Badge>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right Column: Chat Window & Composer */}
            <div
              className={`md:col-span-2 flex-col min-h-0 ${
                mobileShowChat ? "flex" : "hidden md:flex"
              }`}
            >
              {/* Chat Header */}
              <div className="p-3 sm:p-3.5 border-b border-[#e4e4e0] dark:border-[#262623] flex items-center justify-between bg-[#fafaf9] dark:bg-[#141413] gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowChat(false)}
                    className="md:hidden min-w-[36px] min-h-[36px] rounded-full border border-[#e4e4e0] dark:border-[#262623] flex items-center justify-center text-[#0f0f0e] dark:text-white cursor-pointer"
                    aria-label="Back to chats"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div className="flex items-center gap-2.5 min-w-0">
                    {selectedParticipant && (
                      <div className="w-8 h-8 rounded-full bg-[#fc4c02] flex items-center justify-center text-white text-xs font-semibold shrink-0 overflow-hidden">
                        {selectedParticipant.profile_pic &&
                        !failedAvatars[String(selectedParticipant.id || selectedConversation?.id)] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={selectedParticipant.profile_pic}
                            alt={selectedParticipant.username || "User"}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedAvatars((prev) => ({
                                ...prev,
                                [String(selectedParticipant.id || selectedConversation?.id)]: true,
                              }))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          (selectedParticipant.username || "U").charAt(0).toUpperCase()
                        )}
                      </div>
                    )}
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-[#0f0f0e] dark:text-white block truncate">
                        {selectedParticipant
                          ? `@${selectedParticipant.username || selectedParticipant.name || "Chat"}`
                          : "Select a conversation"}
                      </span>
                      {recipientId && (
                        <span className="text-[10px] text-[#6b6b66] dark:text-[#8e8e88] font-mono block truncate">
                          {selectedParticipant?.name ? `${selectedParticipant.name} · ` : ""}
                          {recipientId}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {recipientId && (
                  <div className="flex items-center gap-2 shrink-0">
                    {dmWindowInfo && (
                      <Badge
                        variant={dmWindowInfo.open ? "success" : "warning"}
                        className="text-[10px] py-0.5 px-2 hidden sm:inline-flex gap-1 items-center"
                      >
                        <Clock className="w-3 h-3" />
                        <span>{dmWindowInfo.open ? `24h Open (${dmWindowInfo.hoursLeft}h)` : "24h Period Closed"}</span>
                      </Badge>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleMarkSeen}
                      className="text-[11px] h-8 px-2.5 shrink-0"
                    >
                      <Eye className="w-3.5 h-3.5 mr-1 text-[#fc4c02]" />
                      Mark Seen
                    </Button>
                  </div>
                )}
              </div>

              {/* Chat Message Bubble Stream */}
              <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3 flex flex-col-reverse">
                {isMsgLoading ? (
                  <div className="p-8 text-center text-[#6b6b66] dark:text-[#8e8e88] text-xs flex flex-col items-center gap-2 m-auto">
                    <Loader2 className="w-5 h-5 animate-spin text-[#fc4c02]" />
                    <span>Loading messages...</span>
                  </div>
                ) : msgError ? (
                  <div className="text-center text-xs m-auto p-4 space-y-2">
                    <AlertCircle className="w-5 h-5 text-[#e5484d] mx-auto" />
                    <p className="text-[#0f0f0e] dark:text-white">{(msgError as Error).message}</p>
                    <Button size="sm" variant="secondary" onClick={() => refetchMessages()}>
                      Retry
                    </Button>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="text-center text-[#6b6b66] dark:text-[#8e8e88] text-xs m-auto p-4">
                    <p>
                      {selectedConversation
                        ? "No messages found in this thread."
                        : "Choose a chat on the left or enter a Recipient ID below to send a DM."}
                    </p>
                  </div>
                ) : (
                  messages.map((m: any) => {
                    const fromId = String(m.from?.id || "");
                    const fromName = String(m.from?.username || "").toLowerCase();
                    const isFromMe = myIds.has(fromId) || (myUsername !== "" && fromName === myUsername);
                    const showActions = activeMessageMenu === m.id;
                    const attachments: any[] = m.attachments?.data || [];
                    const shares: any[] = m.shares?.data || [];
                    const storyMentionLink = m.story?.mention?.link;
                    const storyReplyLink = m.story?.reply_to?.link;
                    const stickerUrl = m.sticker?.url || m.sticker?.image_data?.url;
                    const hasRichPayload =
                      attachments.length > 0 ||
                      shares.length > 0 ||
                      Boolean(storyMentionLink) ||
                      Boolean(storyReplyLink) ||
                      Boolean(stickerUrl);

                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${isFromMe ? "items-end" : "items-start"}`}
                      >
                        <div
                          onClick={() => setActiveMessageMenu(showActions ? null : m.id)}
                          className={`text-left max-w-[85%] sm:max-w-[75%] rounded-2xl px-3.5 py-2.5 text-xs transition-colors cursor-pointer space-y-2 ${
                            isFromMe
                              ? "bg-[#fc4c02] text-white rounded-br-sm"
                              : "bg-[#f2f2f0] dark:bg-[#232320] text-[#0f0f0e] dark:text-[#f5f5f3] rounded-bl-sm border border-[#e4e4e0] dark:border-[#2e2e2a]"
                          }`}
                        >
                          {stickerUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={stickerUrl} alt="Sticker" className="w-20 h-20 object-contain" />
                          )}

                          {attachments.map((att: any, idx: number) => {
                            const mime = String(att?.mime_type || "").toLowerCase();
                            const payloadUrl = att?.payload?.url;
                            const imageUrl =
                              att?.image_data?.url ||
                              att?.image_data?.preview_url ||
                              (mime.startsWith("image/") ? att?.file_url || payloadUrl : null);
                            const videoUrl =
                              att?.video_data?.url ||
                              (mime.startsWith("video/") ? att?.file_url || payloadUrl : null);
                            const fileUrl = att?.file_url || payloadUrl;
                            const isAudio =
                              mime.startsWith("audio/") ||
                              /\.(m4a|wav|mp3|ogg|aac)(\?.*)?$/i.test(String(fileUrl || ""));

                            if (imageUrl) {
                              return (
                                <a
                                  key={att.id || idx}
                                  href={imageUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="block overflow-hidden rounded-lg border border-black/15 dark:border-white/10"
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={imageUrl}
                                    alt={att?.name || "DM image"}
                                    className="max-h-56 w-auto max-w-full object-cover"
                                  />
                                </a>
                              );
                            }

                            if (videoUrl) {
                              return (
                                <video
                                  key={att.id || idx}
                                  src={videoUrl}
                                  poster={att?.video_data?.preview_url || undefined}
                                  controls
                                  playsInline
                                  onClick={(e) => e.stopPropagation()}
                                  className="max-h-60 max-w-full rounded-lg bg-black"
                                />
                              );
                            }

                            if (isAudio && fileUrl) {
                              return (
                                <audio
                                  key={att.id || idx}
                                  src={fileUrl}
                                  controls
                                  onClick={(e) => e.stopPropagation()}
                                  className="max-w-[230px] h-8"
                                />
                              );
                            }

                            if (fileUrl) {
                              return (
                                <a
                                  key={att.id || idx}
                                  href={fileUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium underline ${
                                    isFromMe
                                      ? "bg-white/15 border-white/25 text-white"
                                      : "bg-white dark:bg-[#181816] border-[#e4e4e0] dark:border-[#32322e]"
                                  }`}
                                >
                                  <FileText className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate max-w-[180px]">{att?.name || "Open attachment"}</span>
                                </a>
                              );
                            }

                            return (
                              <span key={att.id || idx} className="block text-[11px] opacity-80 italic">
                                {att?.name || "Instagram shared media (preview expired / restricted)"}
                              </span>
                            );
                          })}

                          {(storyMentionLink || storyReplyLink) && (
                            <a
                              href={storyMentionLink || storyReplyLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className={`block px-2.5 py-1.5 rounded-lg border text-[11px] font-medium underline ${
                                isFromMe
                                  ? "bg-white/15 border-white/25 text-white"
                                  : "bg-white dark:bg-[#181816] border-[#e4e4e0] dark:border-[#32322e]"
                              }`}
                            >
                              {storyMentionLink ? "Mentioned you in their story ↗" : "Replied to story ↗"}
                            </a>
                          )}

                          {shares.map((s: any, idx: number) =>
                            s?.link ? (
                              <a
                                key={s.id || idx}
                                href={s.link}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className={`block px-2.5 py-1.5 rounded-lg border text-[11px] font-medium underline ${
                                  isFromMe
                                    ? "bg-white/15 border-white/25 text-white"
                                    : "bg-white dark:bg-[#181816] border-[#e4e4e0] dark:border-[#32322e]"
                                }`}
                              >
                                View shared post / reel ↗
                              </a>
                            ) : null
                          )}

                          {(m.message || !hasRichPayload) && (
                            <p className="whitespace-pre-wrap break-words leading-relaxed">
                              {m.message || "Attachment"}
                            </p>
                          )}
                        </div>

                        {showActions && (
                          <div className="mt-1 flex items-center gap-1 bg-white dark:bg-[#1f1f1c] border border-[#e4e4e0] dark:border-[#2e2e2a] rounded-full px-1.5 py-0.5 shadow-sm">
                            {["❤️", "🔥", "👍"].map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => handleReact(m.id, emoji)}
                                className="w-8 h-8 flex items-center justify-center hover:bg-[#f2f2f0] dark:hover:bg-[#2c2c28] rounded-full text-sm cursor-pointer"
                              >
                                {emoji}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => {
                                setReplyToId(m.id);
                                setActiveMessageMenu(null);
                              }}
                              className="w-8 h-8 flex items-center justify-center text-[#6b6b66] hover:text-[#fc4c02] rounded-full cursor-pointer"
                              title="Reply"
                            >
                              <CornerUpLeft className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        <span className="text-[10px] text-[#8e8e88] mt-1 px-1">
                          {new Date(m.created_time).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Reply To Banner */}
              {replyToId && (
                <div className="bg-[#fafaf9] dark:bg-[#141413] px-3 py-1.5 border-t border-[#e4e4e0] dark:border-[#262623] text-[11px] text-[#6b6b66] dark:text-[#8e8e88] flex items-center justify-between">
                  <span className="flex items-center gap-1.5 truncate">
                    <CornerUpLeft className="w-3 h-3 text-[#fc4c02] shrink-0" />
                    Replying to <span className="font-mono text-[#fc4c02] truncate">{replyToId}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setReplyToId(null)}
                    className="px-2 text-[#6b6b66] hover:text-[#0f0f0e] dark:hover:text-white"
                  >
                    ✕
                  </button>
                </div>
              )}

              {/* 24-hour Meta DM Window Expired Notice */}
              {selectedConversation && dmWindowInfo && !dmWindowInfo.open && (
                <div className="bg-amber-500/10 border-t border-amber-500/25 px-3 py-2 text-[11px] text-amber-700 dark:text-amber-300 flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    <strong>24h reply period closed:</strong> Instagram blocks replies after 24h of inactivity until this person messages or comments again.
                  </span>
                </div>
              )}

              {/* Message Composer */}
              <form
                onSubmit={handleSendDM}
                className="p-3 border-t border-[#e4e4e0] dark:border-[#262623] bg-[#fafaf9] dark:bg-[#141413] space-y-2"
              >
                {!selectedConversation && (
                  <input
                    type="text"
                    value={recipientId}
                    onChange={(e) => setRecipientId(e.target.value)}
                    placeholder="Recipient Instagram ID (or select a chat)"
                    className="w-full bg-white dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-[10px] px-3 py-2 text-xs text-[#0f0f0e] dark:text-white placeholder:text-[#8e8e88] focus:outline-none focus:border-[#fc4c02]"
                  />
                )}

                {queuedAttachments.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {queuedAttachments.map((att, idx) => (
                      <div
                        key={`${att.url}-${idx}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-[11px] text-[#0f0f0e] dark:text-white"
                      >
                        <span className="font-mono uppercase text-[10px] text-[#fc4c02]">
                          {att.type === "file" ? "PDF" : att.type}
                        </span>
                        <span className="truncate max-w-[140px]">
                          {att.name || att.url}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setQueuedAttachments((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-[#6b6b66] hover:text-red-500 cursor-pointer"
                          aria-label="Remove attachment"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {attachmentMode !== "none" && (
                  <div className="space-y-2">
                    {attachmentMode === "audio" && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleToggleRecording}
                          disabled={isUploadingAttachment}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer ${
                            isRecording
                              ? "bg-red-500/20 border-red-500 text-red-400 animate-pulse"
                              : "bg-white dark:bg-[#111110] border-[#e4e4e0] dark:border-[#262623] text-[#0f0f0e] dark:text-white hover:border-[#fc4c02]"
                          }`}
                        >
                          {isRecording ? <Square className="w-3 h-3" /> : <Mic className="w-3.5 h-3.5 text-[#fc4c02]" />}
                          <span>{isRecording ? "Stop Recording" : "Record Voice Note"}</span>
                        </button>

                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium bg-white dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-[#0f0f0e] dark:text-white hover:border-[#fc4c02] cursor-pointer">
                          <Upload className="w-3.5 h-3.5 text-[#fc4c02]" />
                          <span>{isUploadingAttachment ? "Converting to M4A..." : "Upload Audio (.mp3/.m4a/.wav)"}</span>
                          <input
                            type="file"
                            multiple
                            accept=".m4a,.mp3,.wav,.aac,.ogg,.webm,audio/*"
                            className="hidden"
                            onChange={(e) => {
                              if (e.target.files?.length) uploadAttachmentFiles(e.target.files, "audio");
                              e.target.value = "";
                            }}
                          />
                        </label>
                      </div>
                    )}

                    {attachmentMode === "file" && (
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium bg-white dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-[#0f0f0e] dark:text-white hover:border-[#fc4c02] cursor-pointer">
                          <Upload className="w-3.5 h-3.5 text-[#fc4c02]" />
                          <span>{isUploadingAttachment ? "Uploading PDF..." : "Upload PDF(s) (.pdf)"}</span>
                          <input
                            type="file"
                            multiple
                            accept=".pdf,application/pdf"
                            className="hidden"
                            onChange={(e) => {
                              if (e.target.files?.length) uploadAttachmentFiles(e.target.files, "file");
                              e.target.value = "";
                            }}
                          />
                        </label>
                      </div>
                    )}

                    {(attachmentMode === "video" || attachmentMode === "image") && (
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium bg-white dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-[#0f0f0e] dark:text-white hover:border-[#fc4c02] cursor-pointer">
                          <Upload className="w-3.5 h-3.5 text-[#fc4c02]" />
                          <span>
                            {isUploadingAttachment ? "Uploading media..." : "Upload Video(s) or Photo(s)"}
                          </span>
                          <input
                            type="file"
                            multiple
                            accept=".mp4,.mov,.webm,.jpg,.jpeg,.png,.webp,video/*,image/*"
                            className="hidden"
                            onChange={(e) => {
                              if (e.target.files?.length) uploadAttachmentFiles(e.target.files, "video");
                              e.target.value = "";
                            }}
                          />
                        </label>
                        <div className="inline-flex rounded-lg border border-[#e4e4e0] dark:border-[#262623] p-0.5 bg-white dark:bg-[#111110] text-[10px]">
                          {(["video", "image"] as const).map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setAttachmentMode(m)}
                              className={`px-2 py-0.5 rounded capitalize cursor-pointer ${
                                attachmentMode === m
                                  ? "bg-[#fc4c02] text-white font-medium"
                                  : "text-[#6b6b66] dark:text-[#8e8e88]"
                              }`}
                            >
                              {m}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <input
                        type="url"
                        value={attachmentUrl}
                        onChange={(e) => setAttachmentUrl(e.target.value)}
                        placeholder={
                          attachmentMode === "audio"
                            ? "Or paste voice note URL (.m4a, .mp3, .wav)"
                            : attachmentMode === "video"
                              ? "Or paste video URL (.mp4, .mov)"
                              : attachmentMode === "image"
                                ? "Or paste image URL (.jpg, .png)"
                                : "Or paste PDF URL (.pdf)"
                        }
                        className="w-full bg-white dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-[10px] px-3 py-2 text-xs text-[#0f0f0e] dark:text-white placeholder:text-[#8e8e88] focus:outline-none focus:border-[#fc4c02]"
                      />
                      {attachmentUrl.trim().startsWith("https://") && (
                        <button
                          type="button"
                          onClick={() => {
                            const url = attachmentUrl.trim();
                            setQueuedAttachments((prev) =>
                              [...prev, { type: attachmentMode as "audio" | "file" | "video" | "image", url }].slice(0, 6)
                            );
                            setAttachmentUrl("");
                          }}
                          className="text-xs font-medium text-[#fc4c02] hover:underline px-2 shrink-0 cursor-pointer"
                        >
                          + Queue
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setAttachmentMode("none");
                          setAttachmentUrl("");
                        }}
                        className="text-xs text-[#6b6b66] hover:text-[#0f0f0e] dark:hover:text-white px-2"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAttachmentMode(attachmentMode === "audio" ? "none" : "audio")}
                    className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] border transition-colors cursor-pointer ${
                      attachmentMode === "audio"
                        ? "bg-[#fc4c02]/15 border-[#fc4c02] text-[#fc4c02]"
                        : "border-[#e4e4e0] dark:border-[#262623] bg-white dark:bg-[#111110] text-[#6b6b66] dark:text-[#8e8e88]"
                    }`}
                    title="Voice Note (Record or Upload Audio)"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setAttachmentMode(attachmentMode === "file" ? "none" : "file")}
                    className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] border transition-colors cursor-pointer ${
                      attachmentMode === "file"
                        ? "bg-[#fc4c02]/15 border-[#fc4c02] text-[#fc4c02]"
                        : "border-[#e4e4e0] dark:border-[#262623] bg-white dark:bg-[#111110] text-[#6b6b66] dark:text-[#8e8e88]"
                    }`}
                    title="Attach PDF File"
                  >
                    <FileText className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setAttachmentMode(
                        attachmentMode === "video" || attachmentMode === "image" ? "none" : "video"
                      )
                    }
                    className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] border transition-colors cursor-pointer ${
                      attachmentMode === "video" || attachmentMode === "image"
                        ? "bg-[#fc4c02]/15 border-[#fc4c02] text-[#fc4c02]"
                        : "border-[#e4e4e0] dark:border-[#262623] bg-white dark:bg-[#111110] text-[#6b6b66] dark:text-[#8e8e88]"
                    }`}
                    title="Attach Video or Photo"
                  >
                    <Film className="w-4 h-4" />
                  </button>

                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder={
                      selectedConversation
                        ? `Message @${recipientUsername || "user"}...`
                        : "Write a message..."
                    }
                    className="flex-1 min-w-0 h-[44px] bg-white dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-[10px] px-3.5 text-xs text-[#0f0f0e] dark:text-white placeholder:text-[#8e8e88] focus:outline-none focus:border-[#fc4c02]"
                  />

                  <Button
                    type="submit"
                    variant="accent"
                    disabled={isSending}
                    className="min-w-[44px] min-h-[44px] px-3.5 rounded-[10px] shrink-0"
                    aria-label="Send message"
                  >
                    {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </main>
      </div>

      <MobileNav />
    </div>
  );
}
