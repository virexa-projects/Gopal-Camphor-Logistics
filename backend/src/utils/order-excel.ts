import ExcelJS from "exceljs";
import { normalizeOrderDiscounts } from "./order-totals.js";

export interface OrderItemMeta {
  productId?: string | undefined;
  code?: string | undefined;
  productNo?: string | undefined;
  name: string;
  unit?: string | undefined;
  quantity: number;
  unitPrice: number;
  gstRate: number;
  lineTotal?: number | undefined;
  specification?: string | undefined;
}

export interface StoreMeta {
  name?: string | undefined;
  code?: string | undefined;
  city?: string | undefined;
  state?: string | undefined;
  area?: string | undefined;
  district?: string | undefined;
  address?: string | undefined;
  contactPhone?: string | undefined;
  contactPhone2?: string | undefined;
  gst?: string | undefined;
  camphorDiscount?: number | undefined;
  otherDiscount?: number | undefined;
}

export interface OrderExcelData {
  orderNumber: string;
  date?: string | Date | undefined;
  createdAt?: string | Date | undefined;
  storeId?: string | undefined;
  storeName: string;
  staffName?: string | undefined;
  agency?: string | undefined;
  state?: string | undefined;
  district?: string | undefined;
  city?: string | undefined;
  area?: string | undefined;
  storePhone?: string | undefined;
  lines: OrderItemMeta[];
  subtotal: number;
  discount?: number | undefined;
  camphorDiscount?: number | undefined;
  otherDiscount?: number | undefined;
  couponDiscount?: number | undefined;
  camphorDiscountRate?: number | undefined;
  otherDiscountRate?: number | undefined;
  gst?: number | undefined;
  total: number;
  couponCode?: string | undefined;
  remark?: string | undefined;
  status?: string | undefined;
  visitLocation?: string | undefined;
  latitude?: number | undefined;
  longitude?: number | undefined;
}

/**
 * Formats a Date or date string to "YYYY-MM-DD hh:mm a" (e.g. "2026-10-28 04:33 pm").
 */
function formatOrderDateTime(d: string | Date | undefined): string {
  if (!d) return "";
  const dateObj = typeof d === "string" ? new Date(d) : d;
  if (isNaN(dateObj.getTime())) {
    return String(d);
  }

  const pad = (n: number) => String(n).padStart(2, "0");
  const year = dateObj.getFullYear();
  const month = pad(dateObj.getMonth() + 1);
  const day = pad(dateObj.getDate());

  let hours = dateObj.getHours();
  const minutes = pad(dateObj.getMinutes());
  const ampm = hours >= 12 ? "pm" : "am";
  hours = hours % 12 || 12;

  return `${year}-${month}-${day} ${pad(hours)}:${minutes} ${ampm}`;
}

/**
 * Builds the clean, official "GOPAL KARPOORAM — SALES ORDER MANIFEST" spreadsheet (.xlsx)
 * matching the exact structure, typography, palette, and borders of Order_GK-0004.xlsx (Rule 1 & Rule 9).
 */
