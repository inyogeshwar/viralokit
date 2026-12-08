import { createHash } from "node:crypto";
import { createClient, createServiceRoleClient } from "@/lib/supabase/server";
import { decryptToken } from "@/lib/security/encryption";
import { config } from "@/lib/config";

export interface UserMetaCredentials {
  userId?: string;
  instagramUserId: string;
  accessToken: string;
  username: string | null;
  pageId?: string | null;
  pageName?: string | null;
  pageAccessToken?: string | null;
  igScopedId?: string | null;
  igProfessionalId?: string | null;
  threadsUserId?: string | null;
  threadsUsername?: string | null;
  threadsAccessToken?: string | null;
  geminiApiKey?: string | null;
}

export type UserInstagramCredentials = UserMetaCredentials;

function safeDecrypt(encrypted?: string | null): string | null {
  if (!encrypted) return null;
  try {
    return decryptToken(encrypted);
  } catch {
    return null;
  }
}

function mapDbAccountToCredentials(account: any): UserMetaCredentials {
  const accessToken = decryptToken(account.access_token_encrypted);
  const caps = (account.capabilities_json as any) || {};

  return {
    userId: account.user_id || undefined,
    instagramUserId: account.instagram_user_id,
    accessToken,
    username: account.username,
    pageId: caps.page_id || null,
    pageName: caps.page_name || null,
    pageAccessToken: safeDecrypt(caps.page_access_token),
    igScopedId: caps.ig_scoped_id || null,
    igProfessionalId: caps.ig_professional_id || null,
    threadsUserId: caps.threads_user_id || null,
    threadsUsername: caps.threads_username || null,
    threadsAccessToken: safeDecrypt(caps.threads_access_token),
    geminiApiKey: safeDecrypt(caps.gemini_api_key_encrypted),
  };
}

/**
 * Retrieves and decrypts the connected Meta/Instagram/Threads account credentials
 * for a given user. Environment fallback is opt-in for trusted server contexts only;
 * user-facing routes must pass a real userId and never share a global token.
 */
export async function getUserInstagramCredentials(
  userId?: string,
  options?: { allowEnvironmentFallback?: boolean; useServiceRole?: boolean }
): Promise<UserMetaCredentials | null> {
  const allowEnv = options?.allowEnvironmentFallback === true;
  try {
    if (userId) {
      const supabase = options?.useServiceRole ? createServiceRoleClient() : await createClient();
      const { data: account, error } = await supabase
        .from("instagram_accounts")
        .select("user_id, instagram_user_id, access_token_encrypted, username, capabilities_json")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!error && account && account.access_token_encrypted) {
        return mapDbAccountToCredentials(account);
      }
    }

    // Fallback: environment credentials are never shared across users implicitly.
    if (allowEnv && config.meta.defaultUserId && config.meta.defaultAccessToken) {
      return {
        instagramUserId: config.meta.defaultUserId,
        accessToken: config.meta.defaultAccessToken,
        username: config.meta.instagramUsername || "Creator",
        pageId: config.meta.facebookPageId || null,
        pageAccessToken: config.meta.facebookPageAccessToken || config.meta.defaultAccessToken,
        threadsUserId: config.threads.userId || null,
        threadsAccessToken: config.threads.accessToken || null,
      };
    }

    return null;
  } catch (err) {
    console.error("Failed to retrieve user Meta credentials:", err);

    // Fallback even on DB error only for explicitly trusted server contexts.
    if (allowEnv && config.meta.defaultUserId && config.meta.defaultAccessToken) {
      return {
        instagramUserId: config.meta.defaultUserId,
        accessToken: config.meta.defaultAccessToken,
        username: config.meta.instagramUsername || "Creator",
        pageId: config.meta.facebookPageId || null,
        pageAccessToken: config.meta.facebookPageAccessToken || config.meta.defaultAccessToken,
        threadsUserId: config.threads.userId || null,
        threadsAccessToken: config.threads.accessToken || null,
      };
    }

    return null;
  }
}

/**
 * Resolves tenant Meta credentials for an incoming Meta webhook `entry.id`
 * (matches `instagram_user_id` or stored `capabilities_json.page_id`).
 * Falls back to configured environment credentials only if `entry.id` matches them.
 */
export async function getTenantCredentialsByMetaId(metaEntryId: string): Promise<UserMetaCredentials | null> {
  if (!metaEntryId) return null;

  try {
    const supabase = createServiceRoleClient();
    const lookupFields = [
      "instagram_user_id",
      "capabilities_json->>ig_professional_id",
      "capabilities_json->>ig_scoped_id",
      "capabilities_json->>page_id",
    ];

    // Pick the most recently updated matching row across all Meta ID columns
    let bestMatch: any = null;
    for (const column of lookupFields) {
      const { data: match } = await supabase
        .from("instagram_accounts")
        .select("user_id, instagram_user_id, access_token_encrypted, username, capabilities_json, updated_at")
        .eq(column, metaEntryId)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (match?.access_token_encrypted) {
        if (
          !bestMatch ||
          new Date(match.updated_at || 0).getTime() > new Date(bestMatch.updated_at || 0).getTime()
        ) {
          bestMatch = match;
        }
      }
    }

    if (bestMatch) {
      return mapDbAccountToCredentials(bestMatch);
    }

    // Fallback: if env-configured IG ID matches webhook entry, prefer an active DB row for that username
    if (
      (metaEntryId === config.meta.defaultUserId ||
        metaEntryId === config.meta.instagramId ||
        metaEntryId === config.meta.facebookPageId) &&
      process.env.INSTAGRAM_USERNAME
    ) {
      const { data: byUsername } = await supabase
        .from("instagram_accounts")
        .select("user_id, instagram_user_id, access_token_encrypted, username, capabilities_json")
        .eq("username", process.env.INSTAGRAM_USERNAME.replace(/^@/, ""))
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (byUsername?.access_token_encrypted) {
        return mapDbAccountToCredentials(byUsername);
      }
    }
  } catch (err) {
    console.warn("Webhook tenant DB lookup failed:", err);
  }

  // Only allow env fallback when the webhook entry ID actually belongs to configured env account
  const matchesEnv =
    metaEntryId === config.meta.defaultUserId ||
    metaEntryId === config.meta.instagramId ||
    metaEntryId === config.meta.facebookPageId;

  if (matchesEnv) {
    return getUserInstagramCredentials(undefined, { allowEnvironmentFallback: true });
  }

  return null;
}

/**
 * Resolves a single tenant's credentials from a Bearer ViraloKit MCP API key (`vk_mcp_...`).
 * Compares SHA-256 hash stored in `capabilities_json.mcp_api_key_hash` and fails closed.
 */
export async function getCredentialsByMcpApiKey(apiKey?: string | null): Promise<UserMetaCredentials | null> {
  if (!apiKey || typeof apiKey !== "string") return null;
  const trimmed = apiKey.trim();
  if (!trimmed.startsWith("vk_mcp_") || trimmed.length < 24) return null;

  try {
    const keyHash = createHash("sha256").update(trimmed).digest("hex");
    const supabase = createServiceRoleClient();
    const { data: match, error } = await supabase
      .from("instagram_accounts")
      .select("user_id, instagram_user_id, access_token_encrypted, username, capabilities_json")
      .eq("capabilities_json->>mcp_api_key_hash", keyHash)
      .limit(1)
      .maybeSingle();

    if (error || !match?.access_token_encrypted) {
      return null;
    }

    return mapDbAccountToCredentials(match);
  } catch (err) {
    console.warn("MCP API key credential lookup failed:", err);
    return null;
  }
}
