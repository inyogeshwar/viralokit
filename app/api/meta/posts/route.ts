import { NextResponse } from "next/server";
import { fetchRecentMedia } from "@/lib/meta/insights";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getUserInstagramCredentials } from "@/lib/meta/user-account";
import { sanitizeErrorMessage } from "@/lib/security/sanitize";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required", code: "UNAUTHORIZED" },
      { status: 401 }
    );
  }

  const credentials = await getUserInstagramCredentials(user.id);

  if (!credentials || !credentials.instagramUserId || !credentials.accessToken) {
    return NextResponse.json({ posts: [], total: 0, fetchedAt: new Date().toISOString() });
  }

  const { searchParams } = new URL(request.url);
  const limitParam = searchParams.get("limit");
  const parsedLimit = limitParam ? parseInt(limitParam, 10) : 25;
  const limit = Math.min(Math.max(Number.isFinite(parsedLimit) ? parsedLimit : 25, 1), 50);

  try {
    const posts = await fetchRecentMedia(limit, credentials.instagramUserId, credentials.accessToken);

    return NextResponse.json({
      posts,
      total: posts.length,
      fetchedAt: new Date().toISOString(),
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to fetch Instagram posts.") },
      { status: 500 }
    );
  }
}
