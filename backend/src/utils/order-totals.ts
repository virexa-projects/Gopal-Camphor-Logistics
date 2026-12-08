/**
 * Shared order totals & discount normalization helper (Rule 1, Rule 3, Rule 9).
 * Prevents double-counting store discounts as coupon discounts and keeps
 * API responses, Excel exports, and HTML invoices consistent.
 */
function round2(n: number): number {
  return Math.round(n * 100) / 100;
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
  const gst = order.lines?.length
    ? round2(
        order.lines.reduce(
          (sum, l) => sum + (l.lineTotal ?? l.unitPrice * l.quantity) * (l.gstRate / 100),
          0
        )
      )
    : round2(order.gst || 0);

  const hasItemized = camphor > 0 || other > 0 || coupon > 0;
  const discount = hasItemized
    ? round2(Math.min(subtotal, camphor + other + coupon))
    : round2(Math.min(subtotal, order.discount || 0));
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

