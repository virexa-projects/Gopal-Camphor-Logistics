import { APP_CONFIG } from "@/lib/config";

export type OrderLine = {
  productId: string;
  code?: string | undefined;
  name: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  gstRate: number;
};

export type Order = {
  id: string;
  number: string;
  staffId: string;
  staffName: string;
  createdAt: string;
  date: string; // YYYY-MM-DD local
  storeId: string;
  storeName: string;
  area: string;
  city: string;
  agency: string;
  visitLocation?: string | undefined;
  latitude?: number | undefined;
  longitude?: number | undefined;
  accuracy?: number | undefined;
  mapsUrl?: string | undefined;
  lines: OrderLine[];
  couponCode?: string | undefined;
  couponTitle?: string | undefined;
  discount: number;
  remark?: string | undefined;
};

/** Next order number after the highest existing one, e.g. GK-0001. */
export function nextOrderNumber(orders: Pick<Order, "number">[]) {
  const max = orders.reduce((m, o) => Math.max(m, Number(o.number.replace(/\D/g, "")) || 0), 0);
  return `GK-${String(max + 1).padStart(4, "0")}`;
}

/** Totals from stored line prices. Discount is capped at the subtotal and taken off before GST. */
export function orderTotals(order: Pick<Order, "lines" | "discount">) {
  const subtotal = order.lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const gst = order.lines.reduce((s, l) => s + l.unitPrice * l.quantity * (l.gstRate / 100), 0);
  const discount = Math.min(Math.max(order.discount, 0), subtotal);
  const gstAfter = subtotal > 0 ? gst * (1 - discount / subtotal) : 0;
  return { subtotal, discount, gst: gstAfter, total: subtotal - discount + gstAfter, items: order.lines.reduce((s, l) => s + l.quantity, 0) };
}

export type OrderFilters = { query?: string; store?: string; city?: string; staffId?: string; from?: string; to?: string };

export function filterOrders(list: Order[], f: OrderFilters) {
  const q = (f.query ?? "").trim().toLowerCase();
  return list.filter((o) => {
    if (f.store && f.store !== "All" && o.storeName !== f.store) return false;
    if (f.city && f.city !== "All" && o.city !== f.city) return false;
    if (f.staffId && f.staffId !== "All" && o.staffId !== f.staffId) return false;
    if (f.from && o.date < f.from) return false;
    if (f.to && o.date > f.to) return false;
    if (q) {
      const hay = [o.number, o.storeName, o.area, o.staffName, o.remark ?? "", ...o.lines.map((l) => l.name)].join(" ").toLowerCase();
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

export function orderWhatsappText(o: Order) {
  const t = orderTotals(o);
  const r = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const gpsLine =
    o.latitude && o.longitude
      ? `📍 GPS Visit: ${o.latitude.toFixed(6)}°, ${o.longitude.toFixed(6)}°${o.accuracy ? ` (±${o.accuracy}m)` : ""}\n🗺️ Map: ${o.mapsUrl || `https://www.google.com/maps?q=${o.latitude},${o.longitude}`}`
      : `Visit location: ${o.visitLocation || "Not captured"}`;

  return [
    `Gopal Karpooram · order ${o.number}`,
    `Store: ${o.storeName} · ${o.area}, ${o.city}`,
    `Agency: ${o.agency}`,
    `Taken by: ${o.staffName}`,
    gpsLine,
    "",
    ...o.lines.map((l) => `${l.name} × ${l.quantity} — ${r(l.unitPrice * l.quantity)}`),
    "",
    `Subtotal: ${r(t.subtotal)}`,
    ...(o.couponCode ? [`Coupon ${o.couponCode}${o.couponTitle ? ` (${o.couponTitle})` : ""}: -${r(t.discount)}`] : []),
    `GST: ${r(t.gst)}`,
    `Total: ${r(t.total)}`,
    ...(o.remark ? ["", `Remark: ${o.remark}`] : []),
    "",
    `📄 Download Sales Invoice:`,
    `${APP_CONFIG.publicAppUrl || (typeof window !== "undefined" && window.location.hostname === "localhost" ? `${window.location.protocol}//127.0.0.1:${window.location.port}` : typeof window !== "undefined" ? window.location.origin : "")}/api/orders/${o.number}/invoice`,
  ].join("\n");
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
