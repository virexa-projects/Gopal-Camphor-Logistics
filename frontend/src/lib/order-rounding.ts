export interface OrderRoundOffResult {
  exactTotal: number;
  roundOff: number;
  total: number;
}

/**
 * Rounds an exact pre-round order total (taxable subtotal + GST) to the nearest whole rupee
 * and returns the signed round-off delta (e.g. 509.67 -> total 510, roundOff +0.33).
 */
export function applyOrderRoundOff(exactTotal: number): OrderRoundOffResult {
  const round2 = (n: number) => Math.round(n * 100) / 100;
  const preRound = Math.max(0, round2(exactTotal));
  const total = Math.round(preRound);
  const roundOff = round2(total - preRound);
  return { exactTotal: preRound, roundOff, total };
}

/**
 * Formats signed round-off rupee adjustments (+₹0.33, −₹0.25, or ₹0.00).
 */
export function formatSignedRupees(amount: number, asciiMinus = false): string {
  const absFormatted = `₹${Math.abs(amount).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
  if (amount > 0) return `+${absFormatted}`;
  if (amount < 0) return `${asciiMinus ? "-" : "−"}${absFormatted}`;
  return absFormatted;
}

