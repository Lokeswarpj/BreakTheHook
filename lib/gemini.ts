import { GoogleGenAI, Type, type Schema } from "@google/genai";
import {
  EVIDENCE_EXTRACTION_SYSTEM_PROMPT,
  buildExtractionUserPrompt,
} from "./prompts";

const DEFAULT_TIMEOUT_MS = 12_000;
const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export type GeminiErrorCode =
  | "missing_config"
  | "timeout"
  | "rate_limited"
  | "invalid_json"
  | "provider_error";

export type GeminiExtractionResult =
  | {
      ok: true;
      data: unknown;
    }
  | {
      ok: false;
      errorCode: GeminiErrorCode;
    };

const EVIDENCE_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    scope: {
      type: Type.STRING,
      enum: ["digital_arrest", "other_scam", "unclear", "ordinary"],
    },
    context: {
      type: Type.STRING,
      enum: ["current_claim", "reported_past", "educational", "unclear"],
    },
    signals: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          type: {
            type: Type.STRING,
            enum: [
              "authority_claim",
              "arrest_threat",
              "urgent_deadline",
              "secrecy_isolation",
              "stay_on_call",
              "transfer_demand",
              "sensitive_data_demand",
              "remote_access_demand",
              "independent_verification_discouraged",
              "official_channel_verification",
            ],
          },
          quote: {
            type: Type.STRING,
          },
          status: {
            type: Type.STRING,
            enum: ["present", "negated", "unclear"],
          },
        },
        required: ["type", "quote", "status"],
      },
    },
    harm: {
      type: Type.STRING,
      enum: ["none_reported", "money_sent", "data_shared", "both", "unknown"],
    },
    clarification: {
      type: Type.STRING,
      enum: ["none", "who_called", "what_requested", "whether_paid"],
    },
  },
  required: ["scope", "context", "signals", "harm", "clarification"],
};

function classifyProviderError(err: unknown): GeminiErrorCode {
  if (!err || typeof err !== "object") {
    return "provider_error";
  }

  const record = err as {
    name?: unknown;
    code?: unknown;
    status?: unknown;
    message?: unknown;
  };
  const message =
    typeof record.message === "string" ? record.message.toLowerCase() : "";

  if (
    record.name === "AbortError" ||
    record.code === "ETIMEDOUT" ||
    message.includes("timeout") ||
    message.includes("timed out")
  ) {
    return "timeout";
  }

  if (
    record.status === 429 ||
    message.includes("429") ||
    message.includes("rate limit") ||
    message.includes("resource_exhausted") ||
    message.includes("quota")
  ) {
    return "rate_limited";
  }

  return "provider_error";
}

function stripMarkdownCodeFence(rawText: string): string {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced && fenced[1] ? fenced[1].trim() : trimmed;
}

async function runSingleExtraction(
  ai: GoogleGenAI,
  model: string,
  redactedText: string,
  timeoutMs: number
): Promise<GeminiExtractionResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const generationPromise = ai.models.generateContent({
      model,
      contents: buildExtractionUserPrompt(redactedText),
      config: {
        systemInstruction: EVIDENCE_EXTRACTION_SYSTEM_PROMPT,
        responseMimeType: "application/json",
        responseSchema: EVIDENCE_RESPONSE_SCHEMA,
        temperature: 0.1,
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        const timeoutErr = new Error("Gemini request timed out");
        timeoutErr.name = "AbortError";
        reject(timeoutErr);
      }, timeoutMs);
    });

    const response = await Promise.race([generationPromise, timeoutPromise]);
    const rawText = response.text;

    if (!rawText || typeof rawText !== "string") {
      return { ok: false, errorCode: "invalid_json" };
    }

    try {
      const cleaned = stripMarkdownCodeFence(rawText);
      const parsed = JSON.parse(cleaned);
      return { ok: true, data: parsed };
    } catch {
      return { ok: false, errorCode: "invalid_json" };
    }
  } catch (err) {
    return {
      ok: false,
      errorCode: classifyProviderError(err),
    };
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

export async function extractEvidenceWithGemini(
  redactedText: string,
  options?: { timeoutMs?: number }
): Promise<GeminiExtractionResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.warn("[BreakTheHook] Gemini extraction failed: missing_config");
    return { ok: false, errorCode: "missing_config" };
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const totalTimeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const startedAt = Date.now();

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: totalTimeoutMs,
    },
  });

  const firstAttempt = await runSingleExtraction(
    ai,
    model,
    redactedText,
    totalTimeoutMs
  );

  if (firstAttempt.ok) {
    return firstAttempt;
  }

  const elapsedMs = Date.now() - startedAt;
  const remainingMs = totalTimeoutMs - elapsedMs;

  // Allow at most 1 quick retry only on fast transient provider_error/invalid_json
  // when plenty of timeout budget (> 6s) remains; never retry timeouts or 429s.
  if (
    (firstAttempt.errorCode === "provider_error" ||
      firstAttempt.errorCode === "invalid_json") &&
    remainingMs > 6_000
  ) {
    const secondAttempt = await runSingleExtraction(
      ai,
      model,
      redactedText,
      remainingMs
    );
    if (secondAttempt.ok) {
      return secondAttempt;
    }
    console.warn(
      "[BreakTheHook] Gemini extraction failed:",
      secondAttempt.errorCode
    );
    return secondAttempt;
  }

  console.warn(
    "[BreakTheHook] Gemini extraction failed:",
    firstAttempt.errorCode
  );
  return firstAttempt;
}
