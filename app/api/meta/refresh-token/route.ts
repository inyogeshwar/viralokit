import { NextResponse } from "next/server";
import { refreshLongLivedAccessToken } from "@/lib/meta/token";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getUserInstagramCredentials } from "@/lib/meta/user-account";
import { createClient } from "@/lib/supabase/server";
import { encryptToken } from "@/lib/security/encryption";
import { sanitizeErrorMessage } from "@/lib/security/sanitize";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required.", code: "UNAUTHORIZED" },
      { status: 401 }
    );
  }

  const credentials = await getUserInstagramCredentials(user.id);
  if (!credentials) {
    return NextResponse.json(
      { error: "No connected Instagram account found.", code: "NO_ACCOUNT" },
      { status: 403 }
    );
  }

  try {
    const result = await refreshLongLivedAccessToken(credentials.accessToken);
    const expiresAt = new Date(Date.now() + result.expires_in * 1000).toISOString();
    const encryptedToken = encryptToken(result.access_token);

    const supabase = await createClient();
    const { error: updateError } = await supabase
      .from("instagram_accounts")
      .update({
        access_token_encrypted: encryptedToken,
        token_expires_at: expiresAt,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", user.id)
      .eq("instagram_user_id", credentials.instagramUserId);

    if (updateError) {
      throw new Error("Failed to persist refreshed Instagram token.");
    }

    // Return sanitized status without exposing secret token value directly
    return NextResponse.json({
      success: true,
      data: {
        refreshed: true,
        tokenType: result.token_type,
        expiresInSeconds: result.expires_in,
        expiresInDays: Math.floor(result.expires_in / 86400),
        expiresAt,
        message: "Long-lived Instagram token refreshed and saved successfully. Valid for 60 days.",
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "REFRESH_FAILED",
          message: sanitizeErrorMessage(err, "Failed to refresh token"),
        },
      },
      { status: 400 }
    );
  }
}
