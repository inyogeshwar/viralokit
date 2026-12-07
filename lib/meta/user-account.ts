import { createClient, createServiceRoleClient } from "@/lib/supabase/server";
import { decryptToken } from "@/lib/security/encryption";
import { config } from "@/lib/config";

export interface UserMetaCredentials {
  instagramUserId: string;
  accessToken: string;
  username: string | null;
  pageId?: string | null;
  pageAccessToken?: string | null;
  threadsUserId?: string | null;
  threadsAccessToken?: string | null;
}

export type UserInstagramCredentials = UserMetaCredentials;

function mapDbAccountToCredentials(account: any): UserMetaCredentials {
  const accessToken = decryptToken(account.access_token_encrypted);
  const caps = (account.capabilities_json as any) || {};

  return {
    instagramUserId: account.instagram_user_id,
    accessToken,
    username: account.username,
    pageId: caps.page_id || null,
    pageAccessToken: caps.page_access_token ? decryptToken(caps.page_access_token) : null,
    threadsUserId: caps.threads_user_id || null,
    threadsAccessToken: caps.threads_access_token ? decryptToken(caps.threads_access_token) : null,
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
        .select("instagram_user_id, access_token_encrypted, username, capabilities_json")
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
    const { data: igMatch } = await supabase
      .from("instagram_accounts")
      .select("instagram_user_id, access_token_encrypted, username, capabilities_json")
      .eq("instagram_user_id", metaEntryId)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (igMatch?.access_token_encrypted) {
      return mapDbAccountToCredentials(igMatch);
    }

    const { data: pageMatch } = await supabase
      .from("instagram_accounts")
      .select("instagram_user_id, access_token_encrypted, username, capabilities_json")
      .eq("capabilities_json->>page_id", metaEntryId)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (pageMatch?.access_token_encrypted) {
      return mapDbAccountToCredentials(pageMatch);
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
