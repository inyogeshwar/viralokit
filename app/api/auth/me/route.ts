import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createClient } from "@/lib/supabase/server";
import { config } from "@/lib/config";
import { getUserInstagramCredentials } from "@/lib/meta/user-account";
import { isSafePublicUrl } from "@/lib/security/sanitize";

export async function GET() {
  const user = await getCurrentUser();
  const credentials = user ? await getUserInstagramCredentials(user.id) : null;

  let bio = "";
  let avatarUrl = user?.avatarUrl || "";
  if (user) {
    try {
      const supabase = await createClient();
      const { data: authData } = await supabase.auth.getUser();
      const meta = authData?.user?.user_metadata || {};
      bio = typeof meta.bio === "string" ? meta.bio : "";
      if (typeof meta.avatar_url === "string" && meta.avatar_url) {
        avatarUrl = meta.avatar_url;
      }
    } catch {}
  }

  return NextResponse.json({
    user: user ? { ...user, bio, avatarUrl } : null,
    systemStatus: {
      authKitConfigured: Boolean(config.supabase.url && config.supabase.anonKey),
      databaseConfigured: Boolean(config.supabase.url && config.supabase.anonKey),
      instagramConfigured: Boolean(credentials),
      cloudinaryConfigured: Boolean(
        config.cloudinary.cloudName && config.cloudinary.apiKey && config.cloudinary.apiSecret
      ),
      apiVersion: config.meta.apiVersion,
    },
  });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const fullName = typeof body.name === "string" ? body.name.trim().slice(0, 80) : undefined;
    const bio = typeof body.bio === "string" ? body.bio.trim().slice(0, 240) : undefined;
    const avatarUrl = typeof body.avatarUrl === "string" ? body.avatarUrl.trim().slice(0, 1000) : undefined;

    if (avatarUrl && !(await isSafePublicUrl(avatarUrl))) {
      return NextResponse.json({ error: "Invalid profile photo URL." }, { status: 400 });
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.updateUser({
      data: {
        ...(fullName !== undefined ? { full_name: fullName } : {}),
        ...(bio !== undefined ? { bio } : {}),
        ...(avatarUrl !== undefined ? { avatar_url: avatarUrl } : {}),
      },
    });

    if (error) {
      return NextResponse.json({ error: error.message || "Failed to update profile." }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: data.user?.user_metadata?.full_name || user.name,
        bio: data.user?.user_metadata?.bio || "",
        avatarUrl: data.user?.user_metadata?.avatar_url || "",
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to update profile." }, { status: 500 });
  }
}
