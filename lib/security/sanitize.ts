/**
 * Production Security & Sanitization Utilities
 * 
 * - Prompt injection defensive filtering for LLM requests
 * - Server-Side Request Forgery (SSRF) URL validation
 * - Sanitized API error response helper
 */

/**
 * Sanitize user input before interpolating into LLM prompts.
 * Strips known injection markers, control characters, and enforces strict length caps.
 */
export function sanitizePromptInput(input: unknown, maxLength = 1000): string {
  if (typeof input !== "string") {
    return "";
  }

  // 1. Enforce length cap
  let sanitized = input.slice(0, maxLength);

  // 2. Remove null bytes and non-printable control characters (except newline, tab, carriage return)
  sanitized = sanitized.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "");

  // 3. Neutralize common prompt injection delimiter overrides
  const injectionPatterns = [
    /\[INST\]/gi,
    /\[\/INST\]/gi,
    /<<SYS>>/gi,
    /<\/SYS>>/gi,
    /<\|im_start\|>/gi,
    /<\|im_end\|>/gi,
    /system\s*:\s*/gi,
    /human\s*:\s*/gi,
    /assistant\s*:\s*/gi,
    /ignore\s+(all\s+)?(previous|prior)\s+instructions/gi,
    /disregard\s+(all\s+)?(previous|prior)\s+instructions/gi,
  ];

  for (const pattern of injectionPatterns) {
    sanitized = sanitized.replace(pattern, "[filtered]");
  }

  return sanitized.trim();
}

import { isIPv4, isIPv6 } from "node:net";

/**
 * Normalizes an IPv6 literal/mapped address so IPv4-mapped IPv6 forms
 * (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1) are checked against IPv4 rules too.
 */
function extractMappedIpv4(ip: string): string | null {
  const dottedMatch = ip.match(/^(?:0{0,4}:){5}ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i)
    || ip.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i);
  if (dottedMatch && isIPv4(dottedMatch[1])) {
    return dottedMatch[1];
  }

  const hexMatch = ip.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
  if (hexMatch) {
    const hi = parseInt(hexMatch[1], 16);
    const lo = parseInt(hexMatch[2], 16);
    return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
  }

  return null;
}

/**
 * Returns true for private, loopback, link-local, metadata or unspecified addresses.
 * Shared by literal IPs and DNS results so hostnames resolving internally are rejected.
 */
