import { NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createClient } from "@/lib/supabase/server";
import { sanitizeErrorMessage } from "@/lib/security/sanitize";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required", code: "UNAUTHORIZED" }, { status: 401 });
  }

  try {
    const supabase = await createClient();
    const { data: account } = await supabase
      .from("instagram_accounts")
      .select("instagram_user_id, username, capabilities_json")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const caps = (account?.capabilities_json as Record<string, any>) || {};
    return NextResponse.json({
      connected: Boolean(account),
      username: account?.username || null,
      hasMcpKey: Boolean(caps.mcp_api_key_hash),
      keyPrefix: caps.mcp_api_key_prefix || null,
      createdAt: caps.mcp_api_key_created_at || null,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to inspect MCP key status.") },
      { status: 500 }
    );
  }
}

export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required", code: "UNAUTHORIZED" }, { status: 401 });
  }

  try {
    const supabase = await createClient();
    const { data: account } = await supabase
      .from("instagram_accounts")
      .select("id, capabilities_json")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!account) {
      return NextResponse.json(
        { error: "Connect your Instagram account first in Settings before generating an MCP key." },
        { status: 400 }
      );
    }

    const rawKey = `vk_mcp_${randomBytes(24).toString("hex")}`;
    const keyHash = createHash("sha256").update(rawKey).digest("hex");
    const keyPrefix = `${rawKey.slice(0, 14)}...${rawKey.slice(-4)}`;
    const now = new Date().toISOString();

    const caps = {
      ...((account.capabilities_json as Record<string, any>) || {}),
      mcp_api_key_hash: keyHash,
      mcp_api_key_prefix: keyPrefix,
      mcp_api_key_created_at: now,
    };

    const { error } = await supabase
      .from("instagram_accounts")
      .update({ capabilities_json: caps, updated_at: now })
      .eq("id", account.id)
      .eq("user_id", user.id);

    if (error) throw new Error(error.message);

    // Return plaintext key once; only SHA-256 hash is persisted.
    return NextResponse.json({
      success: true,
      apiKey: rawKey,
      keyPrefix,
      createdAt: now,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to generate MCP API key.") },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required", code: "UNAUTHORIZED" }, { status: 401 });
  }

  try {
    const supabase = await createClient();
    const { data: account } = await supabase
      .from("instagram_accounts")
      .select("id, capabilities_json")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!account) {
      return NextResponse.json({ success: true });
    }

    const caps = { ...((account.capabilities_json as Record<string, any>) || {}) };
    delete caps.mcp_api_key_hash;
    delete caps.mcp_api_key_prefix;
    delete caps.mcp_api_key_created_at;

    await supabase
      .from("instagram_accounts")
      .update({ capabilities_json: caps, updated_at: new Date().toISOString() })
      .eq("id", account.id)
      .eq("user_id", user.id);

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to revoke MCP API key.") },
      { status: 500 }
    );
  }
}
