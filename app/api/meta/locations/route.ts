import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getUserInstagramCredentials } from "@/lib/meta/user-account";
import { config, getMetaGraphVersion } from "@/lib/config";
import { sanitizeErrorMessage } from "@/lib/security/sanitize";

export const dynamic = "force-dynamic";

function isIgOnlyToken(token?: string | null): boolean {
  return !token || token.startsWith("IG") || token.startsWith("AQ");
}

function extractFacebookTarget(input: string): { numericId?: string; slug?: string } | null {
  const trimmed = input.trim();
  if (/^\d{5,}$/.test(trimmed)) {
    return { numericId: trimmed };
  }
  try {
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      const u = new URL(trimmed);
      if (u.hostname.includes("facebook.com") || u.hostname.includes("fb.com")) {
        const qId = u.searchParams.get("id");
        if (qId && /^\d{5,}$/.test(qId)) {
          return { numericId: qId };
        }
        const pathParts = u.pathname.split("/").filter(Boolean);
        // e.g. /pages/Mumbai-India/106442862721696 or /places/.../106442862721696
        const lastPart = pathParts[pathParts.length - 1] || "";
        const trailingDigits = lastPart.match(/(\d{6,})$/)?.[1];
        if (trailingDigits) {
          return { numericId: trailingDigits };
        }
        if (pathParts[0] && !["pages", "places", "profile.php", "watch", "share"].includes(pathParts[0])) {
          return { slug: pathParts[0] };
        }
      }
    }
  } catch {}
  return null;
}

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

    const version = getMetaGraphVersion();
    const fbTarget = extractFacebookTarget(query);

    // Candidate Graph API tokens (Facebook User Token, Page Token, App Access Token)
    const candidateTokens: string[] = [];
    if (!isIgOnlyToken(credentials.accessToken)) {
      candidateTokens.push(credentials.accessToken);
    }
    if (!isIgOnlyToken(credentials.pageAccessToken) && credentials.pageAccessToken) {
      if (!candidateTokens.includes(credentials.pageAccessToken)) {
        candidateTokens.push(credentials.pageAccessToken);
      }
    }
    if (config.meta.appId && config.meta.appSecret) {
      candidateTokens.push(`${config.meta.appId}|${config.meta.appSecret}`);
    }

    // Direct Facebook Page URL or numeric Place ID lookup (Make.com method)
    if (fbTarget?.numericId || fbTarget?.slug) {
      const lookupTarget = fbTarget.numericId || fbTarget.slug!;
      for (const tk of candidateTokens) {
        try {
          const res = await fetch(
            `https://graph.facebook.com/${version}/${encodeURIComponent(lookupTarget)}?fields=id,name,location&access_token=${encodeURIComponent(tk)}`
          );
          const data = await res.json();
          if (res.ok && data?.id) {
            return NextResponse.json({
              places: [
                {
                  id: String(data.id),
                  name: String(data.name || `Place ${data.id}`),
                  city: data.location?.city || "",
                  country: data.location?.country || "",
                  hasCoordinates: Boolean(data.location?.latitude && data.location?.longitude),
                },
              ],
            });
          }
        } catch {}
      }

      if (fbTarget.numericId) {
        return NextResponse.json({
          places: [
            {
              id: fbTarget.numericId,
              name: `Facebook Place ID ${fbTarget.numericId}`,
              city: "",
              country: "",
              hasCoordinates: true,
            },
          ],
        });
      }
    }

    if (candidateTokens.length === 0) {
      return NextResponse.json({
        places: [],
        requiresFacebook: true,
        message:
          "Place search needs Facebook Page login or App access. You can still paste any Facebook Place URL or numeric Page ID (same as Make.com).",
      });
    }

    let lastErrorMessage = "";
    let needsAppReview = false;

    for (const tk of candidateTokens) {
      const url = `https://graph.facebook.com/${version}/pages/search?q=${encodeURIComponent(
        query
      )}&fields=id,name,location,category,link&limit=15&access_token=${encodeURIComponent(tk)}`;
      const res = await fetch(url);
      const data = await res.json();

      if (res.ok && !data.error) {
        const rawList: any[] = data.data || [];
        // Meta requires a physical-location Page ID (coordinates/address) for Instagram location_id
        const validPlaces = rawList
          .filter((p) => Boolean(p?.id && (p?.location?.latitude != null || p?.location?.city || p?.location?.country)))
          .map((p) => ({
            id: String(p.id),
            name: String(p.name || "Place"),
            city: p.location?.city || "",
            country: p.location?.country || "",
            hasCoordinates: Boolean(p.location?.latitude && p.location?.longitude),
          }));

        return NextResponse.json({
          places: validPlaces,
          message:
            validPlaces.length === 0
              ? "No physical places with coordinates matched. Try a specific city/landmark or paste its Facebook Place ID."
              : undefined,
        });
      }

      const code = data?.error?.code;
      const errMsg = String(data?.error?.message || "");
      const lowerErr = errMsg.toLowerCase();
      if (
        code === 10 ||
        code === 200 ||
        code === 100 ||
        lowerErr.includes("page public content") ||
        lowerErr.includes("authorization") ||
        lowerErr.includes("permission") ||
        lowerErr.includes("app review")
      ) {
        needsAppReview = true;
      }
      lastErrorMessage = errMsg || lastErrorMessage;
    }

    const facebookSearchUrl = `https://www.facebook.com/search/pages/?q=${encodeURIComponent(query)}`;

    return NextResponse.json({
      places: [],
      requiresAppReview: needsAppReview,
      facebookSearchUrl,
      message: needsAppReview
        ? `Live keyword search ("${query}") needs Meta's "Page Public Content Access" App Review. Workaround (same as Make.com): open Facebook Pages search, copy the Place URL or numeric Page ID, and paste it here.`
        : sanitizeErrorMessage(lastErrorMessage, "Could not search locations."),
    });
  } catch (err: any) {
    return NextResponse.json(
      { places: [], message: sanitizeErrorMessage(err, "Location search failed.") },
      { status: 500 }
    );
  }
}
