import { NextResponse } from "next/server";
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
      .from("bio_profiles")
      .select("id, slug, display_name, bio, avatar_url, theme, links, views, is_published, updated_at")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) throw error;
    return NextResponse.json({ success: true, profile: data || null });
  } catch (err: any) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to load bio profile.") },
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
    const slug = String(body.slug || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "")
      .slice(0, 40);
    const displayName = String(body.displayName || "").trim().slice(0, 80);
    const bio = String(body.bio || "").trim().slice(0, 300);
    const avatarUrl = body.avatarUrl && isSafeUrl(String(body.avatarUrl)) ? String(body.avatarUrl) : null;
    const theme = ["editorial", "obsidian", "sunset"].includes(body.theme) ? body.theme : "obsidian";
    const isPublished = body.isPublished !== false;

    const rawLinks = Array.isArray(body.links) ? body.links : [];
    const links = rawLinks
      .slice(0, 12)
      .map((l: any) => ({
        title: String(l?.title || "").trim().slice(0, 80),
        url: String(l?.url || "").trim(),
        badge: String(l?.badge || "").trim().slice(0, 24),
      }))
      .filter((l: any) => l.title && isSafeUrl(l.url));

    if (!slug || slug.length < 2 || !displayName) {
      return NextResponse.json(
        { error: "Provide a handle/slug (min 2 chars) and display name." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("bio_profiles")
      .upsert(
        {
          user_id: user.id,
          slug,
          display_name: displayName,
          bio,
          avatar_url: avatarUrl,
          theme,
          links,
          is_published: isPublished,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      )
      .select("id, slug, display_name, bio, avatar_url, theme, links, views, is_published, updated_at")
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json({ error: "That bio handle is already taken." }, { status: 409 });
      }
      throw error;
    }

    return NextResponse.json({ success: true, profile: data });
  } catch (err: any) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to save bio profile.") },
      { status: 500 }
    );
  }
}
