import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Public Tracked Short Link Redirect: GET /r/[code]
 * Atomically increments click counter and redirects to the destination URL.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const cleanCode = String(code || "").trim().replace(/[^a-zA-Z0-9_-]/g, "");
  if (!cleanCode) {
    return NextResponse.json({ error: "Invalid link code" }, { status: 400 });
  }

  try {
    const supabase = createServiceRoleClient();
    const { data: link, error } = await supabase
      .from("short_links")
      .select("id, target_url, clicks")
      .eq("code", cleanCode)
      .maybeSingle();

    if (error || !link || !isSafeHttpUrl(link.target_url)) {
      return NextResponse.json({ error: "Short link not found" }, { status: 404 });
    }

    await supabase
      .from("short_links")
      .update({
        clicks: (link.clicks || 0) + 1,
        last_clicked_at: new Date().toISOString(),
      })
      .eq("id", link.id);

    return NextResponse.redirect(link.target_url, { status: 302 });
  } catch {
    return NextResponse.json({ error: "Redirect failed" }, { status: 500 });
  }
}
