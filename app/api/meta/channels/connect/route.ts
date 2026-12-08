import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createClient } from "@/lib/supabase/server";
import { encryptToken } from "@/lib/security/encryption";
import { getMetaGraphUrl } from "@/lib/config";
import { isValidMetaId, sanitizeErrorMessage } from "@/lib/security/sanitize";

const connectSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("connect_threads"),
    threadsAccessToken: z.string().min(10).max(1000),
  }),
  z.object({
    action: z.literal("disconnect_threads"),
  }),
  z.object({
    action: z.literal("connect_facebook"),
    pageAccessToken: z.string().min(10).max(1000),
    pageId: z.string().max(64).optional(),
  }),
  z.object({
    action: z.literal("disconnect_facebook"),
  }),
  z.object({
    action: z.literal("save_gemini_key"),
    apiKey: z.string().max(250).default(""),
  }),
]);

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required.", code: "UNAUTHORIZED" },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const parsed = connectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request parameters.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data: account, error: fetchErr } = await supabase
      .from("instagram_accounts")
      .select("id, instagram_user_id, capabilities_json")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (fetchErr || !account) {
      return NextResponse.json(
        {
          error: "Please connect your Instagram Professional account in Settings first.",
          code: "NO_ACCOUNT",
        },
        { status: 400 }
      );
    }

    const caps: Record<string, any> = { ...((account.capabilities_json as Record<string, any>) || {}) };
    const input = parsed.data;

    if (input.action === "connect_threads") {
      const token = input.threadsAccessToken.trim();
      const meRes = await fetch(
        `https://graph.threads.net/v1.0/me?fields=id,username&access_token=${encodeURIComponent(token)}`
      );
      const meData = await meRes.json();

      if (!meRes.ok || meData?.error || !meData?.id || !isValidMetaId(String(meData.id))) {
        return NextResponse.json(
          {
            error: meData?.error?.message || "Invalid Threads access token. Could not verify Threads profile.",
          },
          { status: 400 }
        );
      }

      caps.threads_user_id = String(meData.id);
      caps.threads_username = meData.username ? String(meData.username) : null;
      caps.threads_access_token = encryptToken(token);

      const { error: updateErr } = await supabase
        .from("instagram_accounts")
        .update({ capabilities_json: caps, updated_at: new Date().toISOString() })
        .eq("id", account.id)
        .eq("user_id", user.id);

      if (updateErr) throw new Error(updateErr.message);

      return NextResponse.json({
        success: true,
        threadsUserId: caps.threads_user_id,
        threadsUsername: caps.threads_username,
      });
    }

    if (input.action === "disconnect_threads") {
      delete caps.threads_user_id;
      delete caps.threads_username;
      delete caps.threads_access_token;

      const { error: updateErr } = await supabase
        .from("instagram_accounts")
        .update({ capabilities_json: caps, updated_at: new Date().toISOString() })
        .eq("id", account.id)
        .eq("user_id", user.id);

      if (updateErr) throw new Error(updateErr.message);
      return NextResponse.json({ success: true });
    }

    if (input.action === "connect_facebook") {
      const rawToken = input.pageAccessToken.trim();
      const rawPageId = input.pageId?.trim();
      if (rawPageId && !isValidMetaId(rawPageId)) {
        return NextResponse.json({ error: "Invalid Facebook Page ID format." }, { status: 400 });
      }

      let resolvedPageId: string | null = null;
      let resolvedPageName: string | null = null;
      let resolvedPageToken: string = rawToken;

      if (rawPageId) {
        const pageRes = await fetch(
          `${getMetaGraphUrl(rawPageId)}?fields=id,name&access_token=${encodeURIComponent(rawToken)}`
        );
        const pageData = await pageRes.json();
        if (!pageRes.ok || pageData?.error || !pageData?.id) {
          return NextResponse.json(
            { error: pageData?.error?.message || "Invalid Facebook Page ID or access token." },
            { status: 400 }
          );
        }
        resolvedPageId = String(pageData.id);
        resolvedPageName = pageData.name || null;
      } else {
        // Try discovering pages if a User token was supplied, else resolve /me for a Page token
        const accountsRes = await fetch(
          `${getMetaGraphUrl("me/accounts")}?fields=id,name,access_token&access_token=${encodeURIComponent(rawToken)}`
        );
        const accountsData = await accountsRes.json();
        if (accountsRes.ok && Array.isArray(accountsData?.data) && accountsData.data.length > 0) {
          const first = accountsData.data[0];
          resolvedPageId = String(first.id);
          resolvedPageName = first.name || null;
          if (first.access_token) resolvedPageToken = String(first.access_token);
        } else {
          const meRes = await fetch(
            `${getMetaGraphUrl("me")}?fields=id,name&access_token=${encodeURIComponent(rawToken)}`
          );
          const meData = await meRes.json();
          if (!meRes.ok || meData?.error || !meData?.id) {
            return NextResponse.json(
              {
                error:
                  meData?.error?.message ||
                  "Could not verify Facebook Page from this token. Provide your Page ID and Page Access Token.",
              },
              { status: 400 }
            );
          }
          resolvedPageId = String(meData.id);
          resolvedPageName = meData.name || null;
        }
      }

      if (!resolvedPageId || !isValidMetaId(resolvedPageId)) {
        return NextResponse.json({ error: "Could not resolve a valid Facebook Page ID." }, { status: 400 });
      }

      caps.page_id = resolvedPageId;
      caps.page_name = resolvedPageName;
      caps.page_access_token = encryptToken(resolvedPageToken);

      const { error: updateErr } = await supabase
        .from("instagram_accounts")
        .update({ capabilities_json: caps, updated_at: new Date().toISOString() })
        .eq("id", account.id)
        .eq("user_id", user.id);

      if (updateErr) throw new Error(updateErr.message);

      return NextResponse.json({
        success: true,
        pageId: resolvedPageId,
        pageName: resolvedPageName,
      });
    }

    if (input.action === "disconnect_facebook") {
      delete caps.page_id;
      delete caps.page_name;
      delete caps.page_access_token;

      const { error: updateErr } = await supabase
        .from("instagram_accounts")
        .update({ capabilities_json: caps, updated_at: new Date().toISOString() })
        .eq("id", account.id)
        .eq("user_id", user.id);

      if (updateErr) throw new Error(updateErr.message);
      return NextResponse.json({ success: true });
    }

    if (input.action === "save_gemini_key") {
      const trimmed = input.apiKey.trim();
      if (trimmed) {
        caps.gemini_api_key_encrypted = encryptToken(trimmed);
      } else {
        delete caps.gemini_api_key_encrypted;
      }

      const { error: updateErr } = await supabase
        .from("instagram_accounts")
        .update({ capabilities_json: caps, updated_at: new Date().toISOString() })
        .eq("id", account.id)
        .eq("user_id", user.id);

      if (updateErr) throw new Error(updateErr.message);

      return NextResponse.json({
        success: true,
        geminiKeyStoredOnServer: Boolean(trimmed),
      });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (err: any) {
    console.error("Channel Connect API Error:", err);
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to update channel connection.") },
      { status: 500 }
    );
  }
}
