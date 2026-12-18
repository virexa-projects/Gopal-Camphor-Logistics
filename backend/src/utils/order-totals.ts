/**
 * Shared order totals & discount normalization helper (Rule 1, Rule 3, Rule 9).
 * Prevents double-counting store discounts as coupon discounts and keeps
 * API responses, Excel exports, and HTML invoices consistent.
 */
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function isCamphorOrderLine(name?: string, category?: string): boolean {
  if ((category || "").trim().toLowerCase() === "camphor") return true;
  return /camphor|karpooram/i.test(name || "");
}

export interface GstCalculableLine {
  name?: string | undefined;
  category?: string | undefined;
  lineTotal?: number | undefined;
  unitPrice: number;
  quantity: number;
  gstRate: number;
}

/**
 * Computes GST strictly on the discounted subtotal (after Camphor, Other product, and Coupon discounts),
 * preserving category-specific discount allocation before applying each line's GST rate (Rule 1 & Rule 9).
 */
export function computeDiscountedOrderGst(
  lines: GstCalculableLine[],
  camphorDiscount = 0,
  otherDiscount = 0,
  totalDiscount = 0
): number {
  if (!lines || lines.length === 0) return 0;

  let camphorSubtotal = 0;
  let otherSubtotal = 0;
  const computedLines = lines.map((line) => {
    const amount = Math.max(0, line.lineTotal ?? line.unitPrice * line.quantity);
    const camphor = isCamphorOrderLine(line.name, line.category);
    if (camphor) {
      camphorSubtotal += amount;
    } else {
      otherSubtotal += amount;
    }
    return { amount, camphor, gstRate: Math.max(0, line.gstRate || 0) };
  });

  const subtotal = camphorSubtotal + otherSubtotal;
  if (subtotal <= 0) return 0;

  const appliedCamphorDisc = Math.min(camphorSubtotal, Math.max(0, camphorDiscount));
  const appliedOtherDisc = Math.min(otherSubtotal, Math.max(0, otherDiscount));
  const camphorFactor = camphorSubtotal > 0 ? Math.max(0, camphorSubtotal - appliedCamphorDisc) / camphorSubtotal : 1;
  const otherFactor = otherSubtotal > 0 ? Math.max(0, otherSubtotal - appliedOtherDisc) / otherSubtotal : 1;

  const afterStoreTotal = Math.max(0, subtotal - appliedCamphorDisc - appliedOtherDisc);
  const effectiveTotalDiscount = Math.min(subtotal, Math.max(0, totalDiscount));
  const orderLevelDiscount = Math.max(0, effectiveTotalDiscount - appliedCamphorDisc - appliedOtherDisc);
  const orderLevelFactor = afterStoreTotal > 0 ? Math.max(0, afterStoreTotal - orderLevelDiscount) / afterStoreTotal : 0;

  const rawGst = computedLines.reduce((sum, item) => {
    const afterStore = item.amount * (item.camphor ? camphorFactor : otherFactor);
    const taxableValue = afterStore * orderLevelFactor;
    return sum + taxableValue * (item.gstRate / 100);
  }, 0);

  return round2(rawGst);
}

export interface NormalizableOrder {
  subtotal?: number | undefined;
  discount?: number | undefined;
  camphorDiscount?: number | undefined;
  otherDiscount?: number | undefined;
  couponDiscount?: number | undefined;
  couponCode?: string | undefined;
  gst?: number | undefined;
  total?: number | undefined;
  lines?: Array<{
    name?: string | undefined;
    category?: string | undefined;
    lineTotal?: number | undefined;
    unitPrice: number;
    quantity: number;
    gstRate: number;
  }> | undefined;
}

export function normalizeOrderDiscounts<T extends NormalizableOrder>(order: T): T {
  const camphor = round2(order.camphorDiscount || 0);
  const other = round2(order.otherDiscount || 0);
  let coupon = round2(order.couponDiscount || 0);
  const storeDiscountSum = round2(camphor + other);

  // Repair orders affected by the prior bug where store discount was copied into couponDiscount
  if (!order.couponCode && storeDiscountSum > 0 && Math.abs(coupon - storeDiscountSum) < 0.01) {
    coupon = 0;
  }

  const subtotal = order.lines?.length
    ? round2(order.lines.reduce((sum, l) => sum + (l.lineTotal ?? l.unitPrice * l.quantity), 0))
    : round2(order.subtotal || 0);

  const hasItemized = camphor > 0 || other > 0 || coupon > 0;
  const discount = hasItemized
    ? round2(Math.min(subtotal, camphor + other + coupon))
    : round2(Math.min(subtotal, order.discount || 0));

  const gst = order.lines?.length
    ? computeDiscountedOrderGst(order.lines, camphor, other, discount)
    : round2(order.gst || 0);

  const total = Math.max(0, round2(subtotal - discount + gst));

  return {
    ...order,
    camphorDiscount: camphor,
    otherDiscount: other,
    couponDiscount: coupon,
    discount,
    subtotal,
    gst,
    total,
  };
}

