"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Terminal,
  Key,
  Copy,
  Check,
  RefreshCw,
  Trash2,
  Loader2,
  Database,
  Plug,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { INSTAGRAM_DATA_FIELDS } from "@/lib/mcp/windsor-instagram";

export default function AgentConnectPage() {
  const [newlyGeneratedKey, setNewlyGeneratedKey] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [fieldScopeFilter, setFieldScopeFilter] = useState<string>("all");

  const { data: authData } = useQuery({
    queryKey: ["auth-me"],
    queryFn: async () => (await fetch("/api/auth/me")).json(),
  });

  const { data: capabilities } = useQuery({
    queryKey: ["meta-account"],
    queryFn: async () => (await fetch("/api/meta/account")).json(),
  });

  const { data: keyData, refetch: refetchKey } = useQuery({
    queryKey: ["mcp-key-status"],
    queryFn: async () => (await fetch("/api/mcp/key")).json(),
  });

  const { data: serverInfo } = useQuery({
    queryKey: ["mcp-server-info"],
    queryFn: async () => (await fetch("/api/mcp")).json(),
  });

  const mcpEndpoint =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/mcp`
      : "https://viralokit.vercel.app/api/mcp";

  const copyText = (id: string, value: string, label: string) => {
    navigator.clipboard.writeText(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
    toast.success(`${label} copied!`);
  };

  const handleGenerateKey = async () => {
    setIsGenerating(true);
    try {
      const res = await fetch("/api/mcp/key", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.apiKey) {
        setNewlyGeneratedKey(data.apiKey);
        refetchKey();
        toast.success("ViraloKit MCP API key generated! Copy it now — it is shown only once.");
      } else {
        toast.error(data.error || "Could not generate MCP API key.");
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRevokeKey = async () => {
    const res = await fetch("/api/mcp/key", { method: "DELETE" });
    if (res.ok) {
      setNewlyGeneratedKey(null);
      refetchKey();
      toast.info("MCP API key revoked.");
    }
  };

  const displayToken = newlyGeneratedKey || "vk_mcp_YOUR_GENERATED_KEY";
  const hostedConnectorUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/mcp/${displayToken}`
      : `https://viralokit.vercel.app/api/mcp/${displayToken}`;

  const agentConfigJson = JSON.stringify(
    {
      mcpServers: {
        viralokit: {
          type: "http",
          url: mcpEndpoint,
          headers: {
            Authorization: `Bearer ${displayToken}`,
          },
        },
      },
    },
    null,
    2
  );

  const filteredFields =
    fieldScopeFilter === "all"
      ? INSTAGRAM_DATA_FIELDS
      : INSTAGRAM_DATA_FIELDS.filter((f) => f.scope === fieldScopeFilter);

  return (
    <div className="flex min-h-screen bg-[#fafaf9] dark:bg-[#111110] text-[#0f0f0e] dark:text-[#f5f5f3] font-sans overflow-x-clip">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        <Header
          user={authData?.user}
          accountUsername={capabilities?.username}
          isConnected={capabilities?.connected}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-6xl mx-auto w-full space-y-6">
          <div className="border-b border-[#e4e4e0] dark:border-[#262623] pb-5 space-y-1.5">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono text-[#fc4c02] uppercase tracking-wider">
              <Plug className="w-3.5 h-3.5" />
              <span>Model Context Protocol · Streamable HTTP</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-normal tracking-[-0.025em] text-[#0f0f0e] dark:text-[#f5f5f3] font-headline">
              Connect ViraloKit to any AI Agent
            </h1>
            <p className="text-sm text-[#6b6b66] dark:text-[#8e8e88] max-w-2xl">
              Use your personal MCP key to connect Claude Code, Cursor, Antigravity, Codex, Dify, or ChatGPT directly to your own Instagram, Threads, Facebook Page, Auto-DM funnels, and Windsor-style metrics.
            </p>
          </div>

          {/* 1. API KEY CARD */}
          <div className="p-6 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-medium text-[#0f0f0e] dark:text-white flex items-center gap-2">
                  <Key className="w-4 h-4 text-[#fc4c02]" />
                  <span>1. Your Personal ViraloKit MCP Key</span>
                </h2>
                <p className="text-xs text-[#6b6b66] dark:text-[#8e8e88] mt-0.5">
                  Scoped strictly to your account ({capabilities?.username ? `@${capabilities.username}` : "connect Instagram first"}). SHA-256 hashed at rest.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {keyData?.hasMcpKey && (
                  <Badge variant="success" className="font-mono text-[11px]">
                    Active: {keyData.keyPrefix}
                  </Badge>
                )}
                <Button
                  type="button"
                  variant="accent"
                  size="sm"
                  disabled={isGenerating}
                  onClick={handleGenerateKey}
                  className="text-xs gap-1.5"
                >
                  {isGenerating ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  <span>{keyData?.hasMcpKey ? "Rotate Key" : "Generate MCP Key"}</span>
                </Button>
                {keyData?.hasMcpKey && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleRevokeKey}
                    className="text-xs text-red-400 border-red-500/20 hover:bg-red-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            </div>

            {newlyGeneratedKey && (
              <div className="p-3.5 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#1f9d55]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[11px] font-mono text-[#34d399] block">
                    Copy this key now — it won&apos;t be displayed again:
                  </span>
                  <code className="text-xs font-mono text-[#0f0f0e] dark:text-white break-all">{newlyGeneratedKey}</code>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => copyText("key", newlyGeneratedKey, "MCP API Key")}
                  className="text-xs gap-1.5 shrink-0"
                >
                  {copiedId === "key" ? <Check className="w-3.5 h-3.5 text-[#34d399]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>Copy Key</span>
                </Button>
              </div>
            )}
          </div>

          {/* 2. CONFIG SNIPPETS */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium text-[#0f0f0e] dark:text-white flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-[#fc4c02]" />
                  <span>2. MCP Client JSON (Claude Code / Cursor / Antigravity / Codex)</span>
                </h2>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => copyText("json", agentConfigJson, "MCP Config JSON")}
                  className="text-xs h-7 px-2.5 gap-1"
                >
                  {copiedId === "json" ? <Check className="w-3 h-3 text-[#34d399]" /> : <Copy className="w-3 h-3" />}
                  <span>Copy</span>
                </Button>
              </div>
              <pre className="p-4 rounded-[10px] bg-[#0b0b0a] border border-[#262623] text-[12px] font-mono text-[#c9c9c4] overflow-x-auto leading-relaxed">
                {agentConfigJson}
              </pre>
            </div>

            <div className="p-6 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium text-[#0f0f0e] dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#1f9d55] dark:text-[#34d399]" />
                  <span>Endpoint &amp; Supported Capabilities ({serverInfo?.toolsCount || 37} Tools)</span>
                </h2>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => copyText("url", mcpEndpoint, "MCP URL")}
                  className="text-xs h-7 px-2.5 gap-1"
                >
                  {copiedId === "url" ? <Check className="w-3 h-3 text-[#34d399]" /> : <Copy className="w-3 h-3" />}
                  <span>Copy URL</span>
                </Button>
              </div>
              <div className="p-3 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] font-mono text-xs text-[#fc4c02] break-all">
                POST {mcpEndpoint}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-[#52524e] dark:text-[#c9c9c4] pt-1">
                <div className="p-2.5 rounded-[8px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623]">
                  <strong className="text-[#0f0f0e] dark:text-white block">Publish, Audio &amp; Locations</strong>
                  Photos, Carousels, Reels (+ Audio API), Stories, Locations, Threads &amp; FB Pages
                </div>
                <div className="p-2.5 rounded-[8px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623]">
                  <strong className="text-[#0f0f0e] dark:text-white block">Auto-DM &amp; Story Flows</strong>
                  Comment &amp; Story Reply/Mention Funnels, Generic Cards, Multi-PDF/Media, Ice Breakers
                </div>
                <div className="p-2.5 rounded-[8px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623]">
                  <strong className="text-[#0f0f0e] dark:text-white block">Analytics &amp; Schema</strong>
                  Windsor Instagram Fields, Account/Post Insights, Live Stories &amp; Quota Check
                </div>
                <div className="p-2.5 rounded-[8px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623]">
                  <strong className="text-[#0f0f0e] dark:text-white block">Discovery &amp; Comments</strong>
                  Competitor Profiles, Hashtags, Hide/Delete Comments, Reply &amp; Mentions
                </div>
              </div>
              <div className="p-2.5 rounded-[8px] bg-[#fc4c02]/5 border border-[#fc4c02]/25 text-[11px] text-[#52524e] dark:text-[#c9c9c4] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <strong className="text-[#0f0f0e] dark:text-white block">Meta Discovery MCP (Zero-Auth Official Docs)</strong>
                  <span className="font-mono text-[#fc4c02]">https://mcp.meta.com/discovery</span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => copyText("meta-discovery", "https://mcp.meta.com/discovery", "Meta Discovery MCP URL")}
                  className="text-xs h-7 px-2.5 gap-1 shrink-0"
                >
                  {copiedId === "meta-discovery" ? <Check className="w-3 h-3 text-[#34d399]" /> : <Copy className="w-3 h-3" />}
                  <span>Copy</span>
                </Button>
              </div>
            </div>
          </div>

          {/* 3. CHATGPT & CLAUDE HOSTED CONNECTOR */}
          <div className="p-4 sm:p-6 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-medium text-[#0f0f0e] dark:text-white flex items-center gap-2">
                  <Plug className="w-4 h-4 text-[#fc4c02]" />
                  <span>3. ChatGPT &amp; Claude Web Connector</span>
                </h2>
                <p className="text-xs text-[#6b6b66] dark:text-[#8e8e88] mt-0.5">
                  Both apps add a remote MCP server by URL only. This URL carries your key, so pick &quot;No sign in&quot;.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => copyText("hosted", hostedConnectorUrl, "Connector URL")}
                className="text-xs h-7 px-2.5 gap-1 shrink-0"
              >
                {copiedId === "hosted" ? <Check className="w-3 h-3 text-[#34d399]" /> : <Copy className="w-3 h-3" />}
                <span>Copy URL</span>
              </Button>
            </div>

            <div className="p-3 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] font-mono text-[11px] sm:text-xs text-[#fc4c02] break-all">
              {hostedConnectorUrl}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] space-y-1.5">
                <strong className="block text-[#0f0f0e] dark:text-white">ChatGPT</strong>
                <ol className="list-decimal list-inside space-y-1 text-[#6b6b66] dark:text-[#8e8e88]">
                  <li>Open chatgpt.com/plugins and press +.</li>
                  <li>Choose Add custom MCP server.</li>
                  <li>Paste the URL above.</li>
                  <li>Choose no authentication, then Create as a plugin.</li>
                </ol>
              </div>
              <div className="p-3 rounded-[10px] bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] space-y-1.5">
                <strong className="block text-[#0f0f0e] dark:text-white">Claude</strong>
                <ol className="list-decimal list-inside space-y-1 text-[#6b6b66] dark:text-[#8e8e88]">
                  <li>Open Customize → Connectors → Add.</li>
                  <li>Choose Add custom connector.</li>
                  <li>Paste the URL above as a Web connector.</li>
                  <li>Pick &quot;No sign in&quot;, then Add.</li>
                </ol>
              </div>
            </div>

            <div className="p-3 rounded-[10px] border border-amber-500/30 bg-amber-500/5 text-[11px] text-[#6b6b66] dark:text-[#a1a19b] space-y-1.5">
              <p>
                <strong className="text-[#0f0f0e] dark:text-white">Safety:</strong> anyone who has this URL can act as you. Share it with nobody. Revoke the key here to kill the link.
              </p>
              <p>
                <strong className="text-[#0f0f0e] dark:text-white">Captions:</strong> Meta does not allow a caption edit after an Instagram post is live. Use <code className="font-mono">rewrite_instagram_caption</code> and <code className="font-mono">lint_instagram_caption</code> before publishing. Facebook Page post text can be changed with <code className="font-mono">update_facebook_post</code>.
              </p>
            </div>
          </div>

          {/* 4. WINDSOR-STYLE INSTAGRAM DATA FIELDS EXPLORER */}
          <div className="p-6 rounded-[14px] bg-white dark:bg-[#181816] border border-[#e4e4e0] dark:border-[#262623] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-medium text-[#0f0f0e] dark:text-white flex items-center gap-2">
                  <Database className="w-4 h-4 text-[#fc4c02]" />
                  <span>Instagram Data Fields &amp; Metrics Catalog</span>
                </h2>
                <p className="text-xs text-[#6b6b66] dark:text-[#8e8e88] mt-0.5">
                  Normalized Windsor-compatible metrics and dimensions queryable via <code className="font-mono text-[#0f0f0e] dark:text-white">get_instagram_data_fields</code> and insights tools.
                </p>
              </div>
              <div className="flex gap-1 p-1 rounded-full bg-[#fafaf9] dark:bg-[#111110] border border-[#e4e4e0] dark:border-[#262623] text-[11px] max-w-full overflow-x-auto no-scrollbar">
                {[
                  { id: "all", label: "All" },
                  { id: "account_insights", label: "Account Insights" },
                  { id: "media_insights", label: "Media Insights" },
                  { id: "media_info", label: "Media Info" },
                  { id: "public_profile", label: "Public Discovery" },
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setFieldScopeFilter(s.id)}
                    className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
                      fieldScopeFilter === s.id
                        ? "bg-[#0f0f0e] text-[#fafaf9] dark:bg-[#fafaf9] dark:text-[#0f0f0e] font-medium"
                        : "text-[#6b6b66] dark:text-[#8e8e88] hover:text-[#0f0f0e] dark:hover:text-white"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto border border-[#e4e4e0] dark:border-[#262623] rounded-[10px]">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead className="bg-[#fafaf9] dark:bg-[#111110] text-[#6b6b66] dark:text-[#8e8e88] font-mono text-[11px] uppercase border-b border-[#e4e4e0] dark:border-[#262623]">
                  <tr>
                    <th className="py-2.5 px-3.5">Field ID</th>
                    <th className="py-2.5 px-3.5">Name</th>
                    <th className="py-2.5 px-3.5">Type</th>
                    <th className="py-2.5 px-3.5">Scope</th>
                    <th className="py-2.5 px-3.5">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4e4e0] dark:divide-[#262623]">
                  {filteredFields.map((field) => (
                    <tr key={field.id} className="hover:bg-[#f2f2f0]/70 dark:hover:bg-[#1c1c1a]/60">
                      <td className="py-2.5 px-3.5 font-mono text-[#fc4c02] whitespace-nowrap">
                        {field.id}
                      </td>
                      <td className="py-2.5 px-3.5 font-medium text-[#0f0f0e] dark:text-white whitespace-nowrap">
                        {field.name}
                      </td>
                      <td className="py-2.5 px-3.5">
                        <Badge
                          variant={field.type === "METRIC" ? "success" : "secondary"}
                          className="font-mono text-[10px]"
                        >
                          {field.type}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3.5 font-mono text-[11px] text-[#6b6b66] dark:text-[#8e8e88] whitespace-nowrap">
                        {field.scope}
                      </td>
                      <td className="py-2.5 px-3.5 text-[#52524e] dark:text-[#c9c9c4]">{field.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      </div>

      <MobileNav />
    </div>
  );
}
