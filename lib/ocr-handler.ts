import { NextResponse } from "next/server";
import {
  ALLOWED_IMAGE_MIMES,
  MAX_IMAGE_BYTES,
  extractTextFromScreenshotWithGemini,
  type OcrExtractionResult,
} from "@/lib/ocr";
import { redactSensitiveData } from "@/lib/redact";
import { MAX_INPUT_LENGTH } from "@/lib/schemas";

export type ImageOcrFn = (
  base64Data: string,
  mimeType: string
) => Promise<OcrExtractionResult>;

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 15;
const MAX_TRACKED_IPS = 1000;
const ocrRateLimitMap = new Map<string, number[]>();

function getClientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "local";
}

function isRateLimited(clientKey: string, now: number): boolean {
  if (ocrRateLimitMap.size >= MAX_TRACKED_IPS && !ocrRateLimitMap.has(clientKey)) {
    const oldestKey = ocrRateLimitMap.keys().next().value;
    if (oldestKey !== undefined) {
      ocrRateLimitMap.delete(oldestKey);
    }
  }

  const timestamps = ocrRateLimitMap.get(clientKey) ?? [];
  const recent = timestamps.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);

  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    ocrRateLimitMap.set(clientKey, recent);
    return true;
  }

  recent.push(now);
  ocrRateLimitMap.set(clientKey, recent);
  return false;
}

export async function handleOcrRequest(
  request: Request,
  deps?: {
    extractImageText?: ImageOcrFn;
    bypassRateLimit?: boolean;
  }
): Promise<Response> {
  if (!deps?.bypassRateLimit) {
    const clientKey = getClientKey(request);
    if (isRateLimited(clientKey, Date.now())) {
      return NextResponse.json(
        {
          error:
            "Too many image requests right now. Please wait a moment or type what happened directly.",
        },
        { status: 429, headers: { "Cache-Control": "no-store" } }
      );
    }
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid image upload request." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const fileEntry = formData.get("image");
  if (!fileEntry || typeof fileEntry === "string") {
    return NextResponse.json(
      { error: "Please select a PNG, JPG, or WebP screenshot." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const mimeType = fileEntry.type.toLowerCase();
  if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
    return NextResponse.json(
      { error: "Unsupported file type. Please upload a PNG, JPG, or WebP image." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (fileEntry.size === 0) {
    return NextResponse.json(
      { error: "The uploaded image file is empty." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (fileEntry.size > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      { error: "Image is too large. Please upload a screenshot under 4 MB." },
      { status: 413, headers: { "Cache-Control": "no-store" } }
    );
  }

  const arrayBuffer = await fileEntry.arrayBuffer();
  if (arrayBuffer.byteLength > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      { error: "Image is too large. Please upload a screenshot under 4 MB." },
      { status: 413, headers: { "Cache-Control": "no-store" } }
    );
  }

  const base64Data = Buffer.from(arrayBuffer).toString("base64");
  const extractor = deps?.extractImageText ?? extractTextFromScreenshotWithGemini;
  const extraction = await extractor(base64Data, mimeType);

  if (!extraction.ok) {
    return NextResponse.json(
      {
        error:
          "Could not read the screenshot right now. Please type or paste what happened in the text box below.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const cleaned = extraction.text.replace(/\s+/g, " ").trim();
  if (!cleaned) {
    return NextResponse.json(
      {
        error:
          "No readable text was found in this image. Please try a clearer screenshot or type what happened.",
      },
      { status: 422, headers: { "Cache-Control": "no-store" } }
    );
  }

  const truncated = cleaned.length > MAX_INPUT_LENGTH;
  const bounded = truncated ? cleaned.slice(0, MAX_INPUT_LENGTH) : cleaned;

  // Mask obvious OTPs, Aadhaar numbers, PANs, cards, and bank accounts locally
  const { redactedText, redactionCount } = redactSensitiveData(bounded);

  return NextResponse.json(
    {
      extractedText: redactedText,
      redactionCount,
      truncated,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
