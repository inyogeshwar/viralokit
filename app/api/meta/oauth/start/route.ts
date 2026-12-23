import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { config } from "@/lib/config";
import crypto from "crypto";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required to connect Instagram account.", code: "UNAUTHORIZED" },
      { status: 401 }
    );
  }

  const reqUrl = new URL(request.url);
  const requestedProvider = reqUrl.searchParams.get("provider");
  const useFacebookLogin = requestedProvider === "facebook" || !config.instagram?.appId;
  const appId = useFacebookLogin ? config.meta.appId : config.instagram.appId;

  if (!appId) {
    return NextResponse.json(
      { error: "Meta App ID is not configured.", code: "MISSING_CONFIG" },
      { status: 500 }
    );
  }

  const origin = process.env.NODE_ENV === "production" ? config.app.url : reqUrl.origin;
  const providerTag = useFacebookLogin ? "facebook" : "instagram";
  const nextParam = reqUrl.searchParams.get("next");
  const nextTarget =
    nextParam === "settings" || nextParam === "channels" ? nextParam : "dashboard";
  const rerequest = reqUrl.searchParams.get("rerequest") === "1";

  // Bind the CSRF state to the authenticated user & OAuth provider so a state
  // cannot be replayed across users or providers.
  const nonce = crypto.randomBytes(16).toString("hex");
  const state = `${nonce}:${user.id}:${providerTag}:${nextTarget}`;

  const redirectUri = `${origin}/api/meta/oauth/callback`;
  const authUrl = useFacebookLogin
    ? `https://www.facebook.com/v27.0/dialog/oauth?client_id=${appId}&redirect_uri=${encodeURIComponent(
        redirectUri
      )}&response_type=code&scope=${encodeURIComponent(
        [
          "pages_show_list",
          "pages_read_engagement",
          "pages_manage_posts",
          "publish_video",
          "instagram_basic",
          "instagram_manage_messages",
          "instagram_manage_comments",
          "instagram_content_publish",
          "instagram_manage_insights",
        ].join(",")
      )}${rerequest ? "&auth_type=rerequest" : ""}&state=${state}`
    : `https://www.instagram.com/oauth/authorize?enable_fb_login=0&force_reauth=true&client_id=${appId}&redirect_uri=${encodeURIComponent(
        redirectUri
      )}&response_type=code&scope=${encodeURIComponent(
        [
          "instagram_business_basic",
          "instagram_business_manage_messages",
          "instagram_business_manage_comments",
          "instagram_business_content_publish",
          "instagram_business_manage_insights",
        ].join(",")
      )}&state=${state}`;

  const response = NextResponse.redirect(authUrl);
  
  // Set state in HttpOnly cookie to verify in callback
  response.cookies.set("oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 10, // 10 minutes
    path: "/",
  });

  return response;
}
