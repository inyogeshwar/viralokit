import { NextResponse } from "next/server";
import { getCredentialsByMcpApiKey } from "@/lib/meta/user-account";
import { POST as handleMcpPost, DELETE as handleMcpDelete } from "@/app/api/mcp/route";

export const dynamic = "force-dynamic";

/**
 * Key-in-path MCP endpoint for clients that cannot send an Authorization header
 * (ChatGPT custom MCP servers, claude.ai custom connectors with "No sign in").
 * The key is the same `vk_mcp_...` token from /api/mcp/key.
 */
async function forward(request: Request, key: string): Promise<Response> {
  const headers = new Headers(request.headers);
  headers.set("authorization", `Bearer ${key}`);
  const body = request.method === "GET" ? undefined : await request.text();
  return handleMcpPost(new Request(request.url, { method: "POST", headers, body }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const credentials = await getCredentialsByMcpApiKey(key);
  if (!credentials) {
    return NextResponse.json({ error: "Invalid ViraloKit MCP key." }, { status: 401 });
  }
  return NextResponse.json({
    name: "viralokit-mcp",
    transport: "streamable-http",
    protocolVersion: "2025-03-26",
    authentication: "key-in-path",
    account: credentials.username || credentials.instagramUserId,
    endpoint: "/api/mcp",
  });
}

export async function POST(request: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  return forward(request, key);
}

export async function DELETE() {
  return handleMcpDelete();
}
