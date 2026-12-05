export const TRUSTED_CONTACT_STORAGE_KEY =
  "breakthehook_trusted_contact_v1";

export interface TrustedContact {
  name: string;
  phone: string;
}

export function sanitizePhoneNumber(raw: string): string {
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  return hasPlus && digits ? `+${digits}` : digits;
}

export function validateTrustedContact(
  rawName: string,
  rawPhone: string
):
  | { ok: true; contact: TrustedContact }
  | { ok: false; error: string } {
  const name = rawName.trim();
  const phone = sanitizePhoneNumber(rawPhone);
  const digitsOnly = phone.replace(/\D/g, "");

  if (name.length < 1 || name.length > 40) {
    return {
      ok: false,
      error: "Please enter a short contact name (1 to 40 characters).",
    };
  }

  if (digitsOnly.length < 7 || digitsOnly.length > 15) {
    return {
      ok: false,
      error: "Please enter a valid phone number (7 to 15 digits).",
    };
  }

  return {
    ok: true,
    contact: { name, phone },
  };
}

export function buildTelHref(phone: string): string {
  const clean = sanitizePhoneNumber(phone);
  return `tel:${clean}`;
}

/**
 * Build a calm, fixed family alert message. Intentionally contains NO user
 * description text or sensitive credentials.
 */
export function buildFamilyAlertMessage(contactName?: string): string {
  const greeting = contactName?.trim() ? `Hi ${contactName.trim()}, ` : "Hi, ";
  return `${greeting}I just received a suspicious call or message claiming to be police/CBI and I want to pause and double-check safely before doing anything. Please call me right now.`;
}

export function buildWhatsAppAlertUrl(
  phone: string | null,
  contactName?: string
): string {
  const message = encodeURIComponent(
    buildFamilyAlertMessage(phone ? contactName : undefined)
  );
  if (!phone) {
    return `https://wa.me/?text=${message}`;
  }

  const digits = sanitizePhoneNumber(phone).replace(/\D/g, "");
  if (!digits) {
    return `https://wa.me/?text=${message}`;
  }

  // Default 10-digit Indian mobile numbers to +91 for WhatsApp deep links
  const waNumber = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${waNumber}?text=${message}`;
}

export function loadTrustedContact(): TrustedContact | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(TRUSTED_CONTACT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    const record = parsed as { name?: unknown; phone?: unknown };
    if (typeof record.name !== "string" || typeof record.phone !== "string") {
      return null;
    }
    const validated = validateTrustedContact(record.name, record.phone);
    return validated.ok ? validated.contact : null;
  } catch {
    return null;
  }
}

export function saveTrustedContact(contact: TrustedContact): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      TRUSTED_CONTACT_STORAGE_KEY,
      JSON.stringify(contact)
    );
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

export function clearTrustedContact(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(TRUSTED_CONTACT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
