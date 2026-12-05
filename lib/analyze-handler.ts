import { NextResponse } from "next/server";
import { evaluateDecision } from "@/lib/decision-engine";
import { validateAndGroundEvidence } from "@/lib/evidence";
import { evaluateFallback } from "@/lib/fallback";
import {
  extractEvidenceWithGemini,
  type GeminiExtractionResult,
} from "@/lib/gemini";
import { redactSensitiveData } from "@/lib/redact";
import { AnalyzeRequestSchema, MAX_REQUEST_BYTES } from "@/lib/schemas";
import type { UserFlags } from "@/lib/types";

export type EvidenceExtractorFn = (
  redactedText: string
) => Promise<GeminiExtractionResult>;

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const MAX_TRACKED_IPS = 1000;
const rateLimitMap = new Map<string, number[]>();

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
  if (rateLimitMap.size >= MAX_TRACKED_IPS && !rateLimitMap.has(clientKey)) {
    const oldestKey = rateLimitMap.keys().next().value;
    if (oldestKey !== undefined) {
      rateLimitMap.delete(oldestKey);
    }
  }

  const timestamps = rateLimitMap.get(clientKey) ?? [];
  const recent = timestamps.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);

  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitMap.set(clientKey, recent);
    return true;
  }

  recent.push(now);
  rateLimitMap.set(clientKey, recent);
  return false;
}

export async function handleAnalyzeRequest(
  request: Request,
  deps?: {
    extractEvidence?: EvidenceExtractorFn;
    bypassRateLimit?: boolean;
  }
): Promise<Response> {
  if (!deps?.bypassRateLimit) {
    const clientKey = getClientKey(request);
    if (isRateLimited(clientKey, Date.now())) {
      return NextResponse.json(
        {
          error:
            "Too many requests right now. Please wait a moment and try again. If you are on a suspicious call, hang up safely and do not send money or share OTPs.",
        },
        { status: 429, headers: { "Cache-Control": "no-store" } }
      );
    }
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredBytes = Number(contentLengthHeader);
    if (Number.isFinite(declaredBytes) && declaredBytes > MAX_REQUEST_BYTES) {
      return NextResponse.json(
        {
          error:
            "Request body is too large. Please keep your description under 4,000 characters.",
        },
        { status: 413, headers: { "Cache-Control": "no-store" } }
      );
    }
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return NextResponse.json(
      { error: "Could not read request body." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const byteLength = new TextEncoder().encode(rawBody).byteLength;
  if (byteLength > MAX_REQUEST_BYTES) {
    return NextResponse.json(
      {
        error:
          "Request body exceeds the 16 KB limit. Please shorten your description.",
      },
      { status: 413, headers: { "Cache-Control": "no-store" } }
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const validatedInput = AnalyzeRequestSchema.safeParse(parsedJson);
  if (!validatedInput.success) {
    const firstIssue =
      validatedInput.error.issues[0]?.message ?? "Invalid input fields.";
    return NextResponse.json(
      { error: firstIssue },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { text, moneySent, dataShared, onCall } = validatedInput.data;
  const userFlags: UserFlags = {
    moneySent,
    dataShared,
    onCall,
  };

  // Mask recognizable sensitive credentials before external AI call
  const { redactedText } = redactSensitiveData(text);

  const extractor = deps?.extractEvidence ?? extractEvidenceWithGemini;
  const extractionResult = await extractor(redactedText);

  if (!extractionResult.ok) {
    const fallbackResponse = evaluateFallback(
      redactedText,
      userFlags,
      extractionResult.errorCode
    );
    return NextResponse.json(fallbackResponse, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const groundingResult = validateAndGroundEvidence(
    extractionResult.data,
    redactedText
  );

  if (!groundingResult.ok) {
    const fallbackResponse = evaluateFallback(
      redactedText,
      userFlags,
      groundingResult.reason
    );
    return NextResponse.json(fallbackResponse, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const decision = evaluateDecision({
    validatedEvidence: groundingResult.evidence,
    redactedText,
    userFlags,
  });

  return NextResponse.json(decision, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
