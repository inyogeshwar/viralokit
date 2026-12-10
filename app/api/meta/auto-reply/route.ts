import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createClient } from "@/lib/supabase/server";
import { sanitizeErrorMessage } from "@/lib/security/sanitize";

export const dynamic = "force-dynamic";

/**
 * AI Auto-Reply opt-in toggle.
 * Default is OFF: the daily cron replies to zero comments until the creator turns it ON here.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required", code: "UNAUTHORIZED" }, { status: 401 });
  }

  try {
    const supabase = await createClient();
    const { data: account } = await supabase
      .from("instagram_accounts")
      .select("capabilities_json")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const caps = (account?.capabilities_json as Record<string, any>) || {};
    return NextResponse.json(
      { connected: Boolean(account), enabled: caps.auto_reply_enabled === true },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to read auto-reply setting.") },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required", code: "UNAUTHORIZED" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const enabled = body?.enabled;
    if (typeof enabled !== "boolean") {
      return NextResponse.json({ error: "enabled must be true or false." }, { status: 400 });
    }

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
        { error: "Connect your Instagram account first in Settings." },
        { status: 400 }
      );
    }

    const caps = {
      ...((account.capabilities_json as Record<string, any>) || {}),
      auto_reply_enabled: enabled,
    };

    const { error } = await supabase
      .from("instagram_accounts")
      .update({ capabilities_json: caps, updated_at: new Date().toISOString() })
      .eq("id", account.id)
      .eq("user_id", user.id);

    if (error) throw new Error(error.message);

    return NextResponse.json({ success: true, enabled });
  } catch (err: any) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to save auto-reply setting.") },
      { status: 500 }
    );
  }
}
