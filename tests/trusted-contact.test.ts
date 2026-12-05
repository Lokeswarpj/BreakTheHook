import { describe, expect, it } from "vitest";
import {
  buildFamilyAlertMessage,
  buildTelHref,
  buildWhatsAppAlertUrl,
  sanitizePhoneNumber,
  validateTrustedContact,
} from "@/lib/trusted-contact";

describe("trusted-contact helpers", () => {
  it("sanitizes phone numbers while preserving optional leading +", () => {
    expect(sanitizePhoneNumber("+91 98765-43210")).toBe("+919876543210");
    expect(sanitizePhoneNumber("(080) 2345 6789")).toBe("08023456789");
  });

  it("validates contact names and phone lengths", () => {
    expect(validateTrustedContact("", "9876543210").ok).toBe(false);
    expect(validateTrustedContact("Ananya", "123").ok).toBe(false);
    const valid = validateTrustedContact("  Ananya  ", "98765 43210");
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.contact).toEqual({ name: "Ananya", phone: "9876543210" });
    }
  });

  it("builds tel: links and WhatsApp deep links safely", () => {
    expect(buildTelHref("+91 98765 43210")).toBe("tel:+919876543210");

    const indianWa = buildWhatsAppAlertUrl("9876543210", "Ananya");
    expect(indianWa.startsWith("https://wa.me/919876543210?text=")).toBe(true);

    const intlWa = buildWhatsAppAlertUrl("+447700900123", "Sam");
    expect(intlWa.startsWith("https://wa.me/447700900123?text=")).toBe(true);

    const genericWa = buildWhatsAppAlertUrl(null);
    expect(genericWa.startsWith("https://wa.me/?text=")).toBe(true);
  });

  it("keeps the fixed family alert message free of untrusted victim text", () => {
    const msg = buildFamilyAlertMessage("Ananya");
    expect(msg).toContain("Hi Ananya,");
    expect(msg).toContain("suspicious call or message claiming to be police/CBI");
  });
});
