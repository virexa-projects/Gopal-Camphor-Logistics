/**
 * Shared order totals & discount normalization helper (Rule 1, Rule 3, Rule 9).
 * Prevents double-counting store discounts as coupon discounts and keeps
 * API responses, Excel exports, and HTML invoices consistent.
 */
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export interface OrderRoundOffResult {
  exactTotal: number;
  roundOff: number;
  total: number;
}

/**
 * Rounds an exact order total (taxable subtotal + GST) to the nearest whole rupee
 * and returns the signed round-off delta (e.g. 509.67 -> total 510, roundOff +0.33).
 */
export function applyOrderRoundOff(exactTotal: number): OrderRoundOffResult {
  const preRound = Math.max(0, round2(exactTotal));
  const total = Math.round(preRound);
  const roundOff = round2(total - preRound);
  return { exactTotal: preRound, roundOff, total };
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

export function splitCgstSgst(totalGst: number): { cgst: number; sgst: number } {
  const gst = Math.max(0, round2(totalGst));
  const cgst = round2(gst / 2);
  const sgst = round2(gst - cgst);
  return { cgst, sgst };
}

export interface OrderLineBreakdown {
  amount: number;
  discountRate: number;
  discount: number;
  taxableAmount: number;
  gstRate: number;
  cgstRate: number;
  sgstRate: number;
  gstAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  netTotal: number;
}

/**
 * Allocates store category discounts and order/coupon discounts across individual lines
 * so tables and Excel sheets can show per-line Discount, CGST, SGST, and totals consistently.
 */
export function computeOrderLineBreakdowns(
  lines: GstCalculableLine[],
  camphorDiscount = 0,
  otherDiscount = 0,
  totalDiscount = 0
): OrderLineBreakdown[] {
  if (!lines || lines.length === 0) return [];

  let camphorSubtotal = 0;
  let otherSubtotal = 0;
  const parsed = lines.map((line) => {
    const amount = Math.max(0, round2(line.lineTotal ?? line.unitPrice * line.quantity));
    const camphor = isCamphorOrderLine(line.name, line.category);
    if (camphor) {
      camphorSubtotal += amount;
    } else {
      otherSubtotal += amount;
    }
    return { amount, camphor, gstRate: Math.max(0, line.gstRate || 0) };
  });

  const subtotal = camphorSubtotal + otherSubtotal;
  const appliedCamphorDisc = Math.min(camphorSubtotal, Math.max(0, camphorDiscount));
  const appliedOtherDisc = Math.min(otherSubtotal, Math.max(0, otherDiscount));
  const camphorFactor = camphorSubtotal > 0 ? Math.max(0, camphorSubtotal - appliedCamphorDisc) / camphorSubtotal : 1;
  const otherFactor = otherSubtotal > 0 ? Math.max(0, otherSubtotal - appliedOtherDisc) / otherSubtotal : 1;

  const afterStoreTotal = Math.max(0, subtotal - appliedCamphorDisc - appliedOtherDisc);
  const effectiveTotalDiscount = Math.min(subtotal, Math.max(0, totalDiscount));
  const orderLevelDiscount = Math.max(0, effectiveTotalDiscount - appliedCamphorDisc - appliedOtherDisc);
  const orderLevelFactor = afterStoreTotal > 0 ? Math.max(0, afterStoreTotal - orderLevelDiscount) / afterStoreTotal : 0;

  return parsed.map((item) => {
    const taxableRaw = item.amount * (item.camphor ? camphorFactor : otherFactor) * orderLevelFactor;
    const discount = subtotal > 0 ? Math.max(0, round2(item.amount - taxableRaw)) : 0;
    const discountRate = item.amount > 0 && discount > 0 ? round2((discount / item.amount) * 100) : 0;
    const taxableAmount = Math.max(0, round2(item.amount - discount));
    const gstAmount = round2(taxableRaw * (item.gstRate / 100));
    const { cgst: cgstAmount, sgst: sgstAmount } = splitCgstSgst(gstAmount);
    const halfRate = round2(item.gstRate / 2);

    return {
      amount: item.amount,
      discountRate,
      discount,
      taxableAmount,
      gstRate: item.gstRate,
      cgstRate: halfRate,
      sgstRate: halfRate,
      gstAmount,
      cgstAmount,
      sgstAmount,
      netTotal: round2(taxableAmount + gstAmount),
    };
  });
}

export interface OrderGstSlab {
  gstRate: number;
  cgstRate: number;
  sgstRate: number;
  taxableAmount: number;
  totalGst: number;
  cgstAmount: number;
  sgstAmount: number;
}

/**
 * Dynamically groups order lines by their active GST slab (e.g. 5%, 12%, 18%, or any future slab)
 * and computes post-discount taxable subtotal, CGST, and SGST per slab reconciling to total GST.
 */
export function computeOrderGstSlabs(
  lines: GstCalculableLine[],
  camphorDiscount = 0,
  otherDiscount = 0,
  totalDiscount = 0
): OrderGstSlab[] {
  if (!lines || lines.length === 0) return [];

  let camphorSubtotal = 0;
  let otherSubtotal = 0;
  const parsed = lines.map((line) => {
    const amount = Math.max(0, line.lineTotal ?? line.unitPrice * line.quantity);
    const camphor = isCamphorOrderLine(line.name, line.category);
    if (camphor) camphorSubtotal += amount;
    else otherSubtotal += amount;
    return { amount, camphor, gstRate: Math.max(0, Number(line.gstRate) || 0) };
  });

  const subtotal = camphorSubtotal + otherSubtotal;
  if (subtotal <= 0) return [];

  const appliedCamphorDisc = Math.min(camphorSubtotal, Math.max(0, camphorDiscount));
  const appliedOtherDisc = Math.min(otherSubtotal, Math.max(0, otherDiscount));
  const camphorFactor = camphorSubtotal > 0 ? Math.max(0, camphorSubtotal - appliedCamphorDisc) / camphorSubtotal : 1;
  const otherFactor = otherSubtotal > 0 ? Math.max(0, otherSubtotal - appliedOtherDisc) / otherSubtotal : 1;

  const afterStoreTotal = Math.max(0, subtotal - appliedCamphorDisc - appliedOtherDisc);
  const effectiveTotalDiscount = Math.min(subtotal, Math.max(0, totalDiscount));
  const orderLevelDiscount = Math.max(0, effectiveTotalDiscount - appliedCamphorDisc - appliedOtherDisc);
  const orderLevelFactor = afterStoreTotal > 0 ? Math.max(0, afterStoreTotal - orderLevelDiscount) / afterStoreTotal : 0;

  const slabMap = new Map<number, { taxableRaw: number; gstRaw: number }>();

  for (const item of parsed) {
    if (item.gstRate <= 0 || item.amount <= 0) continue;
    const taxableRaw = item.amount * (item.camphor ? camphorFactor : otherFactor) * orderLevelFactor;
    const gstRaw = taxableRaw * (item.gstRate / 100);

    const current = slabMap.get(item.gstRate) ?? { taxableRaw: 0, gstRaw: 0 };
    current.taxableRaw += taxableRaw;
    current.gstRaw += gstRaw;
    slabMap.set(item.gstRate, current);
  }

  if (slabMap.size === 0) return [];

  // Tally-style tax split: CGST and SGST are each computed separately at half the slab
  // rate on the slab's taxable value and rounded on their own, so they are always equal
  // (e.g. 9% of 336.14 = 30.25 for both). Total GST for the slab is simply CGST + SGST.
  // Previously the combined 18% was rounded first and then halved, which produced
  // 1-paisa mismatches like CGST 30.26 / SGST 30.25.
  return Array.from(slabMap.entries())
    .sort(([a], [b]) => a - b)
    .map(([gstRate, data]) => {
      const halfRate = gstRate / 2;
      const half = round2(data.taxableRaw * (halfRate / 100));
      return {
        gstRate,
        cgstRate: round2(halfRate),
        sgstRate: round2(halfRate),
        taxableAmount: round2(data.taxableRaw),
        totalGst: round2(half * 2),
        cgstAmount: half,
        sgstAmount: half,
      };
    });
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
  // Total GST is defined as the sum of the per-slab CGST + SGST (each rounded on its own),
  // so the order total, round off, invoice, Excel and drawer always agree to the paisa.
  const slabs = computeOrderGstSlabs(lines, camphorDiscount, otherDiscount, totalDiscount);
  return round2(slabs.reduce((sum, s) => sum + s.totalGst, 0));
}

export interface NormalizableOrder {
  subtotal?: number | undefined;
  discount?: number | undefined;
  camphorDiscount?: number | undefined;
  otherDiscount?: number | undefined;
  camphorDiscountRate?: number | undefined;
  otherDiscountRate?: number | undefined;
  couponDiscount?: number | undefined;
  couponCode?: string | undefined;
  gst?: number | undefined;
  roundOff?: number | undefined;
  total?: number | undefined;
  discountDetails?: {
    camphorDiscountRate?: number | undefined;
    otherDiscountRate?: number | undefined;
  } | undefined;
  lines?: Array<{
    name?: string | undefined;
    category?: string | undefined;
    lineTotal?: number | undefined;
    unitPrice: number;
    quantity: number;
    gstRate: number;
  }> | undefined;
}

/**
 * Resolves the effective category discount percentages for an order:
 * uses the snapshotted order rate first, derives from saved discount amounts for historical orders
 * (preventing mutable store master edits from rewriting past order rates), and only falls back
 * to live store defaults when no discount was applied.
 */
export function resolveOrderDiscountRates(
  order: NormalizableOrder,
  storeFallback?: { camphorDiscount?: number | undefined; otherDiscount?: number | undefined } | null
): { camphorDiscountRate: number; otherDiscountRate: number } {
  const camphorDisc = round2(order.camphorDiscount || 0);
  const otherDisc = round2(order.otherDiscount || 0);
  let camphorSubtotal = 0;
  let otherSubtotal = 0;

  for (const line of order.lines || []) {
    const lineAmt = line.lineTotal ?? line.unitPrice * line.quantity;
    if (isCamphorOrderLine(line.name, line.category)) camphorSubtotal += lineAmt;
    else otherSubtotal += lineAmt;
  }

  const storedCamphorRate = order.camphorDiscountRate ?? order.discountDetails?.camphorDiscountRate;
  const storedOtherRate = order.otherDiscountRate ?? order.discountDetails?.otherDiscountRate;

  let camphorDiscountRate =
    typeof storedCamphorRate === "number" && Number.isFinite(storedCamphorRate) ? round2(storedCamphorRate) : undefined;
  if (camphorDiscountRate === undefined) {
    camphorDiscountRate =
      camphorDisc > 0 && camphorSubtotal > 0
        ? round2((camphorDisc / camphorSubtotal) * 100)
        : Math.max(0, round2(Number(storeFallback?.camphorDiscount) || 0));
  }

  let otherDiscountRate =
    typeof storedOtherRate === "number" && Number.isFinite(storedOtherRate) ? round2(storedOtherRate) : undefined;
  if (otherDiscountRate === undefined) {
    otherDiscountRate =
      otherDisc > 0 && otherSubtotal > 0
        ? round2((otherDisc / otherSubtotal) * 100)
        : Math.max(0, round2(Number(storeFallback?.otherDiscount) || 0));
  }

  return { camphorDiscountRate, otherDiscountRate };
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
  const { cgst, sgst } = splitCgstSgst(gst);
  const gstSlabs = order.lines?.length
    ? computeOrderGstSlabs(order.lines, camphor, other, discount)
    : [];

  const rawTotal = Math.max(0, round2(subtotal - discount + gst));
  const { roundOff, total } = applyOrderRoundOff(rawTotal);
  const { camphorDiscountRate, otherDiscountRate } = resolveOrderDiscountRates(order);
  const resolvedCamphorRate =
    typeof (order.camphorDiscountRate ?? order.discountDetails?.camphorDiscountRate) === "number" ||
    camphorDiscountRate > 0
      ? camphorDiscountRate
      : undefined;
  const resolvedOtherRate =
    typeof (order.otherDiscountRate ?? order.discountDetails?.otherDiscountRate) === "number" ||
    otherDiscountRate > 0
      ? otherDiscountRate
      : undefined;

  return {
    ...order,
    camphorDiscount: camphor,
    otherDiscount: other,
    ...(resolvedCamphorRate !== undefined ? { camphorDiscountRate: resolvedCamphorRate } : {}),
    ...(resolvedOtherRate !== undefined ? { otherDiscountRate: resolvedOtherRate } : {}),
    couponDiscount: coupon,
    discount,
    subtotal,
    gst,
    cgst,
    sgst,
    gstSlabs,
    roundOff,
    total,
  };
}

