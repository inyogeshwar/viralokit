import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getUserInstagramCredentials } from "@/lib/meta/user-account";
import { getMetaGraphUrl } from "@/lib/config";
import { sanitizeErrorMessage } from "@/lib/security/sanitize";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") || "").trim();
  if (query.length < 2) {
    return NextResponse.json({ places: [] });
  }

  try {
    const credentials = await getUserInstagramCredentials(user.id);
    if (!credentials) {
      return NextResponse.json({ places: [], message: "Connect an account first." }, { status: 400 });
    }

    const token = credentials.pageAccessToken || credentials.accessToken;
    if (!token || token.startsWith("IG") || token.startsWith("AQ")) {
      return NextResponse.json({
        places: [],
        requiresFacebook: true,
        message: "Place search requires Facebook Page login in Settings (or enter a numeric Meta Place ID).",
      });
    }

    const url = `${getMetaGraphUrl("pages/search", token)}?q=${encodeURIComponent(
      query
    )}&fields=id,name,location&limit=8&access_token=${encodeURIComponent(token)}`;
    const res = await fetch(url);
    const data = await res.json();

    if (!res.ok || data.error) {
      return NextResponse.json({
        places: [],
        message: sanitizeErrorMessage(data?.error, "Could not search locations."),
      });
    }

    const places = (data.data || []).map((p: any) => ({
      id: String(p.id),
      name: String(p.name || "Place"),
      city: p.location?.city || "",
      country: p.location?.country || "",
    }));

    return NextResponse.json({ places });
  } catch (err: any) {
    return NextResponse.json(
      { places: [], message: sanitizeErrorMessage(err, "Location search failed.") },
      { status: 500 }
    );
  }
}
