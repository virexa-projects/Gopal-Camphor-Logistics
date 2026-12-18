import ExcelJS from "exceljs";
import { applyOrderRoundOff, computeOrderGstSlabs, computeOrderLineBreakdowns, normalizeOrderDiscounts, splitCgstSgst } from "./order-totals.js";
import type { OrderExcelData } from "./order-excel.js";

export interface ReportOrderRecord extends OrderExcelData {
  orderType?: "order" | "visit" | undefined;
}

export interface OrderReportMeta {
  from?: string | undefined;
  to?: string | undefined;
  staffName?: string | undefined;
}

const INR_CURRENCY_FORMAT = "₹#,##0.00";
const HEADER_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
const SUBHEADER_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
const VISIT_ROW_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFECFDF5" } };
const ZEBRA_ROW_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
const TOTAL_ROW_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };
const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFCBD5E1" } },
  left: { style: "thin", color: { argb: "FFCBD5E1" } },
  bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
  right: { style: "thin", color: { argb: "FFCBD5E1" } },
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function formatTimeIst(d: string | Date | undefined): string {
  if (!d) return "";
  const dateObj = typeof d === "string" ? new Date(d) : d;
  if (isNaN(dateObj.getTime())) return "";
  return dateObj.toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function styleBannerRow(row: ExcelJS.Row, colCount: number, text: string, isPrimary: boolean) {
  row.height = isPrimary ? 26 : 19;
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.value = text;
    cell.fill = isPrimary ? HEADER_FILL : SUBHEADER_FILL;
    cell.font = isPrimary
      ? { name: "Arial", size: 12, bold: true, color: { argb: "FFFFFFFF" } }
      : { name: "Arial", size: 9, bold: true, color: { argb: "FF334155" } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
  }
}

function styleTableHeader(row: ExcelJS.Row, colCount: number) {
  row.height = 24;
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.fill = HEADER_FILL;
    cell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FFFFFFFF" } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = THIN_BORDER;
  }
}

/**
 * Generates a formatted multi-sheet Excel report (.xlsx) across orders and store visits
 * within the requested start and end dates (Rule 1, Rule 9, Rule 10).
 */
