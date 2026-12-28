import type { Part } from "@google/genai";
import { createPartFromBase64 } from "@google/genai";

// Uploaded reference images (screenshots / mockups) live in our own Supabase
// bucket. Gemini and OpenRouter can only *see* bytes, not a URL, so the image
// is downloaded and handed over as inline base64 data.

const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 8_000;

const SUPPORTED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

export type ReferenceImageData = {
  mimeType: string;
  data: string; // base64, no "data:" prefix
};

// Fetched images are reused across retries and follow-up turns.
const dataCache = new Map<string, ReferenceImageData | null>();

/**
 * Only our own storage origin may be fetched server-side — otherwise a user
 * could point `imageUrl` at an internal host (SSRF).
 */
function isTrustedImageUrl(imageUrl: string): boolean {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) return false;

  try {
    return new URL(imageUrl).origin === new URL(supabaseUrl).origin;
  } catch {
    return false;
  }
}

function normalizeMimeType(response: Response): string | null {
  const raw = response.headers
    .get("content-type")
    ?.split(";")[0]
    ?.trim()
    .toLowerCase();
  if (!raw) return null;
  if (raw === "image/jpg") return "image/jpeg";
  return SUPPORTED_MIME_TYPES.has(raw) ? raw : null;
}

async function downloadImageData(
  imageUrl: string,
): Promise<ReferenceImageData | null> {
  if (!isTrustedImageUrl(imageUrl)) return null;

  try {
    const response = await fetch(imageUrl, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!response.ok) return null;

    const mimeType = normalizeMimeType(response);
    if (!mimeType) return null;

    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) {
      return null;
    }

    return { mimeType, data: buffer.toString("base64") };
  } catch (error) {
    console.warn(
      "[gemini-image] could not load reference image:",
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}

/**
 * Resolve an image URL into raw base64 data that any vision provider can use.
 * Returns null when the image is unreachable or unsupported, so the caller can
 * fall back to mentioning the URL in the prompt text.
 */
export async function imageUrlToData(
  imageUrl: string,
): Promise<ReferenceImageData | null> {
  if (dataCache.has(imageUrl)) return dataCache.get(imageUrl) ?? null;

  const data = await downloadImageData(imageUrl);
  dataCache.set(imageUrl, data);
  return data;
}

/**
 * Resolve an image URL into a Gemini part the model can actually look at.
 */
export async function imageUrlToPart(imageUrl: string): Promise<Part | null> {
  const data = await imageUrlToData(imageUrl);
  return data ? createPartFromBase64(data.data, data.mimeType) : null;
}

export { SUPPORTED_MIME_TYPES as REFERENCE_IMAGE_MIME_TYPES };
