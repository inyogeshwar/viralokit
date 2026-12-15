import { NextResponse } from "next/server";
import { uploadImageBuffer, uploadImageFromUrl } from "@/lib/cloudinary/upload";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getUserCloudinaryFolder } from "@/lib/cloudinary/user-folder";
import { isSafePublicUrl, sanitizeErrorMessage } from "@/lib/security/sanitize";

export async function POST(request: Request) {
  try {
    // 1. Mandatory authentication check
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required to upload media.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    // 2. Resolve user's isolated Cloudinary directory (e.g. viralokit/users/ig_creatorname)
    const userFolderInfo = await getUserCloudinaryFolder(user);

    const contentType = request.headers.get("content-type") || "";

    // 3. JSON payload with URL
    if (contentType.includes("application/json")) {
      const body = await request.json();
      const { url } = body;
      if (!url || typeof url !== "string") {
        return NextResponse.json({ error: "Missing image URL in request body." }, { status: 400 });
      }

      if (!(await isSafePublicUrl(url))) {
        return NextResponse.json(
          { error: "Invalid or restricted image URL. Only public HTTPS image URLs are permitted." },
          { status: 400 }
        );
      }

      const result = await uploadImageFromUrl(url, userFolderInfo.folder);
      return NextResponse.json({
        success: true,
        asset: result,
        folder: userFolderInfo.folder,
      });
    }

    // 4. Multipart form data with file uploads
    const formData = await request.formData();
    const files = formData.getAll("file") as File[];

    if (!files || files.length === 0) {
      return NextResponse.json({ error: "No image files provided for upload." }, { status: 400 });
    }

    const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50MB for video/reels
    const ALLOWED_MIME_TYPES = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/heic",
      "image/jpg",
      "video/mp4",
      "video/quicktime",
      "video/webm",
      "application/pdf",
      "audio/mpeg",
      "audio/mp3",
      "audio/mp4",
      "audio/m4a",
      "audio/x-m4a",
      "audio/wav",
      "audio/x-wav",
      "audio/wave",
      "audio/webm",
      "audio/ogg",
      "audio/aac",
    ];

    const hasValidMediaSignature = (buf: Buffer): boolean => {
      if (buf.length < 12) return false;
      const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
      const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
      const isRiff = buf.subarray(0, 4).toString("ascii") === "RIFF";
      const isWebp = isRiff && buf.subarray(8, 12).toString("ascii") === "WEBP";
      const isWav = isRiff && buf.subarray(8, 12).toString("ascii") === "WAVE";
      const isIsoBmff = buf.subarray(4, 8).toString("ascii") === "ftyp"; // mp4, mov, heic, m4a
      const isId3Mp3 = buf.subarray(0, 3).toString("ascii") === "ID3";
      const isMp3OrAdts = buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
      const isOgg = buf.subarray(0, 4).toString("ascii") === "OggS";
      const isWebm = buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
      const isPdfDoc = buf.subarray(0, 5).toString("ascii") === "%PDF-";
      return isJpeg || isPng || isWebp || isWav || isIsoBmff || isId3Mp3 || isMp3OrAdts || isOgg || isWebm || isPdfDoc;
    };

    const uploadedAssets = [];
    for (const file of files) {
      // Validate file size
      if (file.size > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json(
          { error: `File "${file.name}" exceeds the maximum allowed size of 50MB.` },
          { status: 400 }
        );
      }

      // Require and validate base MIME type (handles codecs suffix like audio/webm;codecs=opus)
      const baseMime = (file.type || "").split(";")[0].trim().toLowerCase();
      if (!baseMime || !ALLOWED_MIME_TYPES.includes(baseMime)) {
        return NextResponse.json(
          { error: `File "${file.name}" has an unsupported or missing format. Supported: JPG, PNG, WEBP, MP4, MOV, WEBM, PDF, M4A, MP3, WAV.` },
          { status: 400 }
        );
      }

      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      if (!hasValidMediaSignature(buffer)) {
        return NextResponse.json(
          { error: `File "${file.name}" failed media signature verification.` },
          { status: 400 }
        );
      }

      const result = await uploadImageBuffer(buffer, userFolderInfo.folder, baseMime);
      uploadedAssets.push(result);
    }

    return NextResponse.json({
      success: true,
      assets: uploadedAssets,
      count: uploadedAssets.length,
      folder: userFolderInfo.folder,
      userIdentifier: userFolderInfo.userIdentifier,
    });
  } catch (err: any) {
    console.error("Cloudinary upload API error:", err);
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to upload media to Cloudinary.") },
      { status: 500 }
    );
  }
}
