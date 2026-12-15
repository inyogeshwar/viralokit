import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getUserInstagramCredentials } from "@/lib/meta/user-account";
import { getMetaGraphVersion } from "@/lib/config";
import { sanitizeErrorMessage } from "@/lib/security/sanitize";

export const dynamic = "force-dynamic";

function isIgOnlyToken(token?: string | null): boolean {
  return !token || token.startsWith("IG") || token.startsWith("AQ");
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required", code: "UNAUTHORIZED" },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") || "").trim();
  const rawType = (searchParams.get("audioType") || "music").trim().toLowerCase();
  const audioType = rawType === "original_sound" ? "original_sound" : "music";

  try {
    const credentials = await getUserInstagramCredentials(user.id);
    if (!credentials) {
      return NextResponse.json(
        { tracks: [], message: "Connect an Instagram account first." },
        { status: 400 }
      );
    }

    // Meta's official /ig_audio endpoint is available ONLY via Facebook Login / Unified Login
    const fbUserToken = !isIgOnlyToken(credentials.accessToken)
      ? credentials.accessToken
      : !isIgOnlyToken(credentials.pageAccessToken) && credentials.pageAccessToken
        ? credentials.pageAccessToken
        : null;

    if (!fbUserToken) {
      return NextResponse.json({
        tracks: [],
        requiresFacebookLogin: true,
        message:
          "Meta's official Reels Audio API (/ig_audio) only works when connected via Facebook Login (not Instagram-only login). Connect your Facebook Page in Channels/Settings to search trending Reels songs.",
      });
    }

    const version = getMetaGraphVersion();
    const targetIgId = credentials.igProfessionalId || credentials.instagramUserId;
    const url = new URL(`https://graph.facebook.com/${version}/ig_audio`);
    url.searchParams.set("audio_type", audioType);
    url.searchParams.set("user_id", targetIgId);
    if (query) {
      url.searchParams.set("search_query", query);
    }
    url.searchParams.set("access_token", fbUserToken);

    const res = await fetch(url.toString());
    const data = await res.json();

    if (!res.ok || data.error) {
      return NextResponse.json({
        tracks: [],
        message: sanitizeErrorMessage(
          data?.error?.message || "Could not load Reels audio from Meta.",
          "Could not load Reels audio."
        ),
      });
    }

    const tracks = (Array.isArray(data.audio) ? data.audio : []).map((t: any) => ({
      audio_id: String(t.audio_id || ""),
      title: String(t.title || "Untitled Audio"),
      display_artist: t.display_artist || (t.ig_username ? `@${t.ig_username}` : "Instagram Audio"),
      duration_in_ms: Number(t.duration_in_ms || 0),
      audio_type: String(t.audio_type || audioType),
      cover_artwork_thumbnail_uri: t.cover_artwork_thumbnail_uri || t.profile_picture_url || null,
      download_url: t.download_url || null,
      on_platform_audio_preview_link: t.on_platform_audio_preview_link || null,
    }));

    return NextResponse.json({ tracks });
  } catch (err: any) {
    return NextResponse.json(
      { tracks: [], message: sanitizeErrorMessage(err, "Audio search failed.") },
      { status: 500 }
    );
  }
}
