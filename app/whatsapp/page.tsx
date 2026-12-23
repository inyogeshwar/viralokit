"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  MessageCircle,
  Send,
  Plus,
  Loader2,
  Key,
  CheckCircle2,
  Search,
  FileCode2,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function WhatsAppCrmPage() {
  const [selectedPhone, setSelectedPhone] = useState("");
  const [search, setSearch] = useState("");

  // Connection form
  const [phoneNumberId, setPhoneNumberId] = useState("");
  const [wabaId, setWabaId] = useState("");
  const [displayPhone, setDisplayPhone] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [connecting, setConnecting] = useState(false);

  // Add contact form
  const [newPhone, setNewPhone] = useState("");
  const [newName, setNewName] = useState("");
  const [addingContact, setAddingContact] = useState(false);

  // Message composer
  const [msgMode, setMsgMode] = useState<"text" | "template">("text");
  const [msgText, setMsgText] = useState("");
  const [templateName, setTemplateName] = useState("hello_world");
  const [templateLang, setTemplateLang] = useState("en_US");
  const [sending, setSending] = useState(false);

  const { data: authData } = useQuery({
    queryKey: ["auth-me"],
    queryFn: async () => (await fetch("/api/auth/me")).json(),
  });

  const { data: accountData } = useQuery({
    queryKey: ["meta-account"],
    queryFn: async () => (await fetch("/api/meta/account")).json(),
  });

  const { data: waData, refetch: refetchWa } = useQuery({
    queryKey: ["whatsapp-crm", selectedPhone],
    queryFn: async () =>
      (await fetch(`/api/whatsapp${selectedPhone ? `?phone=${encodeURIComponent(selectedPhone)}` : ""}`)).json(),
  });

  const contacts = (waData?.contacts || []).filter((c: any) => {
    const q = search.trim().toLowerCase();
    return !q || c.phone.includes(q) || String(c.name || "").toLowerCase().includes(q);
  });
  const activeContact = (waData?.contacts || []).find((c: any) => c.phone === selectedPhone);
  const messages = waData?.messages || [];

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setConnecting(true);
    try {
      const res = await fetch("/api/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "connect",
          phoneNumberId,
          wabaId: wabaId || undefined,
          displayPhone: displayPhone || undefined,
          accessToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to connect WhatsApp.");
        return;
      }
      setAccessToken("");
      toast.success("WhatsApp Cloud API connected!");
      refetchWa();
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    await fetch("/api/whatsapp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "disconnect" }),
    });
    toast.info("WhatsApp account disconnected.");
    refetchWa();
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingContact(true);
    try {
      const res = await fetch("/api/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "add_contact", phone: newPhone, name: newName }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not add contact.");
        return;
      }
      setSelectedPhone(data.phone);
      setNewPhone("");
      setNewName("");
      refetchWa();
      toast.success("Contact added to WhatsApp CRM!");
    } finally {
      setAddingContact(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPhone) {
      toast.error("Select or add a contact first.");
      return;
    }
    setSending(true);
    try {
      const res = await fetch("/api/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          msgMode === "template"
            ? {
                action: "send_template",
                to: selectedPhone,
                contactName: activeContact?.name,
                templateName,
                languageCode: templateLang,
              }
            : {
                action: "send_text",
                to: selectedPhone,
                contactName: activeContact?.name,
                text: msgText,
              }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not send message.");
        return;
      }
      setMsgText("");
      toast.success("WhatsApp message sent!");
      refetchWa();
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#fafaf9] dark:bg-[#111110] text-[#0f0f0e] dark:text-[#f5f5f3] font-sans overflow-x-clip">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        <Header
          user={authData?.user}
          accountUsername={accountData?.username}
          isConnected={accountData?.connected}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-6xl mx-auto w-full space-y-5">
          <div className="border-b border-[#e4e4e0] dark:border-[#262623] pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-[11px] font-mono text-emerald-500 uppercase tracking-wider">
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp Business Cloud API · Graph API v27.0</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-normal tracking-[-0.025em] font-headline">
                WhatsApp CRM Studio
              </h1>
              <p className="text-sm text-[#6b6b66] dark:text-[#8e8e88]">
                Manage contacts, send Cloud API text &amp; template messages — ready for Tech Provider Embedded Signup.
              </p>
            </div>
            <Badge variant={waData?.connected ? "success" : "warning"} className="text-[11px] font-mono self-start sm:self-auto">
              {waData?.connected ? `Connected · ${waData.account?.display_phone || waData.account?.phone_number_id}` : "Not Connected"}
            </Badge>
          </div>

          {/* CONNECTION CARD */}
          <section className="p-5 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Key className="w-4 h-4 text-emerald-500" />
                <span>WhatsApp Cloud API Credentials</span>
              </h2>
              {waData?.connected && (
                <Button type="button" variant="outline" size="sm" onClick={handleDisconnect} className="text-xs text-red-400 border-red-500/20">
                  Disconnect
                </Button>
              )}
            </div>

            {!waData?.connected ? (
              <form onSubmit={handleConnect} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <input
                  type="text"
                  required
                  value={phoneNumberId}
                  onChange={(e) => setPhoneNumberId(e.target.value)}
                  placeholder="Phone Number ID (numeric)"
                  className="sm:col-span-3 px-3 py-2 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-xs font-mono outline-none focus:border-emerald-500"
                />
                <input
                  type="text"
                  value={wabaId}
                  onChange={(e) => setWabaId(e.target.value)}
                  placeholder="WABA ID (optional)"
                  className="sm:col-span-2 px-3 py-2 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-xs font-mono outline-none focus:border-emerald-500"
                />
                <input
                  type="text"
                  value={displayPhone}
                  onChange={(e) => setDisplayPhone(e.target.value)}
                  placeholder="Display # (+91...)"
                  className="sm:col-span-2 px-3 py-2 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-xs outline-none focus:border-emerald-500"
                />
                <input
                  type="password"
                  required
                  value={accessToken}
                  onChange={(e) => setAccessToken(e.target.value)}
                  placeholder="System User / Test Token (encrypted)"
                  className="sm:col-span-3 px-3 py-2 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-xs outline-none focus:border-emerald-500"
                />
                <Button type="submit" disabled={connecting} className="sm:col-span-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs">
                  {connecting ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                  Connect
                </Button>
              </form>
            ) : (
              <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="inline-flex items-center gap-1.5 text-emerald-500 font-medium">
                  <CheckCircle2 className="w-4 h-4" /> Token encrypted &amp; isolated to your account
                </span>
                <span className="font-mono">Phone ID: {waData.account?.phone_number_id}</span>
                {waData.account?.waba_id && <span className="font-mono">WABA: {waData.account.waba_id}</span>}
              </div>
            )}

            <div className="p-2.5 rounded-[10px] bg-emerald-500/5 border border-emerald-500/20 text-[11px] text-[#5c5c57] dark:text-zinc-400 flex flex-wrap items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>
                <strong>Tech Provider Ready:</strong> Requires Advanced Access for{" "}
                <code className="font-mono text-emerald-500">whatsapp_business_messaging</code> &amp;{" "}
                <code className="font-mono text-emerald-500">whatsapp_business_management</code> on your verified Business account.
              </span>
            </div>
          </section>

          {/* 2-COLUMN CRM INBOX */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Contacts Sidebar */}
            <section className="lg:col-span-4 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] p-4 space-y-3 flex flex-col max-h-[540px]">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search contacts..."
                  className="w-full pl-8 pr-3 py-2 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-xs outline-none focus:border-emerald-500"
                />
              </div>

              <form onSubmit={handleAddContact} className="space-y-2 pb-2 border-b border-[#e4e4e0] dark:border-[#262623]">
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    required
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="919876543210"
                    className="px-2.5 py-1.5 rounded-[8px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-[11px] font-mono outline-none focus:border-emerald-500"
                  />
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Name"
                    className="px-2.5 py-1.5 rounded-[8px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-[11px] outline-none focus:border-emerald-500"
                  />
                </div>
                <Button type="submit" size="sm" variant="secondary" disabled={addingContact} className="w-full text-[11px] h-7 gap-1">
                  <Plus className="w-3 h-3" /> Add Contact
                </Button>
              </form>

              <div className="flex-1 overflow-y-auto space-y-1.5">
                {contacts.length === 0 ? (
                  <p className="text-xs text-zinc-500 text-center py-8">No contacts yet. Add one above!</p>
                ) : (
                  contacts.map((c: any) => (
                    <button
                      key={c.phone}
                      type="button"
                      onClick={() => setSelectedPhone(c.phone)}
                      className={`w-full text-left p-2.5 rounded-[10px] border transition-colors cursor-pointer ${
                        selectedPhone === c.phone
                          ? "bg-emerald-500/10 border-emerald-500/40"
                          : "bg-[#fafaf9] dark:bg-[#111110] border-transparent hover:border-[#262623]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold truncate">{c.name}</span>
                        <span className="text-[10px] font-mono text-zinc-500">{c.count}</span>
                      </div>
                      <span className="text-[10px] font-mono text-emerald-500 block">+{c.phone}</span>
                      <span className="text-[11px] text-zinc-500 truncate block mt-0.5">{c.lastBody}</span>
                    </button>
                  ))
                )}
              </div>
            </section>

            {/* Chat & Composer */}
            <section className="lg:col-span-8 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] flex flex-col max-h-[540px] min-h-[420px]">
              <div className="px-4 py-3 border-b border-[#e4e4e0] dark:border-[#262623] flex items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-semibold block">
                    {activeContact ? activeContact.name : "Select a contact"}
                  </span>
                  <span className="text-[11px] font-mono text-zinc-500">
                    {selectedPhone ? `+${selectedPhone}` : "WhatsApp Cloud API Inbox"}
                  </span>
                </div>
                <div className="flex gap-1 p-0.5 rounded-lg bg-[#f2f2f0] dark:bg-[#111110] text-[11px]">
                  <button
                    type="button"
                    onClick={() => setMsgMode("text")}
                    className={`px-2.5 py-1 rounded-md cursor-pointer ${msgMode === "text" ? "bg-emerald-600 text-white font-medium" : "text-zinc-500"}`}
                  >
                    Text
                  </button>
                  <button
                    type="button"
                    onClick={() => setMsgMode("template")}
                    className={`px-2.5 py-1 rounded-md cursor-pointer inline-flex items-center gap-1 ${msgMode === "template" ? "bg-emerald-600 text-white font-medium" : "text-zinc-500"}`}
                  >
                    <FileCode2 className="w-3 h-3" /> Template
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                {messages.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-zinc-500 text-center">
                    {selectedPhone
                      ? "No messages yet. Send a template (like hello_world) or text below!"
                      : "Pick a contact on the left or add a new WhatsApp number to start."}
                  </div>
                ) : (
                  messages.map((m: any) => (
                    <div
                      key={m.id}
                      className={`flex ${m.direction === "outbound" ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[78%] px-3.5 py-2 rounded-2xl text-xs space-y-1 ${
                          m.direction === "outbound"
                            ? "bg-emerald-600 text-white rounded-br-sm"
                            : "bg-[#f2f2f0] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] rounded-bl-sm"
                        }`}
                      >
                        <p className="whitespace-pre-wrap">{m.body}</p>
                        <span className="text-[9px] opacity-75 font-mono block text-right">
                          {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleSend} className="p-3 border-t border-[#e4e4e0] dark:border-[#262623] space-y-2">
                {msgMode === "template" ? (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      required
                      value={templateName}
                      onChange={(e) => setTemplateName(e.target.value)}
                      placeholder="Template name (e.g. hello_world)"
                      className="flex-1 px-3 py-2 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-xs font-mono outline-none focus:border-emerald-500"
                    />
                    <input
                      type="text"
                      value={templateLang}
                      onChange={(e) => setTemplateLang(e.target.value)}
                      placeholder="en_US"
                      className="w-24 px-3 py-2 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-xs font-mono outline-none focus:border-emerald-500"
                    />
                    <Button type="submit" disabled={sending || !selectedPhone} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs gap-1.5">
                      {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                      Send Template
                    </Button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={msgText}
                      onChange={(e) => setMsgText(e.target.value)}
                      placeholder={selectedPhone ? `Message +${selectedPhone}...` : "Select a contact first..."}
                      className="flex-1 px-3.5 py-2.5 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-xs outline-none focus:border-emerald-500"
                    />
                    <Button type="submit" disabled={sending || !selectedPhone} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs px-4 gap-1.5">
                      {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                      Send
                    </Button>
                  </div>
                )}
              </form>
            </section>
          </div>
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
