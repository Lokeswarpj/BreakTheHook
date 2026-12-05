export interface RedactionResult {
  redactedText: string;
  redactionCount: number;
  redactedTypes: string[];
}

interface RedactionRule {
  label: string;
  pattern: RegExp;
  replacement: string | ((...args: string[]) => string);
}

/**
 * Redact recognizable sensitive credentials and financial/identity identifiers
 * locally before transmitting text to an external AI provider or returning quotes.
 *
 * Note: Automated redaction reduces exposure of obvious patterns, but cannot
 * guarantee complete anonymization of arbitrary free-form text.
 */
export function redactSensitiveData(input: string): RedactionResult {
  let text = input;
  let redactionCount = 0;
  const typesFound = new Set<string>();

  const applyRule = (
    label: string,
    pattern: RegExp,
    replacement: string | ((...args: string[]) => string)
  ) => {
    text = text.replace(pattern, (...matchArgs) => {
      redactionCount += 1;
      typesFound.add(label);
      if (typeof replacement === "function") {
        return replacement(...(matchArgs as string[]));
      }
      return replacement;
    });
  };

  // 1. Contextual OTPs: e.g. "OTP is 482910", "otp: 1234", "entered 482910 otp"
  applyRule(
    "otp",
    /\b(otps?|one[- ]time[- ]pass(?:word|code)s?)\b(\s*(?:is|was|are|:|=|-|as|number|code)?\s*)(\d{4,8})\b/gi,
    (_full, kw, sep) => `${kw}${sep}[REDACTED_OTP]`
  );
  applyRule(
    "otp",
    /\b(\d{4,8})\b(\s*(?:as|is|was)?\s*)(otps?|one[- ]time[- ]pass(?:word|code)s?)\b/gi,
    (_full, _num, sep, kw) => `[REDACTED_OTP]${sep}${kw}`
  );

  // 2. Contextual PINs / MPINs / UPI PINs
  applyRule(
    "pin",
    /\b((?:upi\s+|atm\s+|m-?)?pins?)\b(\s*(?:is|was|are|:|=|-|number|code)?\s*)(\d{4,8})\b/gi,
    (_full, kw, sep) => `${kw}${sep}[REDACTED_PIN]`
  );
  applyRule(
    "pin",
    /\b(\d{4,8})\b(\s*(?:as|is|was)?\s*)((?:upi\s+|atm\s+|m-?)?pins?)\b/gi,
    (_full, _num, sep, kw) => `[REDACTED_PIN]${sep}${kw}`
  );

  // 3. Contextual CVV / CVC
  applyRule(
    "cvv",
    /\b(cvv2?|cvc2?)\b(\s*(?:is|was|:|=|-|number|code)?\s*)(\d{3,4})\b/gi,
    (_full, kw, sep) => `${kw}${sep}[REDACTED_CVV]`
  );
  applyRule(
    "cvv",
    /\b(\d{3,4})\b(\s*(?:as|is|was)?\s*)(cvv2?|cvc2?)\b/gi,
    (_full, _num, sep, kw) => `[REDACTED_CVV]${sep}${kw}`
  );

  // 4. Passwords / passcodes / secret keys
  applyRule(
    "password",
    /\b(passwords?|passcodes?|passphrases?|login\s*pin|netbanking\s*(?:password|pin))\b(\s*(?:is|was|:|=|-)\s*)([^\s,;"'<>]{3,64})/gi,
    (_full, kw, sep, val) => {
      if (val.startsWith("[REDACTED_")) return `${kw}${sep}${val}`;
      return `${kw}${sep}[REDACTED_SECRET]`;
    }
  );

  // 5. Payment card numbers (13-19 digits with optional spaces or hyphens)
  applyRule(
    "card",
    /\b(?:\d[ -]?){12,18}\d\b/g,
    (full) => {
      const digitsOnly = full.replace(/\D/g, "");
      // Avoid masking normal short numbers or spaces if length < 13
      if (digitsOnly.length < 13 || digitsOnly.length > 19) {
        return full;
      }
      return "[REDACTED_CARD]";
    }
  );

  // 6. Aadhaar-like 12-digit identifiers (spaced/dashed 4-4-4 or contextual 12 digits)
  applyRule(
    "aadhaar",
    /\b(aadhaar|aadhar|uidai)\b(\s*(?:no\.?|number|card|id|is|:|=|-)?\s*)(\d{4}[ -]?\d{4}[ -]?\d{4})\b/gi,
    (_full, kw, sep) => `${kw}${sep}[REDACTED_AADHAAR]`
  );
  applyRule(
    "aadhaar",
    /\b\d{4}[ -]\d{4}[ -]\d{4}\b/g,
    "[REDACTED_AADHAAR]"
  );

  // 7. PAN identifiers (5 letters, 4 digits, 1 letter)
  applyRule("pan", /\b[A-Z]{5}\d{4}[A-Z]\b/g, "[REDACTED_PAN]");

  // 8. IFSC codes (4 letters + 0 + 6 alphanumeric)
  applyRule("ifsc", /\b[A-Z]{4}0[A-Z0-9]{6}\b/g, "[REDACTED_IFSC]");

  // 9. Contextual bank account numbers (8-20 digits)
  applyRule(
    "bank_account",
    /\b((?:bank\s+)?(?:account|acct|a\/c)\s*(?:no\.?|number|#)?)\b(\s*(?:is|was|:|=|-)?\s*)(\d{8,20})\b/gi,
    (_full, kw, sep) => `${kw}${sep}[REDACTED_ACCOUNT]`
  );

  // 10. UPI IDs (e.g., user@okicici, 9876543210@ybl, name@upi)
  applyRule(
    "upi",
    /\b[a-zA-Z0-9._-]{2,64}@(?:ok[a-z]+|ybl|ibl|axl|upi|paytm|sbi|hdfcbank|icici|kotak|axisbank|indus|airtel|jio|fbl|barodampay|waicici|wahdfcbank|pingpay)\b/gi,
    "[REDACTED_UPI]"
  );

  // 11. Standalone 11-18 digit numbers not preceded by currency prefixes (Rs/INR/₹)
  applyRule(
    "long_number",
    /(?<![A-Za-z₹\d])(\d{11,18})(?!\d)/g,
    (full, _digits, offsetStr, wholeStr) => {
      // Check preceding characters to avoid masking currency amounts like "Rs 10000000000"
      const offset = typeof offsetStr === "number" ? offsetStr : Number(offsetStr);
      const source = typeof wholeStr === "string" ? wholeStr : text;
      const prefix = source.slice(Math.max(0, offset - 8), offset);
      if (/(?:rs\.?|inr|₹)\s*$/i.test(prefix)) {
        return full;
      }
      return "[REDACTED_NUMBER]";
    }
  );

  // Ensure rules array type stays referenced for clarity
  const _rulesRef: RedactionRule[] = [];
  void _rulesRef;

  return {
    redactedText: text,
    redactionCount,
    redactedTypes: Array.from(typesFound),
  };
}

/**
 * Re-mask text right before displaying any quoted snippet to the user.
 */
export function maskTextForDisplay(input: string): string {
  return redactSensitiveData(input).redactedText;
}
