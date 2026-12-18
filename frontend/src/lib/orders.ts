import { APP_CONFIG, resolveApiUrl } from "@/lib/config";
import { roundQty } from "@/lib/quantity";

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
  couponDiscount?: number | undefined;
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
  camphorDiscount?: number;
  otherDiscount?: number;
  totalDiscount?: number;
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

/**
 * Calculates GST strictly on the taxable subtotal AFTER all store & coupon discounts,
 * allocating store discounts to their respective product categories before coupon reductions.
 */
export function computeDiscountedOrderGst(
  lines: GstLineInput[],
  { camphorDiscount = 0, otherDiscount = 0, totalDiscount = 0 }: GstDiscountInput
): number {
  if (!lines || lines.length === 0) return 0;
  const round2 = (n: number) => Math.round(n * 100) / 100;

  let camphorSubtotal = 0;
  let otherSubtotal = 0;
  const parsed = lines.map((line) => {
    const amount = Math.max(0, line.lineTotal ?? (line.unitPrice || 0) * (line.quantity || 0));
    const camphor = isCamphorProductLine(line.name, line.category);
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

  const rawGst = parsed.reduce((sum, item) => {
    const afterStore = item.amount * (item.camphor ? camphorFactor : otherFactor);
    const taxableValue = afterStore * orderLevelFactor;
    return sum + taxableValue * (item.gstRate / 100);
  }, 0);

  return round2(rawGst);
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
  const total = Math.max(0, round2(subtotal - discount + gst));
  return {
    subtotal,
    discount,
    gst,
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
    `Camphor Discount${storeDetails?.camphorDiscount ? ` (${storeDetails.camphorDiscount}%)` : ""}: ${o.camphorDiscount && o.camphorDiscount > 0 ? `-${r(o.camphorDiscount)}` : "₹0.00"}`,
    `Other Product Discount${storeDetails?.otherDiscount ? ` (${storeDetails.otherDiscount}%)` : ""}: ${o.otherDiscount && o.otherDiscount > 0 ? `-${r(o.otherDiscount)}` : "₹0.00"}`,
    `Coupon Discount${o.couponCode ? ` (${o.couponCode})` : ""}: ${t.couponDiscount > 0 ? `-${r(t.couponDiscount)}` : (o.couponCode && t.discount > 0 && !o.camphorDiscount && !o.otherDiscount ? `-${r(t.discount)}` : "₹0.00")}`,
    `GST Tax: ${r(t.gst)}`,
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
  const head = ["Order no", "Date", "Staff", "Store", "Address", "City", "Agency", "Latitude", "Longitude", "Accuracy", "Maps URL", "Product", "Unit", "Qty", "Unit price", "GST %", "Line amount", "Coupon", "Order discount", "Order GST", "Order total", "Remark"];
  const rows = list.flatMap((o) => {
    const t = orderTotals(o);
    return o.lines.map((l) => [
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
      l.gstRate,
      (l.unitPrice * l.quantity).toFixed(2),
      o.couponCode ?? "",
      t.discount.toFixed(2),
      t.gst.toFixed(2),
      t.total.toFixed(2),
      o.remark ?? "",
    ]);
  });
  return [head, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}
