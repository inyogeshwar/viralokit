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
    const candidateTokens: string[] = [];
    if (!isIgOnlyToken(credentials.accessToken)) {
      candidateTokens.push(credentials.accessToken);
    }
    if (
      !isIgOnlyToken(credentials.pageAccessToken) &&
      credentials.pageAccessToken &&
      !candidateTokens.includes(credentials.pageAccessToken)
    ) {
      candidateTokens.push(credentials.pageAccessToken);
    }

    if (candidateTokens.length === 0) {
      return NextResponse.json({
        tracks: [],
        requiresFacebookLogin: true,
        message:
          "Meta's official Reels Audio API (/ig_audio) only works when connected via Facebook Login (not Instagram-only login). Connect your Facebook Page in Channels → Facebook tab first.",
      });
    }

    const version = getMetaGraphVersion();
    const targetIgId = credentials.igProfessionalId || credentials.instagramUserId;
    let lastError = "";
    let needsFbUserToken = false;

    for (const token of candidateTokens) {
      const url = new URL(`https://graph.facebook.com/${version}/ig_audio`);
      url.searchParams.set("audio_type", audioType);
      url.searchParams.set("user_id", targetIgId);
      if (query) {
        url.searchParams.set("search_query", query);
      }
      url.searchParams.set("access_token", token);

      const res = await fetch(url.toString());
      const data = await res.json();

      if (res.ok && !data.error) {
        let tracks = (Array.isArray(data.audio) ? data.audio : []).map((t: any) => ({
          audio_id: String(t.audio_id || ""),
          title: String(t.title || "Untitled Audio"),
          display_artist: t.display_artist || (t.ig_username ? `@${t.ig_username}` : "Instagram Audio"),
          duration_in_ms: Number(t.duration_in_ms || 0),
          audio_type: String(t.audio_type || audioType),
          cover_artwork_thumbnail_uri: t.cover_artwork_thumbnail_uri || t.profile_picture_url || null,
          download_url: t.download_url || null,
          on_platform_audio_preview_link: t.on_platform_audio_preview_link || null,
        }));

        let fallbackUsed: string | null = null;

        // If licensed "music" returns 0 tracks for a query, automatically try "original_sound"
        // (Meta often returns trending song edits & remixes under original_sound).
        if (tracks.length === 0 && audioType === "music") {
          try {
            const fallbackUrl = new URL(`https://graph.facebook.com/${version}/ig_audio`);
            fallbackUrl.searchParams.set("audio_type", "original_sound");
            fallbackUrl.searchParams.set("user_id", targetIgId);
            if (query) fallbackUrl.searchParams.set("search_query", query);
            fallbackUrl.searchParams.set("access_token", token);

            const fbRes = await fetch(fallbackUrl.toString());
            const fbData = await fbRes.json();
            if (fbRes.ok && !fbData.error && Array.isArray(fbData.audio) && fbData.audio.length > 0) {
              tracks = fbData.audio.map((t: any) => ({
                audio_id: String(t.audio_id || ""),
                title: String(t.title || "Untitled Audio"),
                display_artist: t.display_artist || (t.ig_username ? `@${t.ig_username}` : "Instagram Audio"),
                duration_in_ms: Number(t.duration_in_ms || 0),
                audio_type: String(t.audio_type || "original_sound"),
                cover_artwork_thumbnail_uri: t.cover_artwork_thumbnail_uri || t.profile_picture_url || null,
                download_url: t.download_url || null,
                on_platform_audio_preview_link: t.on_platform_audio_preview_link || null,
              }));
              fallbackUsed = "original_sound";
            }
          } catch {
            // keep empty result cleanly
          }
        }

        return NextResponse.json({
          tracks,
          fallbackUsed,
          message: fallbackUsed
            ? `Meta returned 0 licensed music tracks${query ? ` for "${query}"` : ""} — showing matching Original Sounds instead.`
            : tracks.length === 0
              ? `No ${audioType === "music" ? "music tracks" : "original sounds"} matched${query ? ` "${query}"` : ""}. Try a shorter keyword.`
              : undefined,
        });
      }

      const code = data?.error?.code;
      const errMsg = String(data?.error?.message || "");
      const lower = errMsg.toLowerCase();
      if (
        code === 10 ||
        code === 200 ||
        lower.includes("authorization") ||
        lower.includes("permission") ||
        lower.includes("user access token") ||
        lower.includes("unsupported")
      ) {
        needsFbUserToken = true;
      }
      lastError = errMsg || lastError;
    }

    return NextResponse.json({
      tracks: [],
      requiresFacebookLogin: needsFbUserToken,
      message: needsFbUserToken
        ? "Meta's /ig_audio Reels Music API requires a verified Facebook Login User Token (not an unreviewed app or Page token). On this testing app, upload your video with audio baked in — it will publish normally as a Reel!"
        : sanitizeErrorMessage(lastError || "Could not load Reels audio from Meta.", "Could not load Reels audio."),
    });
  } catch (err: any) {
    return NextResponse.json(
      { tracks: [], message: sanitizeErrorMessage(err, "Audio search failed.") },
      { status: 500 }
    );
  }
}
