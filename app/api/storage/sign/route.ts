import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { CREATOR_ASSETS_BUCKET } from "@/lib/storage/supabase-assets";
import { sanitizeErrorMessage } from "@/lib/security/sanitize";

const signAssetSchema = z.object({
  fileName: z.string().min(1).max(160),
  contentType: z.string().min(1).max(120),
});

const ALLOWED_ASSET_MIME = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "audio/mp4",
  "audio/m4a",
  "audio/mpeg",
  "audio/wav",
  "audio/aac",
  "audio/ogg",
  "audio/webm",
]);

function sanitizeAsciiFileName(raw: string, fallbackExt = ".pdf"): string {
  const trimmed = raw.trim();
  const ascii = trimmed.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/_+/g, "_");
  const stripped = ascii.replace(/^[._]+/, "").slice(0, 80);
  if (!stripped) return `document-${Date.now()}${fallbackExt}`;
  return stripped;
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required to upload files.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const parsed = signAssetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid file upload parameters.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const mime = parsed.data.contentType.split(";")[0].trim().toLowerCase();
    if (!ALLOWED_ASSET_MIME.has(mime)) {
      return NextResponse.json(
        { error: `Unsupported file type: ${mime}` },
        { status: 400 }
      );
    }

    const safeUid = user.id.replace(/[^a-zA-Z0-9_-]/g, "") || "creator";
    const fallbackExt = mime === "application/pdf" ? ".pdf" : "";
    let safeName = sanitizeAsciiFileName(parsed.data.fileName, fallbackExt);
    if (mime === "application/pdf" && !safeName.toLowerCase().endsWith(".pdf")) {
      safeName = `${safeName}.pdf`;
    }

    const path = `users/${safeUid}/${Date.now()}-${safeName}`;
    const supabase = createServiceRoleClient();

    const { data, error } = await supabase.storage
      .from(CREATOR_ASSETS_BUCKET)
      .createSignedUploadUrl(path, { upsert: true });

    if (error || !data?.signedUrl || !data?.token) {
      return NextResponse.json(
        { error: error?.message || "Could not create signed upload URL." },
        { status: 500 }
      );
    }

    const { data: pubData } = supabase.storage
      .from(CREATOR_ASSETS_BUCKET)
      .getPublicUrl(path);

    return NextResponse.json({
      signedUrl: data.signedUrl,
      token: data.token,
      path: data.path || path,
      publicUrl: pubData.publicUrl,
      contentType: mime,
    });
  } catch (err: any) {
    console.error("[Storage Sign Error]:", err);
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to authorize file upload.") },
      { status: 500 }
    );
  }
}
