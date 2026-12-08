import { NextResponse, NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { config, getMetaGraphUrl, getMetaGraphVersion } from "@/lib/config";
import { createClient } from "@/lib/supabase/server";
import { encryptToken } from "@/lib/security/encryption";
import { isValidMetaId, sanitizeErrorMessage } from "@/lib/security/sanitize";

export async function GET(request: NextRequest) {
  const origin = process.env.NODE_ENV === "production" ? config.app.url : request.nextUrl.origin;

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.redirect(`${origin}/settings?error=Authentication+required`);
  }

  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");
  const errorMessage = searchParams.get("error_message");

  // State is single-use: clear it immediately on any exit path.
  const redirectWithClearedState = (target: string) => {
    const res = NextResponse.redirect(target);
    res.cookies.set("oauth_state", "", { httpOnly: true, path: "/", maxAge: 0 });
    return res;
  };

  if (error) {
    console.error("Meta OAuth Error:", error, errorMessage);
    return redirectWithClearedState(`${origin}/settings?error=${encodeURIComponent(errorMessage || error)}`);
  }

  if (!code) {
    return redirectWithClearedState(`${origin}/settings?error=Missing+authorization+code`);
  }

  const cookieState = request.cookies.get("oauth_state")?.value;
  const [nonce, stateUserId, stateProvider, stateNext] = (state || "").split(":");
  const successDest = stateNext === "settings" ? "/settings" : "/dashboard";
  if (!nonce || stateUserId !== user.id || state !== cookieState) {
    return redirectWithClearedState(`${origin}/connect?error=Invalid+state+parameter`);
  }

  try {
    const instagramAppId = config.instagram?.appId || config.meta.appId;
    const instagramAppSecret = config.instagram?.appSecret || config.meta.appSecret;
    const redirectUri = `${origin}/api/meta/oauth/callback`;
    const preferFacebookLogin = stateProvider === "facebook";

    let longLivedToken = "";
    let expiresIn = 5184000;
    let igAccount: {
      id: string;
      scopedId?: string | null;
      professionalId?: string | null;
      username?: string;
      profile_picture_url?: string | null;
      pageId?: string | null;
      pageName?: string | null;
      pageAccessToken?: string | null;
    } | null = null;

    let igTokenData: any = null;
    let igTokenOk = false;

    // 1. Try Instagram Business Login token exchange unless Facebook Login was explicitly initiated
    if (!preferFacebookLogin && instagramAppId && instagramAppSecret) {
      const igForm = new URLSearchParams({
        client_id: instagramAppId,
        client_secret: instagramAppSecret,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
        code: code,
      });

      const igTokenRes = await fetch("https://api.instagram.com/oauth/access_token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: igForm.toString(),
      });

      igTokenData = await igTokenRes.json();
      igTokenOk = igTokenRes.ok && Boolean(igTokenData?.access_token);
    }

    if (igTokenOk && igTokenData?.access_token) {
      const shortToken = igTokenData.access_token;
      const tokenUserId = String(igTokenData.user_id || "");

      // 2. Exchange for long-lived access token
      const exchangeUrl = `https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=${encodeURIComponent(
        instagramAppSecret
      )}&access_token=${encodeURIComponent(shortToken)}`;
      const exchangeRes = await fetch(exchangeUrl);
      const exchangeData = await exchangeRes.json();

      if (!exchangeRes.ok || !exchangeData?.access_token) {
        console.warn("[OAuth Callback] Instagram long-lived token exchange failed; falling back to short-lived token (1h).");
      }

      longLivedToken = exchangeData?.access_token || shortToken;
      expiresIn = exchangeData?.access_token ? (exchangeData.expires_in || 5184000) : 3600;

      // 3. Fetch profile & verify real Meta ID (never save placeholder strings)
      const meRes = await fetch(
        `https://graph.instagram.com/${getMetaGraphVersion()}/me?fields=id,user_id,username,name,profile_picture_url&access_token=${encodeURIComponent(
          longLivedToken
        )}`
      );
      const meData = await meRes.json();
      if (!meRes.ok || meData?.error) {
        throw new Error(meData?.error?.message || "Failed to verify connected Instagram profile.");
      }

      const professionalId = meData.user_id ? String(meData.user_id) : tokenUserId || null;
      const scopedId = meData.id ? String(meData.id) : null;
      const resolvedId = String(meData.id || meData.user_id || tokenUserId || "");
      if (!isValidMetaId(resolvedId)) {
        throw new Error("Instagram API returned an invalid account ID.");
      }

      igAccount = {
        id: resolvedId,
        scopedId,
        professionalId,
        username: meData.username || undefined,
        profile_picture_url: meData.profile_picture_url || null,
      };
    } else {
      // Facebook Graph API exchange (Facebook Login for Business / Page linking)
      const { appId, appSecret } = config.meta;
      if (!appId || !appSecret) {
        throw new Error(
          igTokenData?.error_message ||
            igTokenData?.error?.message ||
            "Meta App credentials are not configured."
        );
      }

      const tokenUrl = `${getMetaGraphUrl("oauth/access_token")}?client_id=${appId}&redirect_uri=${encodeURIComponent(
        redirectUri
      )}&client_secret=${appSecret}&code=${encodeURIComponent(code)}`;
      const tokenRes = await fetch(tokenUrl, { method: "GET" });
      const tokenData = await tokenRes.json();

      if (!tokenRes.ok || tokenData.error) {
        throw new Error(
          igTokenData?.error_message ||
            igTokenData?.error?.message ||
            tokenData.error?.message ||
            "Failed to exchange authorization code."
        );
      }

      const shortLivedToken = tokenData.access_token;
      const exchangeUrl = `${getMetaGraphUrl("oauth/access_token")}?grant_type=fb_exchange_token&client_id=${appId}&client_secret=${appSecret}&fb_exchange_token=${encodeURIComponent(
        shortLivedToken
      )}`;
      const exchangeRes = await fetch(exchangeUrl, { method: "GET" });
      const exchangeData = await exchangeRes.json();

      if (!exchangeRes.ok || exchangeData.error) {
        throw new Error(exchangeData.error?.message || "Failed to get long-lived token.");
      }

      longLivedToken = exchangeData.access_token;
      expiresIn = exchangeData.expires_in || 5184000;

      const accountsUrl = `${getMetaGraphUrl("me/accounts")}?fields=id,name,access_token,instagram_business_account{id,username,profile_picture_url},connected_instagram_account{id,username,profile_picture_url}&access_token=${encodeURIComponent(
        longLivedToken
      )}`;
      const accountsRes = await fetch(accountsUrl);
      const accountsData = await accountsRes.json();

      if (accountsData.data && Array.isArray(accountsData.data)) {
        for (const page of accountsData.data) {
          const igNode = page.instagram_business_account || page.connected_instagram_account;
          if (igNode?.id) {
            igAccount = {
              id: String(igNode.id),
              professionalId: String(igNode.id),
              username: igNode.username,
              profile_picture_url: igNode.profile_picture_url || null,
              pageId: page.id ? String(page.id) : null,
              pageName: page.name || null,
              pageAccessToken: page.access_token || null,
            };
            break;
          }
        }

        // If user already has an Instagram Login row and Facebook returned a Page without instagram_business_account,
        // attach the Facebook Page credentials to their existing connected IG account.
        if (!igAccount && accountsData.data.length > 0) {
          const firstPage = accountsData.data[0];
          const supabaseCheck = await createClient();
          const { data: currentRow } = await supabaseCheck
            .from("instagram_accounts")
            .select("instagram_user_id, username, profile_picture_url")
            .eq("user_id", user.id)
            .order("updated_at", { ascending: false })
            .limit(1)
            .maybeSingle();

          if (currentRow?.instagram_user_id && firstPage?.id) {
            igAccount = {
              id: String(currentRow.instagram_user_id),
              username: currentRow.username || undefined,
              profile_picture_url: currentRow.profile_picture_url || null,
              pageId: String(firstPage.id),
              pageName: firstPage.name || null,
              pageAccessToken: firstPage.access_token || null,
            };
          }
        }
      }

      if (!igAccount) {
        console.warn(
          "[OAuth Callback] Facebook me/accounts returned no linked IG account:",
          JSON.stringify({
            pagesCount: Array.isArray(accountsData?.data) ? accountsData.data.length : 0,
            error: accountsData?.error?.message || null,
          })
        );
      }
    }

    if (!igAccount || !isValidMetaId(igAccount.id)) {
      return redirectWithClearedState(
        `${origin}/settings?error=${encodeURIComponent(
          "No Facebook Page linked to an Instagram Professional account was returned. In Facebook Login, select your Page and ensure your Instagram is linked to that Page."
        )}`
      );
    }

    // 4. Save to Database (strictly scoped to authenticated user)
    const supabase = await createClient();

    const encryptedToken = encryptToken(longLivedToken);
    const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();
    const capabilitiesJson: Record<string, any> = {};
    if (igAccount.scopedId) capabilitiesJson.ig_scoped_id = igAccount.scopedId;
    if (igAccount.professionalId) capabilitiesJson.ig_professional_id = igAccount.professionalId;
    if (igAccount.pageId) capabilitiesJson.page_id = igAccount.pageId;
    if (igAccount.pageName) capabilitiesJson.page_name = igAccount.pageName;
    if (igAccount.pageAccessToken) {
      capabilitiesJson.page_access_token = encryptToken(igAccount.pageAccessToken);
    }

    const { data: existingAccount } = await supabase
      .from("instagram_accounts")
      .select("id, instagram_user_id, capabilities_json")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const prevCaps = (existingAccount?.capabilities_json as Record<string, any>) || {};
    const sameIgAccount = existingAccount?.instagram_user_id === igAccount.id;
    // Never carry over Page/Threads tokens when switching to a different IG account;
    // only preserve user-owned AI BYOK config across reconnects.
    const mergedCapabilities: Record<string, any> = sameIgAccount
      ? { ...prevCaps, ...capabilitiesJson }
      : {
          ...(prevCaps.gemini_api_key_encrypted ? { gemini_api_key_encrypted: prevCaps.gemini_api_key_encrypted } : {}),
          ...capabilitiesJson,
        };

    const persistError = existingAccount
      ? (
          await supabase
            .from("instagram_accounts")
            .update({
              instagram_user_id: igAccount.id,
              username: igAccount.username || null,
              profile_picture_url: igAccount.profile_picture_url || null,
              access_token_encrypted: encryptedToken,
              token_expires_at: expiresAt,
              ...(Object.keys(mergedCapabilities).length > 0 ? { capabilities_json: mergedCapabilities } : {}),
              updated_at: new Date().toISOString(),
            })
            .eq("id", existingAccount.id)
            .eq("user_id", user.id)
        ).error
      : (
          await supabase.from("instagram_accounts").insert({
            user_id: user.id,
            instagram_user_id: igAccount.id,
            username: igAccount.username || null,
            profile_picture_url: igAccount.profile_picture_url || null,
            access_token_encrypted: encryptedToken,
            token_expires_at: expiresAt,
            ...(Object.keys(mergedCapabilities).length > 0 ? { capabilities_json: mergedCapabilities } : {}),
          })
        ).error;

    if (persistError) {
      if (persistError.code === "23505") {
        return redirectWithClearedState(
          `${origin}/settings?error=${encodeURIComponent(
            "This Instagram account is already connected to another ViraloKit user. Disconnect it from the other account first."
          )}`
        );
      }
      throw new Error(persistError.message);
    }

    // Success: clear cookie and redirect straight into studio or settings
    return redirectWithClearedState(`${origin}${successDest}?success=Account+connected`);
  } catch (err: any) {
    console.error("Meta OAuth Callback Error:", err);
    return redirectWithClearedState(
      `${origin}/settings?error=${encodeURIComponent(sanitizeErrorMessage(err, "Failed to connect account"))}`
    );
  }
}
