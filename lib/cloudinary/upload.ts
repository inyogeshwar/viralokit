import { v2 as cloudinary } from "cloudinary";
import { config } from "@/lib/config";

// Configure Cloudinary server-side
cloudinary.config({
  cloud_name: config.cloudinary.cloudName,
  api_key: config.cloudinary.apiKey,
  api_secret: config.cloudinary.apiSecret,
  secure: true,
});

export interface CloudinaryUploadResult {
  publicId: string;
  secureUrl: string;
  width: number;
  height: number;
  format: string;
  bytes: number;
}

export async function uploadImageBuffer(
  buffer: Buffer,
  folder = "viralokit/uploads",
  mimeType?: string
): Promise<CloudinaryUploadResult> {
  if (!config.cloudinary.cloudName || !config.cloudinary.apiKey || !config.cloudinary.apiSecret) {
    throw new Error("Cloudinary credentials are not configured in environment variables.");
  }

  const isVideo = Boolean(mimeType?.startsWith("video/"));
  const isAudio = Boolean(mimeType?.startsWith("audio/"));
  const isPdf = mimeType === "application/pdf";

  return new Promise((resolve, reject) => {
    let finished = false;
    const timer = setTimeout(() => {
      if (!finished) {
        finished = true;
        reject(new Error("Cloudinary upload timed out after 30 seconds."));
      }
    }, 30000);

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: isPdf ? "raw" : isVideo || isAudio ? "video" : "auto",
        use_filename: isPdf || undefined,
        unique_filename: isPdf ? true : undefined,
        ...(isAudio
          ? { format: "m4a" }
          : isVideo || isPdf
            ? {}
            : { transformation: [{ quality: "auto:eco" }, { fetch_format: "auto" }] }),
      },
      (error, result) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);

        if (error || !result) {
          reject(new Error(error?.message || "Failed to upload image to Cloudinary"));
        } else {
          resolve({
            publicId: result.public_id,
            secureUrl: result.secure_url,
            width: result.width,
            height: result.height,
            format: result.format,
            bytes: result.bytes,
          });
        }
      }
    );

    uploadStream.end(buffer);
  });
}

export async function uploadImageFromUrl(
  url: string,
  folder = "viralokit/uploads"
): Promise<CloudinaryUploadResult> {
  if (!config.cloudinary.cloudName || !config.cloudinary.apiKey || !config.cloudinary.apiSecret) {
    throw new Error("Cloudinary credentials are not configured.");
  }

  const result = await cloudinary.uploader.upload(url, {
    folder,
    resource_type: "auto",
  });

  return {
    publicId: result.public_id,
    secureUrl: result.secure_url,
    width: result.width,
    height: result.height,
    format: result.format,
    bytes: result.bytes,
  };
}

/**
 * Transcodes any public audio URL (e.g. .mp3, .ogg, .webm) to a Meta-native .m4a (AAC) URL
 */
export async function transcodeAudioUrlToM4a(
  url: string,
  folder = "viralokit/voice-notes"
): Promise<string> {
  if (!config.cloudinary.cloudName || !config.cloudinary.apiKey || !config.cloudinary.apiSecret) {
    throw new Error("Cloudinary credentials are not configured.");
  }

  const result = await cloudinary.uploader.upload(url, {
    folder,
    resource_type: "video",
    format: "m4a",
  });

  return result.secure_url;
}