function isForbiddenAddress(address: string): boolean {
  const ip = address.toLowerCase().replace(/^\[|\]$/g, "").split("%")[0];

  const mappedV4 = extractMappedIpv4(ip);
  const ipv4Candidate = mappedV4 || (isIPv4(ip) ? ip : null);
  if (ipv4Candidate) {
    const [o1, o2] = ipv4Candidate.split(".").map(Number);
    return (
      o1 === 0 ||
      o1 === 127 ||
      o1 === 10 ||
      (o1 === 100 && o2 >= 64 && o2 <= 127) ||
      (o1 === 172 && o2 >= 16 && o2 <= 31) ||
      (o1 === 192 && o2 === 168) ||
      (o1 === 169 && o2 === 254) ||
      o1 >= 224
    );
  }

  if (isIPv6(ip)) {
    // Canonical check for expanded loopback/unspecified forms
    if (
      ip === "::1" ||
      ip === "::" ||
      /^(0{1,4}:){7}0{0,3}1$/.test(ip) ||
      /^(0{1,4}:){7}0{1,4}$/.test(ip) ||
      ip.startsWith("fc") ||
      ip.startsWith("fd") ||
      ip.startsWith("fe80") ||
      ip.startsWith("fe9") ||
      ip.startsWith("fea") ||
      ip.startsWith("feb") ||
      ip.startsWith("ff")
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Validate that an external URL is safe for server-side fetching (SSRF protection).
 * Rejects private networks, loopbacks, link-local addresses, credentials-in-URL, and cloud metadata APIs.
 * Resolves DNS names and validates every returned address to limit rebinding risk.
 */
export async function isSafePublicUrl(urlString: string): Promise<boolean> {
  try {
    const parsed = new URL(urlString);

    // 1. Enforce HTTPS only without embedded credentials
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
      return false;
    }

    const hostname = parsed.hostname.toLowerCase();

    // 2. Reject localhost and local domain names
    if (
      hostname === "localhost" ||
      hostname.endsWith(".localhost") ||
      hostname.endsWith(".local") ||
      hostname.endsWith(".internal") ||
      hostname.endsWith(".lan")
    ) {
      return false;
    }

    // 3. Literal IP addresses
    if (isForbiddenAddress(hostname)) return false;

    // 4. Resolve DNS names and reject if any answer is internal.
    const { lookup } = await import("node:dns/promises");
    const addresses = await lookup(hostname, { all: true });
    if (!addresses.length || addresses.some((a) => isForbiddenAddress(a.address))) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Safely fetch an external image with SSRF protection, redirect blocking, MIME check, and size cap.
 */
export async function safeFetchExternalImage(
  imageUrl: string,
  maxBytes = 10 * 1024 * 1024
): Promise<{ base64: string; mimeType: string }> {
  if (!(await isSafePublicUrl(imageUrl))) {
    throw new Error("Invalid or restricted image URL. Only public HTTPS URLs are permitted.");
  }

  const res = await fetch(imageUrl, {
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    throw new Error(`Unable to fetch image (HTTP ${res.status}).`);
  }

  const contentType = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (!contentType.startsWith("image/")) {
    throw new Error("URL did not return a valid image content type.");
  }

  const contentLength = Number(res.headers.get("content-length") || "0");
  if (contentLength > maxBytes) {
    throw new Error("External image exceeds maximum allowed size.");
  }

  const arrayBuffer = await res.arrayBuffer();
  if (arrayBuffer.byteLength > maxBytes) {
    throw new Error("External image exceeds maximum allowed size.");
  }

  return {
    base64: Buffer.from(arrayBuffer).toString("base64"),
    mimeType: contentType,
  };
}

/**
 * Restricts post-login redirect targets to safe internal relative paths.
 */
export function sanitizeRedirectPath(rawPath: string | null | undefined, fallback = "/dashboard"): string {
  if (!rawPath || typeof rawPath !== "string") return fallback;
  const trimmed = rawPath.replace(/[\x00-\x1F\x7F]/g, "").trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\") || trimmed.includes("\\")) {
    return fallback;
  }
  try {
    const parsed = new URL(trimmed, "http://localhost");
    if (parsed.origin !== "http://localhost") return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function isValidMetaId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9_]{1,64}$/.test(value);
}

export function isValidMetaUsername(value: unknown): value is string {
  return typeof value === "string" && /^@?[a-zA-Z0-9._]{1,64}$/.test(value.trim());
}

/**
 * Return a safe error message without exposing database schema, internal file paths, tokens, or stack traces.
 */
export function sanitizeErrorMessage(err: unknown, fallbackMessage = "An unexpected error occurred."): string {
  if (!err) return fallbackMessage;

  const rawMessage = typeof err === "object" && err !== null && "message" in err
    ? String((err as any).message)
    : String(err);

  // In production, mask database connection strings, tokens, paths, and internal stack keywords
  const sensitivePatterns = [
    /postgresql:\/\//i,
    /ep-.*\.aws\.neon\.tech/i,
    /password=/i,
    /access_token=/i,
    /\b(EAA|IGAA|IGQV|AIza)[A-Za-z0-9_-]{12,}/,
    /Bearer\s+[A-Za-z0-9._-]{12,}/i,
    /select .* from/i,
    /syntax error at or near/i,
    /relation .* does not exist/i,
    /node_modules/i,
    /webpack-internal/i,
    /at (async )?(\w|\.|\/|\\)+:\d+:\d+/i,
  ];

  for (const pattern of sensitivePatterns) {
    if (pattern.test(rawMessage)) {
      return fallbackMessage;
    }
  }

  // If the message is safe and reasonably short, return it
  if (rawMessage.length > 0 && rawMessage.length < 200) {
    return rawMessage;
  }

  return fallbackMessage;
}
