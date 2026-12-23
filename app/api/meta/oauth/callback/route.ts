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

  const cookieState = request.cookies.get("oauth_state")?.value;
  const [nonce, stateUserId, stateProvider, stateNext] = (state || "").split(":");
  const successDest =
    stateNext === "settings"
      ? "/settings"
      : stateNext === "channels"
        ? "/channels?tab=facebook"
        : "/dashboard";
  const errorDestBase = stateNext === "channels" ? "/channels?tab=facebook&" : "/settings?";

  // State is single-use: clear it immediately on any exit path.
  const redirectWithClearedState = (target: string) => {
    const res = NextResponse.redirect(target);
    res.cookies.set("oauth_state", "", { httpOnly: true, path: "/", maxAge: 0 });
    return res;
  };

  if (error) {
    console.error("Meta OAuth Error:", error, errorMessage);
    return redirectWithClearedState(`${origin}${errorDestBase}error=${encodeURIComponent(errorMessage || error)}`);
  }

  if (!code) {
    return redirectWithClearedState(`${origin}${errorDestBase}error=Missing+authorization+code`);
  }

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
      preserveExistingIgAuth?: boolean;
    } | null = null;
    let fbDiagnosticError: string | null = null;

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

      let pages: any[] = Array.isArray(accountsData?.data) ? accountsData.data : [];
      let debugGranularPageIds: string[] = [];

      // Fallback A: Facebook Login for Business ("Opt in to current Pages only")
      // frequently returns empty /me/accounts. Recover the explicitly selected Page IDs
      // directly from /debug_token -> granular_scopes[].target_ids.
      if (pages.length === 0) {
        try {
          const debugRes = await fetch(
            `${getMetaGraphUrl("debug_token")}?input_token=${encodeURIComponent(
              longLivedToken
            )}&access_token=${encodeURIComponent(`${appId}|${appSecret}`)}`
          );
          const debugJson = await debugRes.json();
          const granularScopes: any[] = Array.isArray(debugJson?.data?.granular_scopes)
            ? debugJson.data.granular_scopes
            : [];
          const idSet = new Set<string>();
          for (const gs of granularScopes) {
            if (
              ["pages_show_list", "pages_manage_posts", "pages_read_engagement"].includes(
                String(gs?.scope || "")
              ) &&
              Array.isArray(gs?.target_ids)
            ) {
              for (const tid of gs.target_ids) {
                if (isValidMetaId(String(tid))) idSet.add(String(tid));
              }
            }
          }
          debugGranularPageIds = Array.from(idSet);

          for (const pid of debugGranularPageIds) {
            try {
              const pRes = await fetch(
                `${getMetaGraphUrl(pid)}?fields=id,name,access_token,instagram_business_account{id,username,profile_picture_url},connected_instagram_account{id,username,profile_picture_url}&access_token=${encodeURIComponent(
                  longLivedToken
                )}`
              );
              const pData = await pRes.json();
              if (pRes.ok && pData?.id && !pData?.error) {
                pages.push(pData);
              }
            } catch {
              // continue checking next selected page id
            }
          }
        } catch (debugErr) {
          console.warn("[OAuth Callback] debug_token granular_scopes fallback error:", debugErr);
        }
      }

      // Fallback B: Check Business Manager owned/client pages if still empty
      if (pages.length === 0) {
        try {
          const bizRes = await fetch(
            `${getMetaGraphUrl("me/businesses")}?fields=id,name&access_token=${encodeURIComponent(longLivedToken)}`
          );
          const bizJson = await bizRes.json();
          const businesses: any[] = Array.isArray(bizJson?.data) ? bizJson.data : [];
          for (const biz of businesses.slice(0, 5)) {
            for (const edge of ["owned_pages", "client_pages"]) {
              const bpRes = await fetch(
                `${getMetaGraphUrl(`${biz.id}/${edge}`)}?fields=id,name,access_token,instagram_business_account{id,username,profile_picture_url},connected_instagram_account{id,username,profile_picture_url}&access_token=${encodeURIComponent(
                  longLivedToken
                )}`
              );
              const bpJson = await bpRes.json();
              if (Array.isArray(bpJson?.data) && bpJson.data.length > 0) {
                pages.push(...bpJson.data);
              }
            }
            if (pages.length > 0) break;
          }
        } catch {
          // ignore if business_management scope not granted
        }
      }

      console.info(
        `[OAuth Callback] Facebook pages resolved: count=${pages.length} granularIds=${debugGranularPageIds.length} apiErr=${accountsData?.error?.message || "none"}`
      );

      if (stateNext === "channels") {
        // Channel connect mode: preserve existing Instagram account & token, attach Facebook Page
        const supabaseCheck = await createClient();
        const { data: currentRow } = await supabaseCheck
          .from("instagram_accounts")
          .select("instagram_user_id, username, profile_picture_url")
          .eq("user_id", user.id)
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (pages.length > 0 && currentRow?.instagram_user_id) {
          const matchingPage =
            pages.find((p) => {
              const igNode = p.instagram_business_account || p.connected_instagram_account;
              return igNode?.id && String(igNode.id) === String(currentRow.instagram_user_id);
            }) || pages[0];

          igAccount = {
            id: String(currentRow.instagram_user_id),
            username: currentRow.username || undefined,
            profile_picture_url: currentRow.profile_picture_url || null,
            pageId: matchingPage.id ? String(matchingPage.id) : null,
            pageName: matchingPage.name || null,
            pageAccessToken: matchingPage.access_token || longLivedToken,
            preserveExistingIgAuth: true,
          };
        }
      }

      if (!igAccount && pages.length > 0) {
        for (const page of pages) {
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
        // attach the Facebook Page credentials while keeping their working Instagram token intact.
        if (!igAccount) {
          const firstPage = pages[0];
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
              preserveExistingIgAuth: true,
            };
          }
        }
      }

      if (!igAccount) {
        let declinedPerms: string[] = [];
        try {
          const permRes = await fetch(
            `${getMetaGraphUrl("me/permissions")}?access_token=${encodeURIComponent(longLivedToken)}`
          );
          const permData = await permRes.json();
          if (Array.isArray(permData?.data)) {
            declinedPerms = permData.data
              .filter((p: any) => p?.status === "declined")
              .map((p: any) => String(p.permission));
          }
        } catch {}

        if (pages.length === 0) {
          const apiErrCode = accountsData?.error?.code;
          const apiErrMsg = String(accountsData?.error?.message || "");
          if (apiErrCode === 4 || apiErrCode === 17 || apiErrMsg.toLowerCase().includes("rate limit") || apiErrMsg.toLowerCase().includes("request limit")) {
            fbDiagnosticError =
              "Meta API rate limit reached (#4 Application request limit). Please wait 5-15 minutes and try reconnecting your Facebook Page again.";
          } else if (declinedPerms.length > 0) {
            fbDiagnosticError = `Facebook permissions declined (${declinedPerms.join(", ")}). Reconnect and allow Page permissions.`;
          } else {
            fbDiagnosticError =
              "Facebook returned 0 Pages for this login. In the Facebook prompt, click 'Edit settings' and tick your Facebook Page (or make sure this Facebook profile owns/admins a Page).";
          }
        } else {
          fbDiagnosticError =
            "Facebook returned a Page, but no Instagram Professional account is linked to it yet. Connect Instagram first in Settings, or link this Page to your IG Professional account.";
        }

        console.warn(
          "[OAuth Callback] Facebook me/accounts unresolved:",
          JSON.stringify({
            pagesCount: pages.length,
            declinedPerms,
            error: accountsData?.error?.message || null,
          })
        );
      }
    }

    if (!igAccount || !isValidMetaId(igAccount.id)) {
      return redirectWithClearedState(
        `${origin}${errorDestBase}error=${encodeURIComponent(
          fbDiagnosticError ||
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
              ...(igAccount.preserveExistingIgAuth
                ? {}
                : {
                    instagram_user_id: igAccount.id,
                    username: igAccount.username || null,
                    profile_picture_url: igAccount.profile_picture_url || null,
                    access_token_encrypted: encryptedToken,
                    token_expires_at: expiresAt,
                  }),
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

    // Success: clear cookie and redirect straight into studio, channels, or settings
    const sep = successDest.includes("?") ? "&" : "?";
    return redirectWithClearedState(`${origin}${successDest}${sep}success=Account+connected`);
  } catch (err: any) {
    console.error("Meta OAuth Callback Error:", err);
    return redirectWithClearedState(
      `${origin}${errorDestBase}error=${encodeURIComponent(sanitizeErrorMessage(err, "Failed to connect account"))}`
    );
  }
}