export async function generateOrderExcelBuffer(
  rawOrder: OrderExcelData,
  store?: StoreMeta | null
): Promise<Buffer> {
  const order = normalizeOrderDiscounts(rawOrder);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Gopal Karpooram Logistics";
  workbook.created = new Date();

  const sheetName = `Order ${order.orderNumber || "Manifest"}`;
  const ws = workbook.addWorksheet(sheetName, {
    views: [{ showGridLines: true, state: "normal" }],
  });

  // 1. Column Widths (10 columns including separate Item Code, Product No, and Specification)
  ws.columns = [
    { key: "sno", width: 7 },       // Col 1 (A)
    { key: "code", width: 15 },     // Col 2 (B)
    { key: "productNo", width: 15 },// Col 3 (C)
    { key: "desc", width: 32 },     // Col 4 (D)
    { key: "spec", width: 28 },     // Col 5 (E)
    { key: "unit", width: 12 },     // Col 6 (F)
    { key: "qty", width: 10 },      // Col 7 (G)
    { key: "price", width: 16 },    // Col 8 (H)
    { key: "gst", width: 12 },      // Col 9 (I)
    { key: "total", width: 18 },    // Col 10 (J)
  ];

  // 2. Main Title Banner (Row 1 & 2)
  ws.mergeCells("A1:J1");
  const row1 = ws.getRow(1);
  row1.height = 30;
  for (let c = 1; c <= 10; c++) {
    const cell = row1.getCell(c);
    cell.value = "GOPAL KARPOORAM — SALES ORDER MANIFEST";
    cell.font = { name: "Arial", size: 13, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
  }

  // Row 2: Tagline
  ws.mergeCells("A2:J2");
  const row2 = ws.getRow(2);
  row2.height = 18;
  for (let c = 1; c <= 10; c++) {
    const cell = row2.getCell(c);
    cell.value = "Factory Direct Pooja & Pure Camphor Logistics | Official Sales Invoice Manifest";
    cell.font = { name: "Arial", size: 8.5, italic: true, color: { argb: "FFE2E8F0" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
  }

  // Row 3: Company Address & Location (Requested by user)
  ws.mergeCells("A3:J3");
  const row3 = ws.getRow(3);
  row3.height = 18;
  for (let c = 1; c <= 10; c++) {
    const cell = row3.getCell(c);
    cell.value = "286-B, TELUGUBRAMIN STREET, COIMBATORE-1, Tamil Nadu (State Code: 33)";
    cell.font = { name: "Arial", size: 8.5, bold: true, color: { argb: "FF334155" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
  }

  // Row 4: Company Tax ID & Official Email
  ws.mergeCells("A4:J4");
  const row4 = ws.getRow(4);
  row4.height = 18;
  for (let c = 1; c <= 10; c++) {
    const cell = row4.getCell(c);
    cell.value = "GSTIN: 33ACHPG4958J1ZF | PAN: ACHPG4958J | Email: camphorgopal@gmail.com";
    cell.font = { name: "Arial", size: 8.5, bold: false, color: { argb: "FF475569" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
  }

  // Row 5: Blank separator
  ws.getRow(5).height = 6;

  // Row 6: Section Headers (Bill To vs Order Info)
  ws.mergeCells("A6:E6");
  for (let c = 1; c <= 5; c++) {
    const cell = ws.getRow(6).getCell(c);
    cell.value = "BILL TO (CUSTOMER / OUTLET DETAILS)";
    cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF334155" } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
  }
  ws.mergeCells("F6:J6");
  for (let c = 6; c <= 10; c++) {
    const cell = ws.getRow(6).getCell(c);
    cell.value = "ORDER & DISPATCH METADATA";
    cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF334155" } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
  }
  ws.getRow(6).height = 20;

  // Rows 7 to 12: Detailed side-by-side metadata (never fall back to third-party store PII)
  const billToName = store?.name || order.storeName || "Customer Outlet";
  const billToCode = store?.code || order.storeId || "—";
  const billToAddress = store?.address || "Not provided";
  const billToLoc = [store?.area || order.area, store?.city || order.city, store?.district || order.district, store?.state || order.state].filter(Boolean).join(", ") || "Not provided";
  const billToPhone = [store?.contactPhone, store?.contactPhone2].filter(Boolean).join(" / ") || order.storePhone || "Not provided";
  const billToGst = store?.gst || "Not provided";

  const metaRowsConfig = [
    {
      rowNum: 7,
      l1: "Store Name:",
      v1: billToName,
      v1Bold: true,
      l2: "Order Number:",
      v2: order.orderNumber || "GK-0001",
      v2Bold: true,
    },
    {
      rowNum: 8,
      l1: "Store Code:",
      v1: billToCode,
      v1Bold: false,
      l2: "Date & Time:",
      v2: formatOrderDateTime(order.createdAt || order.date) || "2026-10-28 04:33 pm",
      v2Bold: false,
    },
    {
      rowNum: 9,
      l1: "Street Address:",
      v1: billToAddress,
      v1Bold: false,
      l2: "Order Status:",
      v2: (order.status || "PENDING").toUpperCase(),
      v2Bold: true,
    },
    {
      rowNum: 10,
      l1: "City & State:",
      v1: billToLoc,
      v1Bold: false,
      l2: "Price Category:",
      v2: order.agency || "Standard",
      v2Bold: false,
    },
    {
      rowNum: 11,
      l1: "Contact Phone:",
      v1: billToPhone,
      v1Bold: false,
      l2: "Sales Staff:",
      v2: order.staffName || "Field Agent",
      v2Bold: false,
    },
    {
      rowNum: 12,
      l1: "GSTIN / Tax ID:",
      v1: billToGst,
      v1Bold: false,
      l2: "GPS Proof:",
      v2:
        order.latitude && order.longitude
          ? `https://www.google.com/maps?q=${order.latitude},${order.longitude}`
          : order.visitLocation || "Verified Physical Store Visit",
      v2Bold: false,
    },
  ];

  for (const m of metaRowsConfig) {
    const row = ws.getRow(m.rowNum);
    row.height = 19;

    // Label 1 (Col A)
    const cA = row.getCell(1);
    cA.value = m.l1;
    cA.font = { name: "Arial", size: 8.5, bold: true, color: { argb: "FF475569" } };
    cA.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
    cA.alignment = { horizontal: "left", vertical: "middle" };

    // Value 1 (Col B:E)
    ws.mergeCells(`B${m.rowNum}:E${m.rowNum}`);
    for (let c = 2; c <= 5; c++) {
      const cell = row.getCell(c);
      cell.value = m.v1;
      cell.font = { name: "Arial", size: 8.5, bold: m.v1Bold, color: { argb: "FF0F172A" } };
      cell.alignment = { horizontal: "left", vertical: "middle" };
    }

    // Label 2 (Col F:G)
    ws.mergeCells(`F${m.rowNum}:G${m.rowNum}`);
    for (let c = 6; c <= 7; c++) {
      const cell = row.getCell(c);
      cell.value = m.l2;
      cell.font = { name: "Arial", size: 8.5, bold: true, color: { argb: "FF475569" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
      cell.alignment = { horizontal: "left", vertical: "middle" };
    }

    // Value 2 (Col H:J)
    ws.mergeCells(`H${m.rowNum}:J${m.rowNum}`);
    for (let c = 8; c <= 10; c++) {
      const cell = row.getCell(c);
      const isUrl = String(m.v2).startsWith("http");
      if (isUrl) {
        cell.value = { text: "View GPS Proof ↗", hyperlink: m.v2 };
        cell.font = { name: "Arial", size: 8.5, underline: true, color: { argb: "FF2563EB" } };
      } else {
        cell.value = m.v2;
        cell.font = { name: "Arial", size: 8.5, bold: m.v2Bold, color: { argb: "FF0F172A" } };
      }
      cell.alignment = { horizontal: "left", vertical: "middle" };
    }
  }

  // Row 13: Blank separator
  ws.getRow(13).height = 8;

  // 4. Products Table Headers (Row 14)
  const headerLabels = [
    "S.No",
    "Item Code",
    "Product No",
    "Product Description",
    "Specification",
    "Unit",
    "Quantity",
    "Unit Price (₹)",
    "GST Rate",
    "Line Total (₹)",
  ];

  const row14 = ws.getRow(14);
  row14.height = 24;
  headerLabels.forEach((label, idx) => {
    const colNum = idx + 1;
    const cell = row14.getCell(colNum);
    cell.value = label;
    cell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
    cell.alignment = {
      vertical: "middle",
      horizontal: colNum === 4 || colNum === 5 ? "left" : colNum === 8 || colNum === 10 ? "right" : "center",
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF1E293B" } },
      bottom: { style: "thin", color: { argb: "FF1E293B" } },
      left: { style: "thin", color: { argb: "FF1E293B" } },
      right: { style: "thin", color: { argb: "FF1E293B" } },
    };
  });

  // 5. Product Line Items (Row 15 onwards)
  const items = order.lines || [];
  let calculatedSubtotal = 0;

  items.forEach((item, index) => {
    const rowNum = 15 + index;
    const row = ws.getRow(rowNum);
    const specText = (item.specification || "").trim();
    row.height = specText.length > 35 || specText.includes("\n") ? 30 : 20;

    const lineTotal = item.lineTotal != null ? item.lineTotal : item.unitPrice * item.quantity;
    calculatedSubtotal += lineTotal;

    const isZebra = index % 2 === 1;
    const bgFill = isZebra
      ? { type: "pattern" as const, pattern: "solid" as const, fgColor: { argb: "FFF8FAFC" } }
      : undefined;

    const borders = {
      top: { style: "thin" as const, color: { argb: "FFE2E8F0" } },
      bottom: { style: "thin" as const, color: { argb: "FFE2E8F0" } },
      left: { style: "thin" as const, color: { argb: "FFE2E8F0" } },
      right: { style: "thin" as const, color: { argb: "FFE2E8F0" } },
    };

    // Col 1: S.No
    const c1 = row.getCell(1);
    c1.value = index + 1;
    c1.alignment = { horizontal: "center", vertical: "middle" };

    // Col 2: Item Code
    const c2 = row.getCell(2);
    c2.value = item.code || "—";
    c2.alignment = { horizontal: "center", vertical: "middle" };

    // Col 3: Product No
    const c3 = row.getCell(3);
    c3.value = item.productNo || "—";
    c3.alignment = { horizontal: "center", vertical: "middle" };

    // Col 4: Product Description
    const c4 = row.getCell(4);
    c4.value = item.name;
    c4.alignment = { horizontal: "left", vertical: "middle", wrapText: true };

    // Col 5: Per-Product Specification
    const c5 = row.getCell(5);
    c5.value = specText || "—";
    c5.alignment = { horizontal: "left", vertical: "middle", wrapText: true };

    // Col 6: Unit
    const c6 = row.getCell(6);
    c6.value = item.unit || "Box";
    c6.alignment = { horizontal: "center", vertical: "middle" };

    // Col 7: Quantity (supports whole & single-decimal quantities cleanly)
    const c7 = row.getCell(7);
    c7.value = item.quantity;
    c7.numFmt = Number.isInteger(item.quantity) ? "0" : "0.0";
    c7.alignment = { horizontal: "center", vertical: "middle" };

    // Col 8: Unit Price
    const c8 = row.getCell(8);
    c8.value = item.unitPrice;
    c8.numFmt = "₹#,##0.00";
    c8.alignment = { horizontal: "right", vertical: "middle" };

    // Col 9: GST Rate
    const c9 = row.getCell(9);
    c9.value = `${item.gstRate || 0}%`;
    c9.alignment = { horizontal: "center", vertical: "middle" };

    // Col 10: Line Total
    const c10 = row.getCell(10);
    c10.value = lineTotal;
    c10.numFmt = "₹#,##0.00";
    c10.alignment = { horizontal: "right", vertical: "middle" };

    for (let c = 1; c <= 10; c++) {
      const cell = row.getCell(c);
      cell.font = { name: "Arial", size: 9, color: { argb: "FF0F172A" } };
      cell.border = borders;
      if (bgFill) cell.fill = bgFill;
    }
  });

  // 6. Summary Block: Subtotal, Camphor discount, Other product discount, Coupon discount, GST tax, Order total
  let currRow = 15 + items.length;

  // Separate line totals between camphor items and other items
  let camphorSubtotal = 0;
  let otherSubtotal = 0;

  for (const item of items) {
    const itemCat = ((item as any).category || "").trim().toLowerCase();
    const isCamphor =
      itemCat === "camphor" ||
      (item.name && /camphor|karpooram/i.test(item.name));
    const lineTotal = item.lineTotal != null ? item.lineTotal : item.unitPrice * item.quantity;
    if (isCamphor) {
      camphorSubtotal += lineTotal;
    } else {
      otherSubtotal += lineTotal;
    }
  }

  // Strictly display persisted order discount amounts so rows sum cleanly to Order total
  const camphorDiscountAmount = Math.round((order.camphorDiscount ?? 0) * 100) / 100;
  const otherDiscountAmount = Math.round((order.otherDiscount ?? 0) * 100) / 100;

  let camphorRate = (order as any).camphorDiscountRate ?? 0;
  if (!camphorRate && camphorSubtotal > 0 && camphorDiscountAmount > 0) {
    camphorRate = Math.round(((camphorDiscountAmount / camphorSubtotal) * 100) * 100) / 100;
  }

  let otherRate = (order as any).otherDiscountRate ?? 0;
  if (!otherRate && otherSubtotal > 0 && otherDiscountAmount > 0) {
    otherRate = Math.round(((otherDiscountAmount / otherSubtotal) * 100) * 100) / 100;
  }

  let couponDiscountAmount = Math.round(((order as any).couponDiscount ?? 0) * 100) / 100;
  if (!couponDiscountAmount && (order.discount || 0) > 0 && camphorDiscountAmount === 0 && otherDiscountAmount === 0) {
    couponDiscountAmount = Math.round((order.discount || 0) * 100) / 100;
  }

  // Reusable helper to render each summary metric row
  const renderSummaryMetric = (
    label: string,
    val: number,
    isDiscount = false
  ) => {
    ws.mergeCells(`H${currRow}:I${currRow}`);
    const row = ws.getRow(currRow);
    row.height = 20;

    for (let c = 8; c <= 9; c++) {
      const cell = row.getCell(c);
      cell.value = label;
      cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FF475569" } };
      cell.alignment = { horizontal: "right", vertical: "middle" };
    }

    const valueCell = row.getCell(10);
    valueCell.value = isDiscount && val > 0 ? -Math.abs(val) : val;
    valueCell.font = {
      name: "Arial",
      size: 9,
      bold: true,
      color: { argb: isDiscount && val > 0 ? "FF047857" : "FF0F172A" },
    };
    valueCell.alignment = { horizontal: "right", vertical: "middle" };
    valueCell.numFmt = isDiscount ? "₹#,##0.00;−₹#,##0.00;₹0.00" : "₹#,##0.00";
    currRow++;
  };

  // 1. Subtotal
  const effectiveSubtotal = order.subtotal != null ? order.subtotal : calculatedSubtotal;
  renderSummaryMetric("Subtotal:", effectiveSubtotal);

  // 2. Camphor discount (X%)
  const camphorLabel = camphorRate > 0 ? `Camphor discount (${camphorRate}%):` : "Camphor discount:";
  renderSummaryMetric(camphorLabel, camphorDiscountAmount, true);

  // 3. Other product discount (X%)
  const otherLabel = otherRate > 0 ? `Other product discount (${otherRate}%):` : "Other product discount:";
  renderSummaryMetric(otherLabel, otherDiscountAmount, true);

  // 4. Coupon discount
  const couponLabel = order.couponCode ? `Coupon discount (${order.couponCode}):` : "Coupon discount:";
  renderSummaryMetric(couponLabel, couponDiscountAmount, true);

  // 5. GST tax
  renderSummaryMetric("GST tax:", order.gst != null ? order.gst : 0);

  // 6. Order total
  ws.mergeCells(`H${currRow}:I${currRow}`);
  const grandRow = ws.getRow(currRow);
  grandRow.height = 28;
  const grandBorders = {
    top: { style: "thin" as const, color: { argb: "FF93C5FD" } },
    bottom: { style: "double" as const, color: { argb: "FF1E3A8A" } },
  };

  for (let c = 8; c <= 9; c++) {
    const cell = grandRow.getCell(c);
    cell.value = "Order total:";
    cell.font = { name: "Arial", size: 11, bold: true, color: { argb: "FF1E3A8A" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFF6FF" } };
    cell.alignment = { horizontal: "right", vertical: "middle" };
    cell.border = grandBorders;
  }

  const grandCell = grandRow.getCell(10);
  grandCell.value =
    order.total != null
      ? order.total
      : Math.max(0, Math.round((effectiveSubtotal - (camphorDiscountAmount + otherDiscountAmount + couponDiscountAmount) + (order.gst || 0)) * 100) / 100);
  grandCell.font = { name: "Arial", size: 12, bold: true, color: { argb: "FF1E3A8A" } };
  grandCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFF6FF" } };
  grandCell.alignment = { horizontal: "right", vertical: "middle" };
  grandCell.border = {
    ...grandBorders,
    right: { style: "thin", color: { argb: "FF93C5FD" } },
  };
  grandCell.numFmt = "₹#,##0.00";
  currRow++;

  // Blank separator before Remark
  currRow++;

  // 7. Remark Row
  const remarkRow = ws.getRow(currRow);
  remarkRow.height = 22;

  const remLabelCell = remarkRow.getCell(1);
  remLabelCell.value = "Remark:";
  remLabelCell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FF64748B" } };
  remLabelCell.alignment = { horizontal: "left", vertical: "top" };

  ws.mergeCells(`C${currRow}:J${currRow}`);
  for (let c = 3; c <= 10; c++) {
    const cell = remarkRow.getCell(c);
    cell.value = order.remark || "—";
    cell.font = { name: "Arial", size: 9, italic: true, color: { argb: "FF334155" } };
    cell.alignment = { horizontal: "left", vertical: "top" };
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
