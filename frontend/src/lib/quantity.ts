/**
 * Shared single-decimal quantity utilities for cart inputs, steppers, and totals (Rules 1, 3 & 9).
 * Supports whole numbers and 0.1 increments (e.g. 1, 1.1..1.9, 2, 2.1) while blocking >1 decimal digits (e.g. 3.11).
 */
export function roundQty(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 10) / 10;
}

/**
 * Allows typing unsigned numbers with at most 1 decimal digit (e.g. "1", "1.", "1.1", "2.9", "3.0").
 * Rejects extra digits past the tenth place (e.g. "3.11" -> "3.1").
 */
export function sanitizeDecimalInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, "");
  const firstDot = cleaned.indexOf(".");
  if (firstDot === -1) {
    return cleaned;
  }
  const intPart = cleaned.slice(0, firstDot);
  const fracPart = cleaned.slice(firstDot + 1).replace(/\./g, "").slice(0, 1);
  const prefix = intPart === "" ? "0" : intPart;
  return `${prefix}.${fracPart}`;
}

/**
 * Parses a decimal string into a single-decimal rounded number, or null if empty/incomplete.
 */
export function parseDecimalQty(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === ".") return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) return null;
  return roundQty(num);
}

/**
 * Adds a step delta while avoiding JS binary float drift and respecting [min, max].
 */
export function stepQty(current: number, delta: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, roundQty(current + delta)));
}
