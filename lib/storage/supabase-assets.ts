import { createServiceRoleClient } from "@/lib/supabase/server";
import { config } from "@/lib/config";

export const CREATOR_ASSETS_BUCKET = "creator-assets";

export function parseSupabaseAssetPath(
  rawUrl: string,
  bucket = CREATOR_ASSETS_BUCKET
): string | null {
  try {
    if (!rawUrl || !config.supabase.url) return null;
    const base = new URL(config.supabase.url);
    const target = new URL(rawUrl);
    if (target.hostname !== base.hostname) return null;
    const prefix = `/storage/v1/object/public/${bucket}/`;
    if (!target.pathname.startsWith(prefix)) return null;
    return decodeURIComponent(target.pathname.slice(prefix.length));
  } catch {
    return null;
  }
}

/**
 * Deletes creator-uploaded assets from the Supabase `creator-assets` bucket
 * when scoped strictly under the owning user's directory (`users/{userId}/`).
 * Non-fatal by design.
 */
export async function deleteSupabaseAssetsByUrls(
  urls: string[],
  expectedUserId?: string
): Promise<number> {
  const uniqueUrls = Array.from(new Set(urls.filter(Boolean)));
  if (uniqueUrls.length === 0) return 0;

  const paths = uniqueUrls
    .map((u) => parseSupabaseAssetPath(u))
    .filter((p): p is string => {
      if (!p) return false;
      if (expectedUserId) {
        const cleanUid = expectedUserId.replace(/[^a-zA-Z0-9_-]/g, "");
        return p.startsWith(`users/${cleanUid}/`);
      }
      return p.startsWith("users/");
    });

  if (paths.length === 0) return 0;

  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase.storage
      .from(CREATOR_ASSETS_BUCKET)
      .remove(paths);
    if (error) {
      console.warn("[Supabase Asset Cleanup] Non-fatal error:", error.message);
      return 0;
    }
    return Array.isArray(data) ? data.length : paths.length;
  } catch (err) {
    console.warn("[Supabase Asset Cleanup] Non-fatal error:", err);
    return 0;
  }
}
