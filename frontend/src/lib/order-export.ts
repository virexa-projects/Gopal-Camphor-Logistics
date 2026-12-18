import type { Order } from "@/lib/orders";
import { isStoreVisitOrder, orderTotals } from "@/lib/orders";

/**
 * Generates and triggers download of Excel-compatible CSV for one or more orders (Rule 1 & Rule 9).
 */
export function downloadOrdersCsv(orders: Order[], filename = "orders.csv"): void {
  if (!orders || orders.length === 0) return;

  const rows: string[][] = [
    [
      "Order Number",
      "Date",
      "Status",
      "Staff Name",
      "Store Name",
      "City",
      "Agency",
      "Address",
      "Visit Location",
      "Latitude",
      "Longitude",
      "Product Name",
      "Product Code",
      "Product No",
      "Specification",
      "Unit",
      "Quantity",
      "Rate (INR)",
      "GST Rate (%)",
      "Line Total (INR)",
      "Order Subtotal (INR)",
      "Coupon Code",
      "Discount (INR)",
      "Order GST (INR)",
      "Grand Total (INR)",
      "Remark",
    ],
  ];

  for (const o of orders) {
    const t = orderTotals(o);
    if (isStoreVisitOrder(o)) {
      rows.push([
        o.number,
        o.date,
        o.status || "completed",
        o.staffName,
        o.storeName,
        o.city,
        o.agency,
        o.area || "",
        o.visitLocation || "",
        o.latitude ? String(o.latitude) : "",
        o.longitude ? String(o.longitude) : "",
        "STORE VISIT (No Order)",
        "—",
        "—",
        "—",
        "—",
        "0",
        "0",
        "0",
        "0",
        "0",
        "",
        "0",
        "0",
        "0",
        o.remark || "Store visited",
      ]);
      continue;
    }

    for (const l of o.lines) {
      rows.push([
        o.number,
        o.date,
        o.status || "pending",
        o.staffName,
        o.storeName,
        o.city,
        o.agency,
        o.area || "",
        o.visitLocation || "",
        o.latitude ? String(o.latitude) : "",
        o.longitude ? String(o.longitude) : "",
        l.name,
        l.code || "",
        l.productNo || "",
        l.specification || "",
        l.unit,
        String(l.quantity),
        String(l.unitPrice),
        String(l.gstRate),
        String(l.unitPrice * l.quantity),
        String(t.subtotal),
        o.couponCode || "",
        String(t.discount),
        String(t.gst),
        String(t.total),
        o.remark || "",
      ]);
    }
  }

  const csvContent = rows
    .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","))
    .join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
