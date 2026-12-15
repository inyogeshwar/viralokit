import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getUserInstagramCredentials } from "@/lib/meta/user-account";
import { getMetaGraphUrl } from "@/lib/config";
import { sanitizeErrorMessage } from "@/lib/security/sanitize";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required", code: "UNAUTHORIZED" },
      { status: 401 }
    );
  }

  try {
    const credentials = await getUserInstagramCredentials(user.id);
    if (!credentials) {
      return NextResponse.json({ stories: [], connected: false });
    }

    const token = credentials.accessToken;
    const isIg = token.startsWith("IG") || token.startsWith("AQ");
    const targetEndpoint = isIg ? "me/stories" : `${credentials.instagramUserId}/stories`;
    const url = `${getMetaGraphUrl(
      targetEndpoint,
      token
    )}?fields=id,media_type,media_url,thumbnail_url,caption,timestamp,permalink&limit=20&access_token=${encodeURIComponent(
      token
    )}`;

    const res = await fetch(url);
    const data = await res.json();

    if (!res.ok || data.error) {
      return NextResponse.json({
        stories: [],
        connected: true,
        message: sanitizeErrorMessage(data?.error, "Could not load active stories."),
      });
    }

    const stories = Array.isArray(data.data) ? data.data : [];
    return NextResponse.json({ stories, connected: true });
  } catch (err: any) {
    return NextResponse.json(
      { stories: [], message: sanitizeErrorMessage(err, "Failed to fetch active stories.") },
      { status: 500 }
    );
  }
}
