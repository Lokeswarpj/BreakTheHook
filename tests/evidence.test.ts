import { describe, expect, it } from "vitest";
import { isQuoteGrounded, validateAndGroundEvidence } from "@/lib/evidence";

describe("validateAndGroundEvidence", () => {
  it("accepts grounded quotes with minor whitespace/smart-quote normalization", () => {
    const redactedInput =
      "He said “stay on the video call” and transfer Rs 50,000 immediately.";
    const rawModelOutput = {
      scope: "digital_arrest",
      context: "current_claim",
      signals: [
        {
          type: "stay_on_call",
          quote: 'stay on the video call',
          status: "present",
        },
        {
          type: "transfer_demand",
          quote: "transfer Rs 50,000 immediately",
          status: "present",
        },
      ],
      harm: "none_reported",
      clarification: "none",
    };

    const result = validateAndGroundEvidence(rawModelOutput, redactedInput);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.evidence.presentSignals).toHaveLength(2);
      expect(result.evidence.allPresentSignalsFabricated).toBe(false);
    }
  });

  it("rejects fabricated quotes not present in the redacted input", () => {
    const redactedInput = "Someone called asking about a lost wallet.";
    const rawModelOutput = {
      scope: "digital_arrest",
      context: "current_claim",
      signals: [
        {
          type: "arrest_threat",
          quote: "Transfer 2 lakh rupees or face immediate CBI arrest",
          status: "present",
        },
      ],
      harm: "none_reported",
      clarification: "none",
    };

    const result = validateAndGroundEvidence(rawModelOutput, redactedInput);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.evidence.presentSignals).toHaveLength(0);
      expect(result.evidence.allPresentSignalsFabricated).toBe(true);
      expect(result.evidence.droppedQuoteCount).toBe(1);
    }
  });

  it("excludes negated and unclear signals from positive evidence", () => {
    const redactedInput =
      "The inspector from the local station visited and did not ask for any money or OTP.";
    const rawModelOutput = {
      scope: "ordinary",
      context: "current_claim",
      signals: [
        {
          type: "transfer_demand",
          quote: "did not ask for any money",
          status: "negated",
        },
        {
          type: "authority_claim",
          quote: "inspector from the local station",
          status: "unclear",
        },
      ],
      harm: "none_reported",
      clarification: "none",
    };

    const result = validateAndGroundEvidence(rawModelOutput, redactedInput);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.evidence.presentSignals).toHaveLength(0);
      expect(result.evidence.negatedSignals).toHaveLength(1);
      expect(result.evidence.allPresentSignalsFabricated).toBe(false);
    }
  });

  it("fails validation on malformed schema payloads", () => {
    const result = validateAndGroundEvidence(
      { scope: "invalid_scope", signals: "bad" },
      "hello"
    );
    expect(result.ok).toBe(false);
  });

  it("rejects overly short quotes (<3 non-space chars)", () => {
    expect(isQuoteGrounded("hi", "hi there")).toBe(false);
    expect(isQuoteGrounded("call me", "Please call me back")).toBe(true);
  });

  it("ignores status=unclear entries with empty quotes without failing validation", () => {
    const redactedInput =
      "A CBI caller demanded Rs 50,000 for verification immediately.";
    const rawModelOutput = {
      scope: "digital_arrest",
      context: "current_claim",
      signals: [
        {
          type: "authority_claim",
          quote: "CBI caller",
          status: "present",
        },
        {
          type: "transfer_demand",
          quote: "demanded Rs 50,000",
          status: "present",
        },
        {
          type: "remote_access_demand",
          quote: "",
          status: "unclear",
        },
      ],
      harm: "none_reported",
      clarification: "none",
    };

    const result = validateAndGroundEvidence(rawModelOutput, redactedInput);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.evidence.presentSignals).toHaveLength(2);
      expect(result.evidence.allPresentSignalsFabricated).toBe(false);
      expect(result.evidence.droppedQuoteCount).toBe(0);
    }
  });

  it("grounds quotes even if wrapped in extra quotation marks or trailing punctuation", () => {
    expect(
      isQuoteGrounded(
        '"stay on the video call."',
        "He ordered me to stay on the video call and pay."
      )
    ).toBe(true);
  });
});
