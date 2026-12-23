import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { createClient as createServerSupabaseClient } from "@/lib/supabase/server";
import { sanitizeErrorMessage } from "@/lib/security/sanitize";

export const dynamic = "force-dynamic";

function isSafeUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data, error } = await supabase
      .from("short_links")
      .select("id, code, title, target_url, clicks, last_clicked_at, funnel_id, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    const totalClicks = (data || []).reduce((sum: number, l: { clicks?: number }) => sum + (Number(l.clicks) || 0), 0);
    return NextResponse.json({ success: true, links: data || [], totalClicks });
  } catch (err: any) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to load short links.") },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const title = String(body.title || "").trim().slice(0, 120);
    const targetUrl = String(body.targetUrl || "").trim();
    const customCode = String(body.code || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "")
      .slice(0, 32);

    if (!title || !isSafeUrl(targetUrl)) {
      return NextResponse.json(
        { error: "Provide a title and a valid http(s) destination URL." },
        { status: 400 }
      );
    }

    const code = customCode || randomBytes(4).toString("base64url").replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toLowerCase();

    const { data, error } = await supabase
      .from("short_links")
      .insert({
        user_id: user.id,
        code,
        title,
        target_url: targetUrl,
        funnel_id: body.funnelId || null,
      })
      .select("id, code, title, target_url, clicks, last_clicked_at, created_at")
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json({ error: "That short code is already taken. Try another." }, { status: 409 });
      }
      throw error;
    }

    return NextResponse.json({ success: true, link: data });
  } catch (err: any) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to create short link.") },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing link id" }, { status: 400 });

    const { error } = await supabase
      .from("short_links")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to delete short link.") },
      { status: 500 }
    );
  }
}
