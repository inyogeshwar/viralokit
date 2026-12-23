"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Users,
  Download,
  Trash2,
  Plus,
  Loader2,
  Activity,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function LeadsAndLogsPage() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const { data: authData } = useQuery({
    queryKey: ["auth-me"],
    queryFn: async () => (await fetch("/api/auth/me")).json(),
  });

  const { data: accountData } = useQuery({
    queryKey: ["meta-account"],
    queryFn: async () => (await fetch("/api/meta/account")).json(),
  });

  const { data: leadsData, refetch: refetchLeads } = useQuery({
    queryKey: ["creator-leads"],
    queryFn: async () => (await fetch("/api/leads")).json(),
  });

  const { data: logsData, refetch: refetchLogs, isFetching: fetchingLogs } = useQuery({
    queryKey: ["webhook-logs"],
    queryFn: async () => (await fetch("/api/webhooks/logs")).json(),
  });

  const handleAddLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, phone, notes, sourceType: "manual" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not add lead.");
        return;
      }
      setUsername("");
      setEmail("");
      setPhone("");
      setNotes("");
      refetchLeads();
      toast.success("Lead saved to CRM!");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLead = async (id: string) => {
    const res = await fetch(`/api/leads?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      refetchLeads();
      toast.info("Lead removed.");
    }
  };

  const handleClearLogs = async () => {
    const res = await fetch("/api/webhooks/logs", { method: "DELETE" });
    if (res.ok) {
      refetchLogs();
      toast.info("Webhook logs cleared.");
    }
  };

  const leads = leadsData?.leads || [];
  const logs = logsData?.logs || [];

  return (
    <div className="flex min-h-screen bg-[#fafaf9] dark:bg-[#111110] text-[#0f0f0e] dark:text-[#f5f5f3] font-sans overflow-x-clip">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        <Header
          user={authData?.user}
          accountUsername={accountData?.username}
          isConnected={accountData?.connected}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-6xl mx-auto w-full space-y-6">
          <div className="border-b border-[#e4e4e0] dark:border-[#262623] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-[11px] font-mono text-[#fc4c02] uppercase tracking-wider">
                <Users className="w-3.5 h-3.5" />
                <span>Auto-Capture CRM &amp; Debug Console</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-normal tracking-[-0.025em] font-headline">
                Leads CRM &amp; Webhook Logs
              </h1>
              <p className="text-sm text-[#6b6b66] dark:text-[#8e8e88]">
                Emails &amp; phone numbers sent in Instagram DMs are captured here automatically, alongside live webhook delivery logs.
              </p>
            </div>
            <a
              href="/api/leads?format=csv"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#0f0f0e] dark:bg-white text-white dark:text-[#0f0f0e] text-xs font-medium hover:opacity-90 transition-opacity self-start sm:self-auto"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV ({leads.length})</span>
            </a>
          </div>

          {/* LEAD CRM */}
          <section className="p-5 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-4">
            <h2 className="text-base font-medium flex items-center gap-2">
              <Users className="w-4 h-4 text-[#fc4c02]" />
              <span>Captured Leads ({leads.length})</span>
            </h2>

            <form onSubmit={handleAddLead} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                placeholder="@username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="sm:col-span-2 px-3 py-2 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-xs outline-none focus:border-[#fc4c02]"
              />
              <input
                type="email"
                placeholder="email@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="sm:col-span-3 px-3 py-2 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-xs outline-none focus:border-[#fc4c02]"
              />
              <input
                type="text"
                placeholder="Phone / WhatsApp"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="sm:col-span-2 px-3 py-2 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-xs outline-none focus:border-[#fc4c02]"
              />
              <input
                type="text"
                placeholder="Notes (optional)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="sm:col-span-3 px-3 py-2 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-xs outline-none focus:border-[#fc4c02]"
              />
              <Button type="submit" variant="accent" size="sm" disabled={saving} className="sm:col-span-2 gap-1">
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                <span>Add Lead</span>
              </Button>
            </form>

            <div className="overflow-x-auto border border-[#e4e4e0] dark:border-[#262623] rounded-[10px]">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="bg-[#fafaf9] dark:bg-[#111110] text-[#6b6b66] dark:text-[#8e8e88] font-mono text-[11px] uppercase border-b border-[#e4e4e0] dark:border-[#262623]">
                  <tr>
                    <th className="py-2.5 px-3">Username</th>
                    <th className="py-2.5 px-3">Email</th>
                    <th className="py-2.5 px-3">Phone</th>
                    <th className="py-2.5 px-3">Source</th>
                    <th className="py-2.5 px-3">Notes</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4e4e0] dark:divide-[#262623]">
                  {leads.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-[#6b6b66] dark:text-[#8e8e88]">
                        No leads captured yet. Incoming DMs containing an email or phone number will appear here automatically.
                      </td>
                    </tr>
                  ) : (
                    leads.map((lead: any) => (
                      <tr key={lead.id} className="hover:bg-[#f2f2f0]/60 dark:hover:bg-[#1c1c1a]/50">
                        <td className="py-2.5 px-3 font-medium">
                          {lead.username ? `@${lead.username}` : "—"}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[#fc4c02]">{lead.email || "—"}</td>
                        <td className="py-2.5 px-3 font-mono">{lead.phone || "—"}</td>
                        <td className="py-2.5 px-3">
                          <Badge variant="secondary" className="text-[10px] font-mono uppercase">
                            {lead.source_type}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-3 text-[#6b6b66] dark:text-[#8e8e88] max-w-[220px] truncate">
                          {lead.notes || "—"}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteLead(lead.id)}
                            className="text-red-400 hover:text-red-300"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* LIVE WEBHOOK EVENT LOGS */}
          <section className="p-5 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-medium flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#1f9d55] dark:text-[#34d399]" />
                <span>Live Webhook Delivery Logs ({logs.length})</span>
              </h2>
              <div className="flex items-center gap-2">
                <Button type="button" size="sm" variant="secondary" onClick={() => refetchLogs()} className="text-xs gap-1.5 h-8">
                  <RefreshCw className={`w-3.5 h-3.5 ${fetchingLogs ? "animate-spin" : ""}`} />
                  <span>Refresh</span>
                </Button>
                {logs.length > 0 && (
                  <Button type="button" size="sm" variant="outline" onClick={handleClearLogs} className="text-xs text-red-400 border-red-500/20 h-8">
                    Clear
                  </Button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto border border-[#e4e4e0] dark:border-[#262623] rounded-[10px]">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="bg-[#fafaf9] dark:bg-[#111110] text-[#6b6b66] dark:text-[#8e8e88] font-mono text-[11px] uppercase border-b border-[#e4e4e0] dark:border-[#262623]">
                  <tr>
                    <th className="py-2.5 px-3">Event</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">User / Media</th>
                    <th className="py-2.5 px-3">Detail</th>
                    <th className="py-2.5 px-3 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4e4e0] dark:divide-[#262623]">
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[#6b6b66] dark:text-[#8e8e88]">
                        No webhook events recorded yet. Comment or send a Story reply on your Instagram to see live events here!
                      </td>
                    </tr>
                  ) : (
                    logs.map((log: any) => (
                      <tr key={log.id} className="hover:bg-[#f2f2f0]/60 dark:hover:bg-[#1c1c1a]/50">
                        <td className="py-2.5 px-3 font-mono text-[#fc4c02]">{log.event_type}</td>
                        <td className="py-2.5 px-3">
                          <Badge
                            variant={log.status === "failed" ? "destructive" : log.status === "received" ? "success" : "secondary"}
                            className="text-[10px] font-mono uppercase"
                          >
                            {log.status}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-[#6b6b66] dark:text-[#8e8e88]">
                          {log.sender_username ? `@${log.sender_username}` : log.media_id || "—"}
                        </td>
                        <td className="py-2.5 px-3 max-w-[260px] truncate">{log.detail || "—"}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-[11px] text-[#6b6b66] dark:text-[#8e8e88] whitespace-nowrap">
                          {new Date(log.created_at).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
