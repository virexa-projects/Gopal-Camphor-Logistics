const PHONE_LIKE_NAME_RE = /^[+\d\s().-]{6,}$/;

/**
 * Checks whether a candidate staff name is blank or looks like a raw phone number.
 */
export function isPhoneLikeStaffName(value?: string | null, phone?: string | null): boolean {
  const trimmed = (value || "").trim();
  if (!trimmed) return true;
  if (PHONE_LIKE_NAME_RE.test(trimmed)) return true;

  const cleanDigits = trimmed.replace(/\D/g, "");
  const phoneDigits = (phone || "").replace(/\D/g, "");
  return Boolean(cleanDigits && phoneDigits && cleanDigits === phoneDigits);
}

/**
 * Returns a clean human-readable staff name, falling back instead of exposing phone numbers.
 */
export function resolveStaffDisplayName(
  name?: string | null,
  phone?: string | null,
  fallback = "Field Marketing"
): string {
  const trimmed = (name || "").trim();
  if (!trimmed || isPhoneLikeStaffName(trimmed, phone)) {
    return fallback;
  }
  return trimmed;
}

/**
 * Extracts the staff member's first name for compact pill headers, falling back safely.
 */
export function resolveStaffFirstName(
  name?: string | null,
  phone?: string | null,
  fallback = "Field Marketing"
): string {
  const clean = resolveStaffDisplayName(name, phone, "");
  if (!clean) return fallback;
  return clean.split(/\s+/)[0] || fallback;
}

/**
 * Extracts the first alphabetic character from the staff's first name (never numeric digits like '9').
 */
export function resolveStaffFirstInitial(
  name?: string | null,
  phone?: string | null,
  fallback = "Marketing person"
): string {
  const clean = resolveStaffDisplayName(name, phone, fallback);
  const alphaMatch = clean.match(/[A-Za-z]/);
  if (alphaMatch?.[0]) return alphaMatch[0].toUpperCase();
  const fallbackAlpha = fallback.match(/[A-Za-z]/);
  return fallbackAlpha?.[0]?.toUpperCase() || "S";
}

