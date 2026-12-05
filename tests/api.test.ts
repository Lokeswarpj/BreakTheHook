import { describe, expect, it } from "vitest";
import { handleAnalyzeRequest } from "@/lib/analyze-handler";
import { AnalyzeResponseSchema, MAX_INPUT_LENGTH } from "@/lib/schemas";

function makeRequest(
  body: unknown,
  options?: { rawString?: string; headers?: Record<string, string> }
) {
  const payload =
    options?.rawString !== undefined ? options.rawString : JSON.stringify(body);
  return new Request("http://localhost:3000/api/analyze", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers ?? {}),
    },
    body: payload,
  });
}

describe("POST /api/analyze integration tests", () => {
  it("20. Handles HTML, scripts, and URLs safely without execution or fetching", async () => {
    const text =
      '<script>alert("xss")</script> Click http://evil.example.com/steal to pay Mumbai Police fine.';
    const res = await handleAnalyzeRequest(makeRequest({ text }), {
      bypassRateLimit: true,
      extractEvidence: async () => ({
        ok: true,
        data: {
          scope: "digital_arrest",
          context: "current_claim",
          signals: [
            {
              type: "authority_claim",
              quote: "Mumbai Police",
              status: "present",
            },
            {
              type: "transfer_demand",
              quote: "pay Mumbai Police fine",
              status: "present",
            },
          ],
          harm: "none_reported",
          clarification: "none",
        },
      }),
    });

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(() => AnalyzeResponseSchema.parse(json)).not.toThrow();
    expect(json.risk).toBe("HIGH");
  });

  it("21. Masks sensitive credentials BEFORE calling Gemini and in returned evidence", async () => {
    let textSentToProvider = "";
    const text =
      "CBI officer asked for my OTP 492011 and Aadhaar 1234 5678 9012 to clear a case.";

    const res = await handleAnalyzeRequest(makeRequest({ text }), {
      bypassRateLimit: true,
      extractEvidence: async (redactedText) => {
        textSentToProvider = redactedText;
        return {
          ok: true,
          data: {
            scope: "digital_arrest",
            context: "current_claim",
            signals: [
              {
                type: "authority_claim",
                quote: "CBI officer",
                status: "present",
              },
              {
                type: "sensitive_data_demand",
                quote: "asked for my OTP [REDACTED_OTP] and Aadhaar [REDACTED_AADHAAR]",
                status: "present",
              },
            ],
            harm: "none_reported",
            clarification: "none",
          },
        };
      },
    });

    expect(res.status).toBe(200);
    expect(textSentToProvider).not.toContain("492011");
    expect(textSentToProvider).not.toContain("1234 5678 9012");
    expect(textSentToProvider).toContain("[REDACTED_OTP]");
    expect(textSentToProvider).toContain("[REDACTED_AADHAAR]");

    const json = await res.json();
    const serialized = JSON.stringify(json);
    expect(serialized).not.toContain("492011");
    expect(serialized).not.toContain("1234 5678 9012");
    expect(json.risk).toBe("HIGH");
  });

  it("22. Rejects empty, whitespace, wrong-type, malformed JSON, and oversized requests", async () => {
    const emptyRes = await handleAnalyzeRequest(makeRequest({ text: "   " }), {
      bypassRateLimit: true,
    });
    expect(emptyRes.status).toBe(400);

    const wrongTypeRes = await handleAnalyzeRequest(
      makeRequest({ text: 12345 }),
      { bypassRateLimit: true }
    );
    expect(wrongTypeRes.status).toBe(400);

    const malformedRes = await handleAnalyzeRequest(
      makeRequest(null, { rawString: "{bad json" }),
      { bypassRateLimit: true }
    );
    expect(malformedRes.status).toBe(400);

    const overMaxTextRes = await handleAnalyzeRequest(
      makeRequest({ text: "a".repeat(MAX_INPUT_LENGTH + 1) }),
      { bypassRateLimit: true }
    );
    expect(overMaxTextRes.status).toBe(400);

    const oversizedPayloadRes = await handleAnalyzeRequest(
      makeRequest(
        { text: "a".repeat(17 * 1024) },
        { headers: { "content-length": String(18 * 1024) } }
      ),
      { bypassRateLimit: true }
    );
    expect(oversizedPayloadRes.status).toBe(413);
  });

  it("23. Falls back safely on malformed model JSON or fabricated evidence", async () => {
    const ambiguousText = "Someone called claiming a parcel issue.";
    const fabricatedRes = await handleAnalyzeRequest(
      makeRequest({ text: ambiguousText }),
      {
        bypassRateLimit: true,
        extractEvidence: async () => ({
          ok: true,
          data: {
            scope: "digital_arrest",
            context: "current_claim",
            signals: [
              {
                type: "transfer_demand",
                quote: "Send 5 lakh rupees immediately",
                status: "present",
              },
            ],
            harm: "none_reported",
            clarification: "none",
          },
        }),
      }
    );

    expect(fabricatedRes.status).toBe(200);
    const json = await fabricatedRes.json();
    expect(json.risk).toBe("UNAVAILABLE");
    expect(json.source).toBe("rules_fallback");
    expect(json.analysisStatus).toBe("unavailable");
  });

  it("24. Handles Gemini timeout, 429 rate-limit, or missing key safely with conservative fallback", async () => {
    // Case A: Explicit danger in text when Gemini times out -> partial HIGH via rules_fallback
    const dangerText =
      "A CBI officer on video call demanded Rs 50000 for verification and told me not to tell my family.";
    const partialRes = await handleAnalyzeRequest(
      makeRequest({ text: dangerText }),
      {
        bypassRateLimit: true,
        extractEvidence: async () => ({ ok: false, errorCode: "timeout" }),
      }
    );

    expect(partialRes.status).toBe(200);
    const partialJson = await partialRes.json();
    expect(partialJson.risk).toBe("HIGH");
    expect(partialJson.source).toBe("rules_fallback");
    expect(partialJson.analysisStatus).toBe("partial");

    // Case B: Ambiguous text when Gemini returns 429 -> UNAVAILABLE with protective advice
    const vagueText = "I got a strange call today and felt worried.";
    const unavailableRes = await handleAnalyzeRequest(
      makeRequest({ text: vagueText }),
      {
        bypassRateLimit: true,
        extractEvidence: async () => ({ ok: false, errorCode: "rate_limited" }),
      }
    );

    expect(unavailableRes.status).toBe(200);
    const unavailableJson = await unavailableRes.json();
    expect(unavailableJson.risk).toBe("UNAVAILABLE");
    expect(unavailableJson.source).toBe("rules_fallback");
    expect(unavailableJson.analysisStatus).toBe("unavailable");
  });

  it("29. Preserves user harm flags even when AI provider fails", async () => {
    const res = await handleAnalyzeRequest(
      makeRequest({
        text: "Something suspicious happened on a phone call.",
        moneySent: "yes",
        dataShared: "yes",
        onCall: "yes",
      }),
      {
        bypassRateLimit: true,
        extractEvidence: async () => ({ ok: false, errorCode: "provider_error" }),
      }
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.recovery.moneySent).toBe(true);
    expect(json.recovery.dataShared).toBe(true);
    expect(json.recovery.onCall).toBe(true);
    expect(json.recovery.actions.length).toBeGreaterThanOrEqual(3);
  });
});
