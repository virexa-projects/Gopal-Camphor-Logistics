import type { Order } from "@/lib/orders";
import { computeOrderLineBreakdowns, isStoreVisitOrder, orderTotals } from "@/lib/orders";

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
      "Discount (%)",
      "Discount (INR)",
      "CGST Rate (%)",
      "CGST (INR)",
      "SGST Rate (%)",
      "SGST (INR)",
      "Line Total (INR)",
      "Order Subtotal (INR)",
      "Coupon Code",
      "Discount (INR)",
      "Order CGST (INR)",
      "Order SGST (INR)",
      "Order GST (INR)",
      "Round Off (INR)",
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
        "0",
        "0",
        "0",
        "0",
        "0",
        "",
        "0",
        "0",
        "0",
        "0",
        "0",
        "0",
        o.remark || "Store visited",
      ]);
      continue;
    }

    const breakdowns = computeOrderLineBreakdowns(o.lines, {
      camphorDiscount: t.camphorDiscount,
      otherDiscount: t.otherDiscount,
      totalDiscount: t.discount,
    });

    for (const [idx, l] of o.lines.entries()) {
      const b = breakdowns[idx];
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
        String(b?.discountRate ?? 0),
        String(b?.discount ?? 0),
        String(b?.cgstRate ?? l.gstRate / 2),
        String(b?.cgstAmount ?? 0),
        String(b?.sgstRate ?? l.gstRate / 2),
        String(b?.sgstAmount ?? 0),
        String(l.unitPrice * l.quantity),
        String(t.subtotal),
        o.couponCode || "",
        String(t.discount),
        String(t.cgst),
        String(t.sgst),
        String(t.gst),
        String(t.roundOff),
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
