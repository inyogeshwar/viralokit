import { NextResponse } from "next/server";
import { createClient as createServerSupabaseClient } from "@/lib/supabase/server";
import { sanitizeErrorMessage } from "@/lib/security/sanitize";

export const dynamic = "force-dynamic";

function csvEscape(v: unknown): string {
  const s = String(v ?? "");
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function GET(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data, error } = await supabase
      .from("creator_leads")
      .select("id, username, email, phone, source_type, source_keyword, notes, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(500);

    if (error) throw error;

    const { searchParams } = new URL(request.url);
    if (searchParams.get("format") === "csv") {
      const header = ["username", "email", "phone", "source_type", "source_keyword", "notes", "created_at"];
      const rows = (data || []).map((l: Record<string, unknown>) =>
        header.map((k) => csvEscape(l[k])).join(",")
      );
      return new NextResponse([header.join(","), ...rows].join("\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="viralokit-leads.csv"',
        },
      });
    }

    return NextResponse.json({ success: true, leads: data || [] });
  } catch (err: any) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to load leads.") },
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
    const username = String(body.username || "").trim().replace(/^@/, "").slice(0, 64) || null;
    const email = String(body.email || "").trim().slice(0, 120) || null;
    const phone = String(body.phone || "").trim().slice(0, 32) || null;
    const sourceType = ["comment", "story", "dm", "bio", "manual"].includes(body.sourceType)
      ? body.sourceType
      : "manual";
    const sourceKeyword = String(body.sourceKeyword || "").trim().slice(0, 64) || null;
    const notes = String(body.notes || "").trim().slice(0, 500) || null;

    if (!username && !email && !phone) {
      return NextResponse.json({ error: "Provide at least a username, email, or phone." }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("creator_leads")
      .insert({
        user_id: user.id,
        username,
        email,
        phone,
        source_type: sourceType,
        source_keyword: sourceKeyword,
        notes,
      })
      .select("id, username, email, phone, source_type, source_keyword, notes, created_at")
      .single();

    if (error) throw error;
    return NextResponse.json({ success: true, lead: data });
  } catch (err: any) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to save lead.") },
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
    if (!id) return NextResponse.json({ error: "Missing lead id" }, { status: 400 });

    const { error } = await supabase
      .from("creator_leads")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to delete lead.") },
      { status: 500 }
    );
  }
}
