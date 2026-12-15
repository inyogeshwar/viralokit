"use client";

export interface DirectUploadResult {
  secureUrl: string;
  publicId: string;
  bytes: number;
  format?: string;
}

/**
 * Uploads any media file (Video up to 50MB+, PDF, Audio, Image) directly from the browser
 * to Cloudinary using a short-lived server signature, bypassing Vercel's 4.5MB serverless limit.
 */
export async function uploadMediaDirect(file: File | Blob): Promise<DirectUploadResult> {
  const MAX_BYTES = 75 * 1024 * 1024;
  const fileName = file instanceof File ? file.name : "upload";
  if (file.size > MAX_BYTES) {
    throw new Error(`File "${fileName}" exceeds the 75 MB direct upload limit.`);
  }

  const mime = (file.type || "").split(";")[0].trim().toLowerCase();
  const isPdf = mime === "application/pdf" || fileName.toLowerCase().endsWith(".pdf");
  const isAudio = mime.startsWith("audio/") || /\.(mp3|m4a|wav|ogg|aac|webm)$/i.test(fileName);
  const isVideo =
    !isAudio &&
    (mime.startsWith("video/") || /\.(mp4|mov|m4v|webm)$/i.test(fileName));

  const resourceType: "image" | "video" | "raw" = isPdf ? "raw" : isVideo || isAudio ? "video" : "image";
  const format = isAudio ? "m4a" : undefined;
  const uploadFile =
    isPdf && !fileName.toLowerCase().endsWith(".pdf")
      ? new File([file], `${fileName}.pdf`, { type: "application/pdf" })
      : file;

  const signRes = await fetch("/api/cloudinary/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ resourceType, format }),
  });

  const signData = await signRes.json().catch(() => null);
  if (!signRes.ok || !signData?.signature || !signData?.uploadUrl) {
    throw new Error(signData?.error || "Could not authorize media upload.");
  }

  const form = new FormData();
  form.append("file", uploadFile);
  form.append("api_key", signData.apiKey);
  form.append("timestamp", String(signData.timestamp));
  form.append("folder", signData.folder);
  if (signData.format) {
    form.append("format", signData.format);
  }
  form.append("signature", signData.signature);

  const uploadRes = await fetch(signData.uploadUrl, {
    method: "POST",
    body: form,
  });

  const uploadJson = await uploadRes.json().catch(() => null);
  if (!uploadRes.ok || !uploadJson?.secure_url) {
    const errMsg = uploadJson?.error?.message || `Upload failed (${uploadRes.status}).`;
    throw new Error(errMsg);
  }

  return {
    secureUrl: uploadJson.secure_url,
    publicId: uploadJson.public_id,
    bytes: Number(uploadJson.bytes) || file.size,
    format: uploadJson.format,
  };
}
