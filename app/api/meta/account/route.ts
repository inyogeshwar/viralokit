import { NextResponse } from "next/server";
import { detectAccountCapabilities } from "@/lib/meta/capabilities";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getUserInstagramCredentials } from "@/lib/meta/user-account";

import { sanitizeErrorMessage } from "@/lib/security/sanitize";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required to view account capabilities.", code: "UNAUTHORIZED" },
      { status: 401 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const fastOnly = searchParams.get("fast") === "1";

    const credentials = await getUserInstagramCredentials(user.id);
    if (!credentials) {
      return NextResponse.json({
        connected: false,
        hasAccount: false,
        reason: "No Instagram account connected.",
      });
    }

    if (fastOnly) {
      return NextResponse.json({
        connected: true,
        hasAccount: true,
        userId: credentials.instagramUserId,
        username: credentials.username,
        threadsConnected: Boolean(credentials.threadsUserId && credentials.threadsAccessToken),
        facebookConnected: Boolean(credentials.pageId && credentials.pageAccessToken),
      });
    }

    const capabilities = await detectAccountCapabilities(credentials.instagramUserId, credentials.accessToken);
    return NextResponse.json(
      {
        ...capabilities,
        // A stored account exists even when the live Meta check fails (expired token, Meta outage).
        hasAccount: true,
        username: capabilities.username || credentials.username || null,
        threadsConnected: Boolean(credentials.threadsUserId && credentials.threadsAccessToken),
        threadsUsername: credentials.threadsUsername || null,
        facebookConnected: Boolean(credentials.pageId && credentials.pageAccessToken),
        facebookPageName: credentials.pageName || null,
        geminiKeyStoredOnServer: Boolean(credentials.geminiApiKey),
      },
      {
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err: any) {
    return NextResponse.json(
      {
        connected: false,
        reason: sanitizeErrorMessage(err, "Failed to detect Instagram capabilities."),
      },
      { status: 500 }
    );
  }
}
