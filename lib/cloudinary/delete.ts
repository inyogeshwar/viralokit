import { v2 as cloudinary } from "cloudinary";
import { config } from "@/lib/config";

cloudinary.config({
  cloud_name: config.cloudinary.cloudName,
  api_key: config.cloudinary.apiKey,
  api_secret: config.cloudinary.apiSecret,
  secure: true,
});

export interface UserResourceItem {
  publicId: string;
  secureUrl: string;
  format: string;
  bytes: number;
  width: number;
  height: number;
  createdAt: string;
}

export interface UserStorageStats {
  folder: string;
  prefix: string;
  assetCount: number;
  totalBytes: number;
  totalMB: number;
  resources: UserResourceItem[];
  globalUsage: {
    plan: string;
    creditsUsed: number;
    creditsLimit: number;
    creditsUsedPercent: number;
    storageBytes: number;
    bandwidthBytes: number;
  } | null;
}

/**
 * Deletes a single Cloudinary asset by public_id.
 * If expectedPrefix is passed, enforces that public_id starts with that prefix.
 */
export async function deleteCloudinaryAsset(
  publicId: string,
  expectedPrefix?: string
): Promise<boolean> {
  if (!config.cloudinary.cloudName || !config.cloudinary.apiKey || !config.cloudinary.apiSecret) {
    return false;
  }

  if (expectedPrefix && (!publicId.startsWith(expectedPrefix) || publicId.includes("..") || publicId.includes("\\"))) {
    throw new Error("Access denied: You cannot delete assets outside your assigned directory.");
  }

  try {
    for (const resourceType of ["image", "video"] as const) {
      const result = await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
      if (result.result === "ok") {
        return true;
      }
    }
    return false;
  } catch (err) {
    console.error("Cloudinary delete asset error:", err);
    return false;
  }
}

/**
 * Deletes all assets in a specific user's isolated Cloudinary folder.
 * Uses delete_resources_by_prefix and cleans up the folder.
 */
export async function deleteUserFolderAssets(
  userPrefix: string
): Promise<{ success: boolean; deletedCount: number; deletedIds: string[] }> {
  if (!config.cloudinary.cloudName || !config.cloudinary.apiKey || !config.cloudinary.apiSecret) {
    throw new Error("Cloudinary credentials are not configured.");
  }

  // Safety guard: Must be inside viralokit/users/ (or legacy postgram/users/) and have a subfolder
  const isValidUserFolder =
    (userPrefix.startsWith("viralokit/users/") && userPrefix !== "viralokit/users/") ||
    (userPrefix.startsWith("postgram/users/") && userPrefix !== "postgram/users/");
  if (!isValidUserFolder) {
    throw new Error("Invalid prefix: Mass deletion is strictly restricted to isolated user folders.");
  }

  try {
    let allDeletedIds: string[] = [];

    // Cloudinary batch deletes up to 100-500 resources per resource_type at a time
    for (const resourceType of ["image", "video"] as const) {
      let hasMore = true;
      let iterations = 0;

      while (hasMore && iterations < 10) {
        iterations++;
        const result = await cloudinary.api.delete_resources_by_prefix(userPrefix, {
          keep_original: false,
          resource_type: resourceType,
        });

        const deletedMap = result?.deleted || {};
        const deletedKeys = Object.keys(deletedMap);
        allDeletedIds = [...allDeletedIds, ...deletedKeys];

        if (!result?.partial || deletedKeys.length === 0) {
          hasMore = false;
        }
      }
    }

    // Attempt to delete the now empty directory
    try {
      const folderPath = userPrefix.endsWith("/") ? userPrefix.slice(0, -1) : userPrefix;
      await cloudinary.api.delete_folder(folderPath);
    } catch {
      // Ignored if folder delete has delayed cleanup
    }

    return {
      success: true,
      deletedCount: allDeletedIds.length,
      deletedIds: allDeletedIds,
    };
  } catch (err: any) {
    console.error("Failed to delete user folder assets:", err);
    throw new Error(err?.message || "Failed to delete Cloudinary user assets.");
  }
}

/**
 * Fetches user storage usage and resource listing for their specific folder,
 * plus global account usage (credits, 25 GB free quota).
 */
export async function getUserStorageStats(
  folder: string,
  prefix: string
): Promise<UserStorageStats> {
  if (!config.cloudinary.cloudName || !config.cloudinary.apiKey || !config.cloudinary.apiSecret) {
    return {
      folder,
      prefix,
      assetCount: 0,
      totalBytes: 0,
      totalMB: 0,
      resources: [],
      globalUsage: null,
    };
  }

  try {
    // 1. Fetch user image + video resources strictly within their prefix
    const [imageRes, videoRes] = await Promise.all([
      cloudinary.api.resources({
        type: "upload",
        resource_type: "image",
        prefix: prefix,
        max_results: 100,
      }),
      cloudinary.api.resources({
        type: "upload",
        resource_type: "video",
        prefix: prefix,
        max_results: 100,
      }),
    ]);

    const combined = [...(imageRes.resources || []), ...(videoRes.resources || [])];
    const resources: UserResourceItem[] = combined.map((r: any) => ({
      publicId: r.public_id,
      secureUrl: r.secure_url,
      format: r.format,
      bytes: r.bytes || 0,
      width: r.width || 0,
      height: r.height || 0,
      createdAt: r.created_at,
    }));

    const totalBytes = resources.reduce((acc, curr) => acc + curr.bytes, 0);
    const totalMB = Number((totalBytes / (1024 * 1024)).toFixed(2));

    return {
      folder,
      prefix,
      assetCount: resources.length,
      totalBytes,
      totalMB,
      resources,
      globalUsage: null,
    };
  } catch (err: any) {
    console.error("Error fetching user storage stats:", err);
    throw new Error(err?.message || "Failed to retrieve Cloudinary storage metrics.");
  }
}
