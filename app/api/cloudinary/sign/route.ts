import { NextResponse } from "next/server";
import { v2 as cloudinary } from "cloudinary";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getUserCloudinaryFolder } from "@/lib/cloudinary/user-folder";
import { config } from "@/lib/config";
import { sanitizeErrorMessage } from "@/lib/security/sanitize";

const signSchema = z.object({
  resourceType: z.enum(["image", "video", "raw"]).default("image"),
  format: z.enum(["m4a"]).optional(),
});

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required to upload media.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    if (!config.cloudinary.cloudName || !config.cloudinary.apiKey || !config.cloudinary.apiSecret) {
      return NextResponse.json(
        { error: "Cloudinary credentials are not configured." },
        { status: 500 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const parsed = signSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid upload parameters.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { resourceType, format } = parsed.data;
    const userFolderInfo = await getUserCloudinaryFolder(user);
    const timestamp = Math.floor(Date.now() / 1000);

    const paramsToSign: Record<string, string | number> = {
      folder: userFolderInfo.folder,
      timestamp,
    };
    if (format && resourceType === "video") {
      paramsToSign.format = format;
    }

    const signature = cloudinary.utils.api_sign_request(paramsToSign, config.cloudinary.apiSecret);

    return NextResponse.json({
      cloudName: config.cloudinary.cloudName,
      apiKey: config.cloudinary.apiKey,
      signature,
      timestamp,
      folder: userFolderInfo.folder,
      format: paramsToSign.format || null,
      uploadUrl: `https://api.cloudinary.com/v1_1/${config.cloudinary.cloudName}/${resourceType}/upload`,
    });
  } catch (err: any) {
    console.error("Cloudinary sign error:", err);
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to prepare direct upload.") },
      { status: 500 }
    );
  }
}
