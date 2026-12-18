import { APP_CONFIG, resolveApiUrl } from "@/lib/config";
import { roundQty } from "@/lib/quantity";
import { applyOrderRoundOff, formatSignedRupees } from "@/lib/order-rounding";
export { applyOrderRoundOff, formatSignedRupees };

export type OrderLine = {
  productId: string;
  code?: string | undefined;
  productNo?: string | undefined;
  name: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  gstRate: number;
  specification?: string | undefined;
};

export type Order = {
  id: string;
  number: string;
  shareToken?: string | undefined;
  staffId: string;
  staffName: string;
  createdAt: string;
  date: string; // YYYY-MM-DD local
  storeId: string;
  storeName: string;
  state?: string | undefined;
  district?: string | undefined;
  area: string;
  city: string;
  agency: string;
  orderType?: "order" | "visit" | undefined;
  visitLocation?: string | undefined;
  latitude?: number | undefined;
  longitude?: number | undefined;
  accuracy?: number | undefined;
  mapsUrl?: string | undefined;
  lines: OrderLine[];
  couponCode?: string | undefined;
  couponTitle?: string | undefined;
  discount: number;
  camphorDiscount?: number | undefined;
  otherDiscount?: number | undefined;
  camphorDiscountRate?: number | undefined;
  otherDiscountRate?: number | undefined;
  couponDiscount?: number | undefined;
  roundOff?: number | undefined;
  remark?: string | undefined;
  status?: "pending" | "approved" | "rejected" | "submitted" | "processing" | "completed" | "cancelled" | undefined;
  approvedBy?: string | undefined;
  approvedAt?: string | undefined;
  rejectionReason?: string | undefined;
};

