import { createClient } from "@/lib/supabase/server";
import { config } from "@/lib/config";
import { sanitizeErrorMessage, sanitizeRedirectPath } from "@/lib/security/sanitize";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const supabase = await createClient();
  const url = new URL(request.url);
  const next = sanitizeRedirectPath(url.searchParams.get("next"), "/dashboard");
  const configuredOrigin = config.app.url ? new URL(config.app.url).origin : url.origin;
  const baseUrl = process.env.NODE_ENV === "production" ? configuredOrigin : url.origin;
  const redirectUri = `${baseUrl}/api/auth/callback?next=${encodeURIComponent(next)}`;

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: redirectUri,
    },
  });

  if (data?.url) {
    return NextResponse.redirect(data.url);
  }

  const raw = error?.message || "oauth_failed";
  const errorMsg = raw.includes("Unsupported provider") || raw.includes("provider is not enabled")
    ? encodeURIComponent("Google OAuth is not enabled in Supabase yet. Please use the Magic Link or Password sign-in.")
    : encodeURIComponent(sanitizeErrorMessage(error, "Authentication failed."));
  return NextResponse.redirect(new URL(`/login?error=${errorMsg}`, url.origin));
}