export async function generateOrdersReportExcelBuffer(
  rawOrders: ReportOrderRecord[],
  meta: OrderReportMeta
): Promise<Buffer> {
  const orders = rawOrders.map((o) => normalizeOrderDiscounts(o));
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Gopal Karpooram Logistics";
  workbook.created = new Date();

  const periodLabel =
    meta.from && meta.to
      ? `${meta.from} to ${meta.to}`
      : meta.from
      ? `From ${meta.from}`
      : meta.to
      ? `Up to ${meta.to}`
      : "All Dates";

  const orderCount = orders.filter((o) => o.orderType !== "visit" && (o.lines?.length ?? 0) > 0).length;
  const visitCount = orders.length - orderCount;

  // Sheet 1: Order & Visit Summary
  const summaryWs = workbook.addWorksheet("Order Summary", {
    views: [{ showGridLines: true, state: "frozen", ySplit: 5 }],
  });

  const activeSlabRates = Array.from(
    new Set(
      orders.flatMap((o) =>
        (o.lines || []).map((l) => Math.max(0, Number(l.gstRate) || 0)).filter((r) => r > 0)
      )
    )
  ).sort((a, b) => a - b);

  const slabSummaryCols = activeSlabRates.flatMap((rate) => [
    { key: `cgst_${rate}`, width: 13 },
    { key: `sgst_${rate}`, width: 13 },
  ]);

  const summaryCols = [
    { key: "sno", width: 7 },
    { key: "orderNo", width: 14 },
    { key: "type", width: 13 },
    { key: "date", width: 13 },
    { key: "time", width: 11 },
    { key: "staff", width: 18 },
    { key: "store", width: 30 },
    { key: "city", width: 16 },
    { key: "area", width: 18 },
    { key: "agency", width: 12 },
    { key: "items", width: 9 },
    { key: "subtotal", width: 15 },
    { key: "camphorDisc", width: 15 },
    { key: "otherDisc", width: 14 },
    { key: "couponCode", width: 14 },
    { key: "couponDisc", width: 14 },
    { key: "totalDisc", width: 14 },
    { key: "taxable", width: 15 },
    ...slabSummaryCols,
    { key: "cgst", width: 13 },
    { key: "sgst", width: 13 },
    { key: "roundOff", width: 12 },
    { key: "total", width: 16 },
    { key: "status", width: 12 },
    { key: "gps", width: 28 },
    { key: "coords", width: 22 },
    { key: "remark", width: 28 },
  ];
  summaryWs.columns = summaryCols;

  const summaryColCount = summaryCols.length;
  summaryWs.mergeCells(1, 1, 1, summaryColCount);
  styleBannerRow(summaryWs.getRow(1), summaryColCount, "GOPAL KARPOORAM — SALES & VISIT REPORT", true);

  summaryWs.mergeCells(2, 1, 2, summaryColCount);
  styleBannerRow(
    summaryWs.getRow(2),
    summaryColCount,
    `Period: ${periodLabel}  |  Orders: ${orderCount}  |  Store Visits: ${visitCount}  |  Staff: ${meta.staffName || "All"}`,
    false
  );

  summaryWs.mergeCells(3, 1, 3, summaryColCount);
  styleBannerRow(
    summaryWs.getRow(3),
    summaryColCount,
    `Generated on ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`,
    false
  );
  summaryWs.getRow(4).height = 8;

  const slabSummaryHeaders = activeSlabRates.flatMap((rate) => [
    `${rate}% CGST`,
    `${rate}% SGST`,
  ]);

  const summaryHeaders = [
    "S.No",
    "Order No.",
    "Type",
    "Date",
    "Time",
    "Staff Name",
    "Store Name",
    "City",
    "Area / Locality",
    "Price List",
    "Items",
    "Subtotal",
    "Camphor Disc",
    "Other Disc",
    "Coupon Code",
    "Coupon Disc",
    "Total Disc",
    "Taxable Subtotal",
    ...slabSummaryHeaders,
    "Total CGST",
    "Total SGST",
    "Round Off",
    "Grand Total",
    "Status",
    "Visit GPS Location",
    "Coordinates",
    "Remark / Notes",
  ];
  const headerRow = summaryWs.getRow(5);
  headerRow.values = summaryHeaders;
  styleTableHeader(headerRow, summaryColCount);

  const slabColCount = slabSummaryCols.length;
  const sumSlabCgst = new Map<number, number>();
  const sumSlabSgst = new Map<number, number>();
  const roundOffColIdx = 18 + slabColCount + 3;
  const statusColIdx = 18 + slabColCount + 5;
  const currencyCols = new Set<number>([12, 13, 14, 16, 17, 18]);
  for (let c = 19; c <= 18 + slabColCount + 4; c++) currencyCols.add(c);

  let sumSubtotal = 0;
  let sumCamphor = 0;
  let sumOther = 0;
  let sumCoupon = 0;
  let sumDiscount = 0;
  let sumTaxable = 0;
  let sumCgst = 0;
  let sumSgst = 0;
  let sumRoundOff = 0;
  let sumTotal = 0;

  orders.forEach((o, idx) => {
    const isVisit = o.orderType === "visit" || (o.lines?.length ?? 0) === 0;
    const subtotal = isVisit ? 0 : round2(o.subtotal || 0);
    const camphorDisc = isVisit ? 0 : round2(o.camphorDiscount || 0);
    const otherDisc = isVisit ? 0 : round2(o.otherDiscount || 0);
    const couponDisc = isVisit ? 0 : round2(o.couponDiscount || 0);
    const totalDisc = isVisit ? 0 : round2(o.discount || 0);
    const taxable = isVisit ? 0 : Math.max(0, round2(subtotal - totalDisc));
    const effectiveGst = isVisit ? 0 : round2(o.gst || 0);
    const { cgst, sgst } = isVisit ? { cgst: 0, sgst: 0 } : splitCgstSgst(effectiveGst);
    const orderSlabs = isVisit ? [] : computeOrderGstSlabs(o.lines, camphorDisc, otherDisc, totalDisc);
    const slabLookup = new Map(orderSlabs.map((s) => [s.gstRate, s]));
    const { roundOff, total: grandTotal } = isVisit
      ? { roundOff: 0, total: 0 }
      : applyOrderRoundOff(taxable + effectiveGst);

    sumSubtotal = round2(sumSubtotal + subtotal);
    sumCamphor = round2(sumCamphor + camphorDisc);
    sumOther = round2(sumOther + otherDisc);
    sumCoupon = round2(sumCoupon + couponDisc);
    sumDiscount = round2(sumDiscount + totalDisc);
    sumTaxable = round2(sumTaxable + taxable);
    sumCgst = round2(sumCgst + cgst);
    sumSgst = round2(sumSgst + sgst);
    sumRoundOff = round2(sumRoundOff + roundOff);
    sumTotal = round2(sumTotal + grandTotal);

    const rowSlabValues = activeSlabRates.flatMap((rate) => {
      const s = slabLookup.get(rate);
      const cAmt = s?.cgstAmount ?? 0;
      const sAmt = s?.sgstAmount ?? 0;
      sumSlabCgst.set(rate, round2((sumSlabCgst.get(rate) ?? 0) + cAmt));
      sumSlabSgst.set(rate, round2((sumSlabSgst.get(rate) ?? 0) + sAmt));
      return [cAmt, sAmt];
    });

    const coords =
      typeof o.latitude === "number" && typeof o.longitude === "number"
        ? `${o.latitude.toFixed(6)}, ${o.longitude.toFixed(6)}`
        : "";

    const row = summaryWs.addRow([
      idx + 1,
      o.orderNumber,
      isVisit ? "Store Visit" : "Order",
      typeof o.date === "string" ? o.date : "",
      formatTimeIst(o.createdAt),
      o.staffName || "",
      o.storeName,
      o.city || "",
      o.area || "",
      o.agency || "",
      isVisit ? 0 : o.lines.length,
      subtotal,
      camphorDisc,
      otherDisc,
      o.couponCode || "",
      couponDisc,
      totalDisc,
      taxable,
      ...rowSlabValues,
      cgst,
      sgst,
      roundOff,
      grandTotal,
      o.status || (isVisit ? "completed" : "pending"),
      o.visitLocation || "",
      coords,
      isVisit ? o.remark || "Store visited" : o.remark || "",
    ]);

    row.height = 20;
    for (let c = 1; c <= summaryColCount; c++) {
      const cell = row.getCell(c);
      cell.border = THIN_BORDER;
      cell.font = { name: "Arial", size: 9, color: { argb: "FF1E293B" } };
      if (isVisit) {
        cell.fill = VISIT_ROW_FILL;
      } else if (idx % 2 === 1) {
        cell.fill = ZEBRA_ROW_FILL;
      }
      if ([1, 2, 3, 4, 5, 11, statusColIdx].includes(c)) {
        cell.alignment = { horizontal: "center", vertical: "middle" };
      } else if (currencyCols.has(c)) {
        cell.numFmt = c === roundOffColIdx ? "+₹#,##0.00;−₹#,##0.00;₹0.00" : INR_CURRENCY_FORMAT;
        cell.alignment = { horizontal: "right", vertical: "middle" };
      } else {
        cell.alignment = { horizontal: "left", vertical: "middle", wrapText: true };
      }
    }
  });

  const totalRow = summaryWs.addRow([
    "",
    "TOTAL",
    `${orders.length} entries`,
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    orders.reduce((s, o) => s + (o.orderType === "visit" ? 0 : o.lines.length), 0),
    sumSubtotal,
    sumCamphor,
    sumOther,
    "",
    sumCoupon,
    sumDiscount,
    sumTaxable,
    ...activeSlabRates.flatMap((rate) => [sumSlabCgst.get(rate) ?? 0, sumSlabSgst.get(rate) ?? 0]),
    sumCgst,
    sumSgst,
    sumRoundOff,
    sumTotal,
    "",
    "",
    "",
    "",
  ]);
  totalRow.height = 22;
  for (let c = 1; c <= summaryColCount; c++) {
    const cell = totalRow.getCell(c);
    cell.fill = TOTAL_ROW_FILL;
    cell.border = THIN_BORDER;
    cell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FF0F172A" } };
    if (currencyCols.has(c)) {
      cell.numFmt = c === roundOffColIdx ? "+₹#,##0.00;−₹#,##0.00;₹0.00" : INR_CURRENCY_FORMAT;
      cell.alignment = { horizontal: "right", vertical: "middle" };
    } else if ([2, 3, 11].includes(c)) {
      cell.alignment = { horizontal: "center", vertical: "middle" };
    }
  }

  // Sheet 2: Itemized Breakdown
  const itemsWs = workbook.addWorksheet("Item Breakdown", {
    views: [{ showGridLines: true, state: "frozen", ySplit: 4 }],
  });
  const itemCols = [
    { key: "orderNo", width: 14 },
    { key: "type", width: 13 },
    { key: "date", width: 13 },
    { key: "store", width: 30 },
    { key: "city", width: 16 },
    { key: "area", width: 18 },
    { key: "staff", width: 18 },
    { key: "code", width: 14 },
    { key: "productNo", width: 14 },
    { key: "product", width: 32 },
    { key: "spec", width: 28 },
    { key: "unit", width: 12 },
    { key: "qty", width: 10 },
    { key: "rate", width: 14 },
    { key: "discPct", width: 11 },
    { key: "discount", width: 13 },
    { key: "cgstPct", width: 10 },
    { key: "cgstAmt", width: 13 },
    { key: "sgstPct", width: 10 },
    { key: "sgstAmt", width: 13 },
    { key: "lineTotal", width: 16 },
    { key: "orderTotal", width: 16 },
    { key: "status", width: 12 },
    { key: "remark", width: 26 },
  ];
  itemsWs.columns = itemCols;
  const itemColCount = itemCols.length;
  itemsWs.mergeCells(1, 1, 1, itemColCount);
  styleBannerRow(itemsWs.getRow(1), itemColCount, "GOPAL KARPOORAM — ITEMIZED REPORT", true);
  itemsWs.mergeCells(2, 1, 2, itemColCount);
  styleBannerRow(itemsWs.getRow(2), itemColCount, `Period: ${periodLabel}`, false);
  itemsWs.getRow(3).height = 8;

  const itemHeaderRow = itemsWs.getRow(4);
  itemHeaderRow.values = [
    "Order No.",
    "Type",
    "Date",
    "Store Name",
    "City",
    "Area / Locality",
    "Staff Name",
    "Product Code",
    "Product No",
    "Product Name",
    "Specification",
    "Pack / Unit",
    "Qty",
    "Rate",
    "Discount %",
    "Discount",
    "CGST %",
    "CGST",
    "SGST %",
    "SGST",
    "Line Total",
    "Order Total",
    "Status",
    "Remark",
  ];
  styleTableHeader(itemHeaderRow, itemColCount);

  let rowIdx = 0;
  for (const o of orders) {
    const isVisit = o.orderType === "visit" || (o.lines?.length ?? 0) === 0;
    const entries = isVisit
      ? [
          {
            code: "—",
            productNo: "—",
            name: "STORE VISIT (No Order)",
            specification: "",
            unit: "—",
            quantity: 0,
            unitPrice: 0,
            gstRate: 0,
            lineTotal: 0,
          },
        ]
      : o.lines;

    const breakdowns = isVisit
      ? []
      : computeOrderLineBreakdowns(
          o.lines,
          o.camphorDiscount || 0,
          o.otherDiscount || 0,
          o.discount || 0
        );

    for (const [idx, l] of entries.entries()) {
      const b = isVisit ? undefined : breakdowns[idx];
      const lineTotal = round2(l.lineTotal ?? l.unitPrice * l.quantity);
      const specText = (l.specification || "").trim();
      const row = itemsWs.addRow([
        o.orderNumber,
        isVisit ? "Store Visit" : "Order",
        typeof o.date === "string" ? o.date : "",
        o.storeName,
        o.city || "",
        o.area || "",
        o.staffName || "",
        l.code || "",
        l.productNo || "",
        l.name,
        specText,
        l.unit || "",
        l.quantity,
        round2(l.unitPrice || 0),
        b?.discountRate ?? 0,
        b?.discount ?? 0,
        b?.cgstRate ?? (l.gstRate || 0) / 2,
        b?.cgstAmount ?? 0,
        b?.sgstRate ?? (l.gstRate || 0) / 2,
        b?.sgstAmount ?? 0,
        lineTotal,
        isVisit ? 0 : round2(o.total || 0),
        o.status || (isVisit ? "completed" : "pending"),
        isVisit ? o.remark || "Store visited" : o.remark || "",
      ]);
      row.height = specText.length > 35 || specText.includes("\n") ? 28 : 19;
      for (let c = 1; c <= itemColCount; c++) {
        const cell = row.getCell(c);
        cell.border = THIN_BORDER;
        cell.font = { name: "Arial", size: 9, color: { argb: "FF1E293B" } };
        if (isVisit) {
          cell.fill = VISIT_ROW_FILL;
        } else if (rowIdx % 2 === 1) {
          cell.fill = ZEBRA_ROW_FILL;
        }
        if ([1, 2, 3, 12, 13, 15, 17, 19, 23].includes(c)) {
          cell.alignment = { horizontal: "center", vertical: "middle" };
        } else if ([14, 16, 18, 20, 21, 22].includes(c)) {
          cell.numFmt = INR_CURRENCY_FORMAT;
          cell.alignment = { horizontal: "right", vertical: "middle" };
        } else {
          cell.alignment = { horizontal: "left", vertical: "middle", wrapText: true };
        }
      }
      rowIdx += 1;
    }
  }

  const rawBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(rawBuffer);
}