/** Formats a YYYY-MM-DD date string to localized Indian date (e.g. Mon, 24 Oct, 2026). */
export function formatOrderDate(date: string) {
  if (!date) return "";
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return date;
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Returns true when this record logs a Store Visit without ordered products. */
export function isStoreVisitOrder(order: Pick<Order, "orderType" | "lines">): boolean {
  return order.orderType === "visit" || order.lines.length === 0;
}

/** Next order number after the highest existing one, e.g. GK-0001. */
export function nextOrderNumber(orders: Pick<Order, "number">[]) {
  const max = orders.reduce((m, o) => Math.max(m, Number(o.number.replace(/\D/g, "")) || 0), 0);
  return `GK-${String(max + 1).padStart(4, "0")}`;
}

export interface GstDiscountInput {
  camphorDiscount?: number | undefined;
  otherDiscount?: number | undefined;
  totalDiscount?: number | undefined;
}

export interface GstLineInput {
  name?: string | undefined;
  category?: string | undefined;
  lineTotal?: number | undefined;
  unitPrice?: number | undefined;
  quantity?: number | undefined;
  gstRate?: number | undefined;
}

export function isCamphorProductLine(name?: string, category?: string): boolean {
  if ((category || "").trim().toLowerCase() === "camphor") return true;
  return /camphor|karpooram/i.test(name || "");
}

export function splitCgstSgst(totalGst: number): { cgst: number; sgst: number } {
  const round2 = (n: number) => Math.round(n * 100) / 100;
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
 * Computes per-line Discount, Taxable Value, CGST, SGST, and Net Total matching order-level discount allocation.
 */
export function computeOrderLineBreakdowns(
  lines: GstLineInput[],
  { camphorDiscount = 0, otherDiscount = 0, totalDiscount = 0 }: GstDiscountInput
): OrderLineBreakdown[] {
  if (!lines || lines.length === 0) return [];
  const round2 = (n: number) => Math.round(n * 100) / 100;

  let camphorSubtotal = 0;
  let otherSubtotal = 0;
  const parsed = lines.map((line) => {
    const amount = Math.max(0, round2(line.lineTotal ?? (line.unitPrice || 0) * (line.quantity || 0)));
    const camphor = isCamphorProductLine(line.name, line.category);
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
 * and computes post-discount taxable subtotal, CGST, and SGST per slab reconciling to order GST.
 */
export function computeOrderGstSlabs(
  lines: GstLineInput[],
  { camphorDiscount = 0, otherDiscount = 0, totalDiscount = 0 }: GstDiscountInput
): OrderGstSlab[] {
  if (!lines || lines.length === 0) return [];
  const round2 = (n: number) => Math.round(n * 100) / 100;

  let camphorSubtotal = 0;
  let otherSubtotal = 0;
  const parsed = lines.map((line) => {
    const amount = Math.max(0, line.lineTotal ?? (line.unitPrice || 0) * (line.quantity || 0));
    const camphor = isCamphorProductLine(line.name, line.category);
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
 * Calculates GST strictly on the taxable subtotal AFTER all store & coupon discounts,
 * allocating store discounts to their respective product categories before coupon reductions.
 */
export function computeDiscountedOrderGst(
  lines: GstLineInput[],
  { camphorDiscount = 0, otherDiscount = 0, totalDiscount = 0 }: GstDiscountInput
): number {
  const round2 = (n: number) => Math.round(n * 100) / 100;
  // Total GST is defined as the sum of the per-slab CGST + SGST (each rounded on its own),
  // so the order total, round off, invoice, Excel and drawer always agree to the paisa.
  const slabs = computeOrderGstSlabs(lines, { camphorDiscount, otherDiscount, totalDiscount });
  return round2(slabs.reduce((sum, s) => sum + s.totalGst, 0));
}

/**
 * Resolves the effective category discount percentages for an order:
 * prefers the snapshot rate saved on the order, derives from saved discount amounts for older
 * records so subsequent store edits never alter past order labels, and falls back to live store
 * rates only when no category discount was applied.
 */
export function resolveOrderDiscountRates(
  order: Pick<Order, "lines"> &
    Partial<Pick<Order, "camphorDiscount" | "otherDiscount" | "camphorDiscountRate" | "otherDiscountRate">>,
  storeDetails?: { camphorDiscount?: number | undefined; otherDiscount?: number | undefined } | null
): { camphorDiscountRate: number; otherDiscountRate: number } {
  const round2 = (n: number) => Math.round(n * 100) / 100;
  const camphorDisc = round2(order.camphorDiscount || 0);
  const otherDisc = round2(order.otherDiscount || 0);
  let camphorSubtotal = 0;
  let otherSubtotal = 0;

  for (const line of order.lines) {
    const lineAmt = line.unitPrice * line.quantity;
    if (isCamphorProductLine(line.name, (line as GstLineInput).category)) {
      camphorSubtotal += lineAmt;
    } else {
      otherSubtotal += lineAmt;
    }
  }

  let camphorDiscountRate =
    typeof order.camphorDiscountRate === "number" && Number.isFinite(order.camphorDiscountRate)
      ? round2(order.camphorDiscountRate)
      : undefined;
  if (camphorDiscountRate === undefined) {
    camphorDiscountRate =
      camphorDisc > 0 && camphorSubtotal > 0
        ? round2((camphorDisc / camphorSubtotal) * 100)
        : Math.max(0, round2(Number(storeDetails?.camphorDiscount) || 0));
  }

  let otherDiscountRate =
    typeof order.otherDiscountRate === "number" && Number.isFinite(order.otherDiscountRate)
      ? round2(order.otherDiscountRate)
      : undefined;
  if (otherDiscountRate === undefined) {
    otherDiscountRate =
      otherDisc > 0 && otherSubtotal > 0
        ? round2((otherDisc / otherSubtotal) * 100)
        : Math.max(0, round2(Number(storeDetails?.otherDiscount) || 0));
  }

  return { camphorDiscountRate, otherDiscountRate };
}

/** Totals from stored line prices with GST applied strictly on the discounted subtotal. */
export function orderTotals(
  order: Pick<Order, "lines" | "discount"> &
    Partial<Pick<Order, "camphorDiscount" | "otherDiscount" | "couponDiscount" | "couponCode">>
) {
  const round2 = (n: number) => Math.round(n * 100) / 100;
  const subtotal = round2(order.lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0));
  const camphor = round2(order.camphorDiscount || 0);
  const other = round2(order.otherDiscount || 0);
  let coupon = round2(order.couponDiscount || 0);
  const storeDiscountSum = round2(camphor + other);

  // Guard against orders saved prior to backend fix where store discount was copied into couponDiscount
  if (!order.couponCode && storeDiscountSum > 0 && Math.abs(coupon - storeDiscountSum) < 0.01) {
    coupon = 0;
  }

  const effectiveDiscount =
    camphor > 0 || other > 0 || coupon > 0 ? camphor + other + coupon : order.discount || 0;
  const discount = round2(Math.min(Math.max(effectiveDiscount, 0), subtotal));
  const gst = computeDiscountedOrderGst(order.lines, {
    camphorDiscount: camphor,
    otherDiscount: other,
    totalDiscount: discount,
  });
  const gstSlabs = computeOrderGstSlabs(order.lines, {
    camphorDiscount: camphor,
    otherDiscount: other,
    totalDiscount: discount,
  });
  const { cgst, sgst } = splitCgstSgst(gst);
  const { roundOff, total } = applyOrderRoundOff(subtotal - discount + gst);
  return {
    subtotal,
    discount,
    gst,
    cgst,
    sgst,
    gstSlabs,
    roundOff,
    total,
    items: roundQty(order.lines.reduce((s, l) => s + l.quantity, 0)),
    camphorDiscount: camphor,
    otherDiscount: other,
    couponDiscount: coupon,
  };
}

export type OrderFilters = {
  query?: string;
  store?: string;
  city?: string;
  staffId?: string;
  status?: string;
  from?: string;
  to?: string;
};

export function filterOrders(list: Order[], f: OrderFilters) {
  const q = (f.query ?? "").trim().toLowerCase();
  return list.filter((o) => {
    if (f.store && f.store !== "All" && o.storeName !== f.store) return false;
    if (f.city && f.city !== "All" && o.city !== f.city) return false;
    if (f.staffId && f.staffId !== "All" && o.staffId !== f.staffId) return false;
    if (f.status && f.status !== "All") {
      const currentStatus = o.status || "pending";
      if (currentStatus !== f.status) return false;
    }
    if (f.from && o.date < f.from) return false;
    if (f.to && o.date > f.to) return false;
    if (q) {
      const hay = [
        o.number,
        o.storeName,
        o.area,
        o.staffName,
        o.status || "pending",
        o.rejectionReason ?? "",
        o.remark ?? "",
        isStoreVisitOrder(o) ? "store visited no order visit" : "",
        ...o.lines.map((l) => l.name),
      ].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function groupOrdersByDay(list: Order[]) {
  const map = new Map<string, Order[]>();
  for (const o of list) map.set(o.date, [...(map.get(o.date) ?? []), o]);
  return [...map.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, items]) => ({ date, items: items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) }));
}

export function orderWhatsappText(
  o: Order,
  storeDetails?: {
    state?: string | undefined;
    district?: string | undefined;
    camphorDiscount?: number | undefined;
    otherDiscount?: number | undefined;
  }
) {
  const t = orderTotals(o);
  const r = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const origin =
    APP_CONFIG.publicAppUrl ||
    (typeof window !== "undefined" && window.location.hostname === "localhost"
      ? `${window.location.protocol}//127.0.0.1${window.location.port ? `:${window.location.port}` : ""}`
      : typeof window !== "undefined"
      ? window.location.origin
      : "");

  const tokenQuery = o.shareToken ? `?token=${encodeURIComponent(o.shareToken)}` : "";
  const excelUrl = resolveApiUrl(`/api/orders/${o.number}/excel${tokenQuery}`, APP_CONFIG.apiUrl || origin);
  const locationUrl =
    o.mapsUrl ||
    (o.latitude && o.longitude ? `https://www.google.com/maps?q=${o.latitude},${o.longitude}` : "");

  const storeLocationParts = [
    storeDetails?.state,
    storeDetails?.district,
    o.city,
    o.area,
  ].filter(Boolean);

  const { camphorDiscountRate, otherDiscountRate } = resolveOrderDiscountRates(o, storeDetails);

  const lines = [
    `*GOPAL KARPOORAM — SALES ORDER CONFIRMATION*`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `📦 *Order No:* ${o.number}`,
    `🏪 *Store:* ${o.storeName} (${storeLocationParts.join(", ")})`,
    `🏷️ *Price Category:* ${o.agency}`,
    `👤 *Taken by:* ${o.staffName}`,
    "",
    locationUrl
      ? `📍 *Verified Store Visit GPS Proof:*\n${locationUrl}`
      : `📍 *Visit Location:*\n${o.visitLocation || "Recorded"}`,
    "",
    `📊 *Download Order Details (Excel Sheet):*\n${excelUrl}`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `*ITEMS ORDERED:*`,
    ...o.lines.map((l) => `• ${l.name} × ${l.quantity} — ${r(l.unitPrice * l.quantity)}`),
    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `Subtotal: ${r(t.subtotal)}`,
    `Camphor Discount${camphorDiscountRate > 0 ? ` (${camphorDiscountRate}%)` : ""}: ${o.camphorDiscount && o.camphorDiscount > 0 ? `-${r(o.camphorDiscount)}` : "₹0.00"}`,
    `Other Product Discount${otherDiscountRate > 0 ? ` (${otherDiscountRate}%)` : ""}: ${o.otherDiscount && o.otherDiscount > 0 ? `-${r(o.otherDiscount)}` : "₹0.00"}`,
    `Coupon Discount${o.couponCode ? ` (${o.couponCode})` : ""}: ${t.couponDiscount > 0 ? `-${r(t.couponDiscount)}` : (o.couponCode && t.discount > 0 && !o.camphorDiscount && !o.otherDiscount ? `-${r(t.discount)}` : "₹0.00")}`,
    `Taxable Subtotal: ${r(Math.max(0, t.subtotal - t.discount))}`,
    ...(t.gstSlabs.length > 0
      ? t.gstSlabs.flatMap((slab) => [
          `${slab.gstRate}% CGST (${slab.cgstRate}%): ${r(slab.cgstAmount)}`,
          `${slab.gstRate}% SGST (${slab.sgstRate}%): ${r(slab.sgstAmount)}`,
        ])
      : [`CGST Tax: ${r(t.cgst)}`, `SGST Tax: ${r(t.sgst)}`]),
    `Round Off: ${formatSignedRupees(t.roundOff, true)}`,
    `*TOTAL AMOUNT: ${r(t.total)}*`,
    ...(o.remark?.trim() ? ["", `*Remark:* ${o.remark.trim()}`] : []),
    "",
    `_Tap to download order details (Excel sheet):_`,
    excelUrl,
  ];

  return lines.join("\n");
}


const csvCell = (v: string | number) => {
  const t = String(v);
  return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

/** One CSV row per product line; order details repeat so the file filters cleanly in Excel. */
export function ordersToCsv(list: Order[]) {
  const head = ["Order no", "Date", "Staff", "Store", "Address", "City", "Agency", "Latitude", "Longitude", "Accuracy", "Maps URL", "Product", "Unit", "Qty", "Unit price", "Discount %", "Discount", "CGST %", "CGST", "SGST %", "SGST", "Line amount", "Coupon", "Order discount", "Order CGST", "Order SGST", "Order GST", "Round off", "Order total", "Remark"];
  const rows = list.flatMap((o) => {
    const t = orderTotals(o);
    const breakdowns = computeOrderLineBreakdowns(o.lines, {
      camphorDiscount: t.camphorDiscount,
      otherDiscount: t.otherDiscount,
      totalDiscount: t.discount,
    });
    return o.lines.map((l, idx) => {
      const b = breakdowns[idx];
      return [
        o.number,
        o.date,
        o.staffName,
        o.storeName,
        o.area,
        o.city,
        o.agency,
        o.latitude ?? "",
        o.longitude ?? "",
        o.accuracy ? `±${o.accuracy}m` : "",
        o.mapsUrl ?? "",
        l.name,
        l.unit,
        l.quantity,
        l.unitPrice.toFixed(2),
        b?.discountRate ?? 0,
        (b?.discount ?? 0).toFixed(2),
        b?.cgstRate ?? l.gstRate / 2,
        (b?.cgstAmount ?? 0).toFixed(2),
        b?.sgstRate ?? l.gstRate / 2,
        (b?.sgstAmount ?? 0).toFixed(2),
        (l.unitPrice * l.quantity).toFixed(2),
        o.couponCode ?? "",
        t.discount.toFixed(2),
        t.cgst.toFixed(2),
        t.sgst.toFixed(2),
        t.gst.toFixed(2),
        t.roundOff.toFixed(2),
        t.total.toFixed(2),
        o.remark ?? "",
      ];
    });
  });
  return [head, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}
