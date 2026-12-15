"use client";

import { createClient } from "@/lib/supabase/client";

export interface DirectUploadResult {
  secureUrl: string;
  publicId: string;
  bytes: number;
  format?: string;
}

async function uploadPdfToSupabase(file: File | Blob, fileName: string): Promise<DirectUploadResult> {
  const MAX_PDF_BYTES = 50 * 1024 * 1024;
  if (file.size > MAX_PDF_BYTES) {
    throw new Error(`PDF "${fileName}" exceeds the 50 MB upload limit.`);
  }

  const normalizedName = fileName.toLowerCase().endsWith(".pdf") ? fileName : `${fileName}.pdf`;
  const pdfFile = new File([file], normalizedName, { type: "application/pdf" });

  const signRes = await fetch("/api/storage/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fileName: normalizedName,
      contentType: "application/pdf",
    }),
  });

  const signData = await signRes.json().catch(() => null);
  if (!signRes.ok || !signData?.token || !signData?.path || !signData?.publicUrl) {
    throw new Error(signData?.error || "Could not authorize PDF upload.");
  }

  const supabase = createClient();
  const { error: uploadErr } = await supabase.storage
    .from("creator-assets")
    .uploadToSignedUrl(signData.path, signData.token, pdfFile, {
      contentType: "application/pdf",
      upsert: true,
    });

  if (uploadErr) {
    throw new Error(uploadErr.message || "Failed to upload PDF file.");
  }

  return {
    secureUrl: signData.publicUrl,
    publicId: signData.path,
    bytes: file.size,
    format: "pdf",
  };
}

/**
 * Uploads PDFs directly to public Supabase Storage (always browser-openable, zero Cloudinary limits),
 * and uploads Video/Audio/Images directly to Cloudinary via a short-lived server signature (up to 75 MB).
 */
export async function uploadMediaDirect(file: File | Blob): Promise<DirectUploadResult> {
  const MAX_BYTES = 75 * 1024 * 1024;
  const fileName = file instanceof File ? file.name : "upload";
  if (file.size > MAX_BYTES) {
    throw new Error(`File "${fileName}" exceeds the 75 MB direct upload limit.`);
  }

  const mime = (file.type || "").split(";")[0].trim().toLowerCase();
  const isPdf = mime === "application/pdf" || fileName.toLowerCase().endsWith(".pdf");
  if (isPdf) {
    return uploadPdfToSupabase(file, fileName);
  }

  const isAudio = mime.startsWith("audio/") || /\.(mp3|m4a|wav|ogg|aac|webm)$/i.test(fileName);
  const isVideo =
    !isAudio &&
    (mime.startsWith("video/") || /\.(mp4|mov|m4v|webm)$/i.test(fileName));

  const resourceType: "image" | "video" | "raw" = isVideo || isAudio ? "video" : "image";
  const format = isAudio ? "m4a" : undefined;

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
  form.append("file", file);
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
