import { ExtractedEvidenceSchema } from "./schemas";
import { maskTextForDisplay } from "./redact";
import type {
  ExtractedEvidence,
  GroundedEvidenceItem,
  SignalType,
  ValidatedEvidence,
} from "./types";

const MAX_GROUNDED_SIGNALS = 10;
const MAX_QUOTE_LENGTH = 180;

function normalizeForGrounding(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function isQuoteGrounded(quote: string, redactedInput: string): boolean {
  const normalizedQuote = normalizeForGrounding(quote)
    .replace(/^["']+/, "")
    .replace(/["'.,;:!?]+$/, "")
    .trim();
  const compactLength = normalizedQuote.replace(/\s/g, "").length;
  if (compactLength < 3) {
    return false;
  }

  const normalizedInput = normalizeForGrounding(redactedInput);
  return normalizedInput.includes(normalizedQuote);
}

function truncateQuote(quote: string): string {
  const cleaned = quote.replace(/\s+/g, " ").trim();
  if (cleaned.length <= MAX_QUOTE_LENGTH) {
    return cleaned;
  }
  return `${cleaned.slice(0, MAX_QUOTE_LENGTH - 3).trimEnd()}...`;
}

export type EvidenceValidationResult =
  | {
      ok: true;
      evidence: ValidatedEvidence;
    }
  | {
      ok: false;
      reason: string;
    };

/**
 * Validate raw provider output against ExtractedEvidenceSchema and verify that
 * every extracted quote literally appears in the redacted user description.
 *
 * Unsupported/fabricated quotes are discarded. Negated and unclear signals are
 * excluded from positive presentSignals so they cannot inflate risk.
 */
export function validateAndGroundEvidence(
  raw: unknown,
  redactedInput: string
): EvidenceValidationResult {
  const parsed = ExtractedEvidenceSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      reason: "schema_validation_failed",
    };
  }

  const data: ExtractedEvidence = parsed.data;
  const presentSignals: GroundedEvidenceItem[] = [];
  const negatedSignals: GroundedEvidenceItem[] = [];
  const seenPresent = new Set<string>();
  const seenNegated = new Set<string>();

  let hadPresentSignalsBeforeGrounding = false;
  let droppedQuoteCount = 0;

  for (const signal of data.signals) {
    // Signals with status === "unclear" are ignored and may carry empty quotes.
    if (signal.status === "unclear") {
      continue;
    }

    if (signal.status === "present") {
      hadPresentSignalsBeforeGrounding = true;
    }

    if (!isQuoteGrounded(signal.quote, redactedInput)) {
      droppedQuoteCount += 1;
      continue;
    }

    const safeQuote = maskTextForDisplay(truncateQuote(signal.quote));

    if (signal.status === "present") {
      if (presentSignals.length >= MAX_GROUNDED_SIGNALS) {
        continue;
      }
      const dedupKey = `${signal.type}::${normalizeForGrounding(safeQuote)}`;
      if (!seenPresent.has(dedupKey)) {
        seenPresent.add(dedupKey);
        presentSignals.push({
          type: signal.type as SignalType,
          quote: safeQuote,
        });
      }
    } else if (signal.status === "negated") {
      if (negatedSignals.length >= MAX_GROUNDED_SIGNALS) {
        continue;
      }
      const dedupKey = `${signal.type}::${normalizeForGrounding(safeQuote)}`;
      if (!seenNegated.has(dedupKey)) {
        seenNegated.add(dedupKey);
        negatedSignals.push({
          type: signal.type as SignalType,
          quote: safeQuote,
        });
      }
    }
    // Signals with status === "unclear" are intentionally excluded from positive evidence.
  }

  const allPresentSignalsFabricated =
    hadPresentSignalsBeforeGrounding && presentSignals.length === 0;

  return {
    ok: true,
    evidence: {
      scope: data.scope,
      context: data.context,
      presentSignals,
      negatedSignals,
      harm: data.harm,
      clarification: data.clarification,
      hadPresentSignalsBeforeGrounding,
      allPresentSignalsFabricated,
      droppedQuoteCount,
    },
  };
}
