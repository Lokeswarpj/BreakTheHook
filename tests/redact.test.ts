import { describe, expect, it } from "vitest";
import { maskTextForDisplay, redactSensitiveData } from "@/lib/redact";

describe("redactSensitiveData", () => {
  it("masks OTPs, PINs, CVVs, and passwords in contextual forms", () => {
    const input =
      "My OTP is 482910 and UPI PIN: 9012. My CVV is 742 and password: MySecret#99.";
    const result = redactSensitiveData(input);

    expect(result.redactedText).not.toContain("482910");
    expect(result.redactedText).not.toContain("9012");
    expect(result.redactedText).not.toContain("742");
    expect(result.redactedText).not.toContain("MySecret#99");
    expect(result.redactedText).toContain("[REDACTED_OTP]");
    expect(result.redactedText).toContain("[REDACTED_PIN]");
    expect(result.redactedText).toContain("[REDACTED_CVV]");
    expect(result.redactedText).toContain("[REDACTED_SECRET]");
    expect(result.redactionCount).toBeGreaterThanOrEqual(4);
  });

  it("masks Aadhaar, PAN, IFSC, payment cards, bank accounts, and UPI IDs", () => {
    const input =
      "Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, account no 987654321012, card 4111 2222 3333 4444, UPI scammer@okicici.";
    const result = redactSensitiveData(input);

    expect(result.redactedText).not.toContain("1234 5678 9012");
    expect(result.redactedText).not.toContain("ABCDE1234F");
    expect(result.redactedText).not.toContain("SBIN0001234");
    expect(result.redactedText).not.toContain("987654321012");
    expect(result.redactedText).not.toContain("4111 2222 3333 4444");
    expect(result.redactedText).not.toContain("scammer@okicici");

    expect(result.redactedText).toContain("[REDACTED_AADHAAR]");
    expect(result.redactedText).toContain("[REDACTED_PAN]");
    expect(result.redactedText).toContain("[REDACTED_IFSC]");
    expect(result.redactedText).toContain("[REDACTED_ACCOUNT]");
    expect(result.redactedText).toContain("[REDACTED_CARD]");
    expect(result.redactedText).toContain("[REDACTED_UPI]");
  });

  it("preserves emergency numbers (1930, 112, 100), rupee amounts, and benign prose", () => {
    const input =
      "They asked me to transfer Rs 50,000 or ₹200000. Should I call 1930 or 112 or 100?";
    const result = redactSensitiveData(input);

    expect(result.redactedText).toContain("Rs 50,000");
    expect(result.redactedText).toContain("₹200000");
    expect(result.redactedText).toContain("1930");
    expect(result.redactedText).toContain("112");
    expect(result.redactedText).toContain("100");
    expect(result.redactionCount).toBe(0);
  });

  it("re-masks credentials safely via maskTextForDisplay", () => {
    const masked = maskTextForDisplay("They asked for OTP 654321 immediately");
    expect(masked).not.toContain("654321");
    expect(masked).toContain("[REDACTED_OTP]");
  });
});
