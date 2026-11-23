import ExcelJS from "exceljs";

export interface OrderItemMeta {
  productId?: string | undefined;
  code?: string | undefined;
  name: string;
  unit?: string | undefined;
  quantity: number;
  unitPrice: number;
  gstRate: number;
  lineTotal?: number | undefined;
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
  order: OrderExcelData,
  store?: StoreMeta | null
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Gopal Karpooram Logistics";
  workbook.created = new Date();

  const sheetName = `Order ${order.orderNumber || "Manifest"}`;
  const ws = workbook.addWorksheet(sheetName, {
    views: [{ showGridLines: true, state: "normal" }],
  });

  // 1. Column Widths (matching Order_GK-0004.xlsx)
  ws.columns = [
    { key: "sno", width: 7 },       // Col 1 (A)
    { key: "code", width: 15 },     // Col 2 (B)
    { key: "desc", width: 36 },     // Col 3 (C)
    { key: "unit", width: 12 },     // Col 4 (D)
    { key: "qty", width: 10 },      // Col 5 (E)
    { key: "price", width: 16 },    // Col 6 (F)
    { key: "gst", width: 12 },      // Col 7 (G)
    { key: "total", width: 18 },    // Col 8 (H)
  ];

  // 2. Main Title Banner (Row 1 & 2)
  ws.mergeCells("A1:H1");
  const row1 = ws.getRow(1);
  row1.height = 32;
  for (let c = 1; c <= 8; c++) {
    const cell = row1.getCell(c);
    cell.value = "GOPAL KARPOORAM — SALES ORDER MANIFEST";
    cell.font = { name: "Arial", size: 14, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
  }

  ws.mergeCells("A2:H2");
  const row2 = ws.getRow(2);
  row2.height = 20;
  for (let c = 1; c <= 8; c++) {
    const cell = row2.getCell(c);
    cell.value = "Factory Direct Pooja & Pure Camphor Logistics | Official Order Details";
    cell.font = { name: "Arial", size: 9, italic: true, color: { argb: "FFE2E8F0" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
  }

  // Row 3: Blank separator
  ws.getRow(3).height = 8;

  // 3. Metadata Block (Rows 4 to 7)
  const metaRowsConfig = [
    {
      rowNum: 4,
      l1: "Order Number:",
      v1: order.orderNumber || "GK-0001",
      v1Bold: true,
      l2: "Date & Time:",
      v2: formatOrderDateTime(order.createdAt || order.date) || "2026-10-28 04:33 pm",
      v2Bold: false,
    },
    {
      rowNum: 5,
      l1: "Store Name:",
      v1: order.storeName || store?.name || "Retail Store",
      v1Bold: true,
      l2: "Order Status:",
      v2: (order.status || "PENDING").toUpperCase(),
      v2Bold: true,
    },
    {
      rowNum: 6,
      l1: "Store Location:",
      v1:
        [order.state || store?.state, order.district || store?.district, order.city || store?.city, order.area || store?.area]
          .filter(Boolean)
          .join(", ") || "Tamil Nadu",
      v1Bold: false,
      l2: "Price Category:",
      v2: order.agency || "Agency",
      v2Bold: false,
    },
    {
      rowNum: 7,
      l1: "Sales Staff:",
      v1: order.staffName || "Field Agent",
      v1Bold: false,
      l2: "GPS Proof:",
      v2:
        order.latitude && order.longitude
          ? `https://www.google.com/maps?q=${order.latitude},${order.longitude}`
          : order.visitLocation || "https://www.google.com/maps?q=11.063167,77.050072",
      v2Bold: false,
    },
  ];

  for (const m of metaRowsConfig) {
    const row = ws.getRow(m.rowNum);
    row.height = 20;

    // Label 1 (Col A:B)
    ws.mergeCells(`A${m.rowNum}:B${m.rowNum}`);
    for (let c = 1; c <= 2; c++) {
      const cell = row.getCell(c);
      cell.value = m.l1;
      cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FF475569" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
      cell.alignment = { horizontal: "left", vertical: "middle" };
    }

    // Value 1 (Col C:E)
    ws.mergeCells(`C${m.rowNum}:E${m.rowNum}`);
    for (let c = 3; c <= 5; c++) {
      const cell = row.getCell(c);
      cell.value = m.v1;
      cell.font = { name: "Arial", size: 9, bold: m.v1Bold, color: { argb: "FF0F172A" } };
      cell.alignment = { horizontal: "left", vertical: "middle" };
    }

    // Label 2 (Col F:G)
    ws.mergeCells(`F${m.rowNum}:G${m.rowNum}`);
    for (let c = 6; c <= 7; c++) {
      const cell = row.getCell(c);
      cell.value = m.l2;
      cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FF475569" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
      cell.alignment = { horizontal: "left", vertical: "middle" };
    }

    // Value 2 (Col H)
    const cellH = row.getCell(8);
    const isUrl = String(m.v2).startsWith("http");
    if (isUrl) {
      cellH.value = { text: m.v2, hyperlink: m.v2 };
      cellH.font = { name: "Arial", size: 9, underline: true, color: { argb: "FF2563EB" } };
    } else {
      cellH.value = m.v2;
      cellH.font = { name: "Arial", size: 9, bold: m.v2Bold, color: { argb: "FF0F172A" } };
    }
    cellH.alignment = { horizontal: "left", vertical: "middle" };
  }

  // Row 8: Blank separator
  ws.getRow(8).height = 8;

  // 4. Products Table Headers (Row 9)
  const headerLabels = [
    "S.No",
    "Item Code",
    "Product Description",
    "Unit",
    "Quantity",
    "Unit Price (₹)",
    "GST Rate",
    "Line Total (₹)",
  ];

  const row9 = ws.getRow(9);
  row9.height = 24;
  headerLabels.forEach((label, idx) => {
    const colNum = idx + 1;
    const cell = row9.getCell(colNum);
    cell.value = label;
    cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF334155" } };
    cell.alignment = {
      vertical: "middle",
      horizontal: colNum === 3 ? "left" : colNum === 6 || colNum === 8 ? "right" : "center",
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF1E293B" } },
      bottom: { style: "thin", color: { argb: "FF1E293B" } },
      left: { style: "thin", color: { argb: "FF1E293B" } },
      right: { style: "thin", color: { argb: "FF1E293B" } },
    };
  });

  // 5. Product Line Items (Row 10 onwards)
  const items = order.lines || [];
  let calculatedSubtotal = 0;

  items.forEach((item, index) => {
    const rowNum = 10 + index;
    const row = ws.getRow(rowNum);
    row.height = 20;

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

    // Col 3: Product Description
    const c3 = row.getCell(3);
    c3.value = item.name;
    c3.alignment = { horizontal: "left", vertical: "middle" };

    // Col 4: Unit
    const c4 = row.getCell(4);
    c4.value = item.unit || "Box";
    c4.alignment = { horizontal: "center", vertical: "middle" };

    // Col 5: Quantity
    const c5 = row.getCell(5);
    c5.value = item.quantity;
    c5.alignment = { horizontal: "center", vertical: "middle" };

    // Col 6: Unit Price
    const c6 = row.getCell(6);
    c6.value = item.unitPrice;
    c6.numFmt = "₹#,##0.00";
    c6.alignment = { horizontal: "right", vertical: "middle" };

    // Col 7: GST Rate
    const c7 = row.getCell(7);
    c7.value = `${item.gstRate || 0}%`;
    c7.alignment = { horizontal: "center", vertical: "middle" };

    // Col 8: Line Total
    const c8 = row.getCell(8);
    c8.value = lineTotal;
    c8.numFmt = "₹#,##0.00";
    c8.alignment = { horizontal: "right", vertical: "middle" };

    for (let c = 1; c <= 8; c++) {
      const cell = row.getCell(c);
      cell.font = { name: "Arial", size: 9, color: { argb: "FF0F172A" } };
      cell.border = borders;
      if (bgFill) cell.fill = bgFill;
    }
  });

  // 6. Summary Block: Subtotal, Camphor discount, Other product discount, Coupon discount, GST tax, Order total
  let currRow = 10 + items.length;

  // Separate line totals between camphor items and other items
  let camphorSubtotal = 0;
  let otherSubtotal = 0;

  for (const item of items) {
    const isCamphor =
      (item.name && /camphor|karpooram/i.test(item.name)) ||
      (item as any).category === "camphor";
    const lineTotal = item.lineTotal != null ? item.lineTotal : item.unitPrice * item.quantity;
    if (isCamphor) {
      camphorSubtotal += lineTotal;
    } else {
      otherSubtotal += lineTotal;
    }
  }

  // Determine percentage rates (prefer store configuration, then order metadata, then computed ratio)
  let camphorRate = store?.camphorDiscount ?? (order as any).camphorDiscountRate ?? 0;
  if (!camphorRate && camphorSubtotal > 0 && order.camphorDiscount && order.camphorDiscount > 0) {
    camphorRate = Math.round((order.camphorDiscount / camphorSubtotal) * 100);
  }

  let otherRate = store?.otherDiscount ?? (order as any).otherDiscountRate ?? 0;
  if (!otherRate && otherSubtotal > 0 && order.otherDiscount && order.otherDiscount > 0) {
    otherRate = Math.round((order.otherDiscount / otherSubtotal) * 100);
  }

  // Determine discount amounts
  let camphorDiscountAmount = 0;
  if (order.camphorDiscount != null && order.camphorDiscount > 0) {
    camphorDiscountAmount = order.camphorDiscount;
  } else if (camphorRate > 0 && camphorSubtotal > 0) {
    camphorDiscountAmount = Math.round((camphorSubtotal * (camphorRate / 100)) * 100) / 100;
  }

  let otherDiscountAmount = 0;
  if (order.otherDiscount != null && order.otherDiscount > 0) {
    otherDiscountAmount = order.otherDiscount;
  } else if (otherRate > 0 && otherSubtotal > 0) {
    otherDiscountAmount = Math.round((otherSubtotal * (otherRate / 100)) * 100) / 100;
  }

  let couponDiscountAmount = (order as any).couponDiscount ?? 0;
  if (!couponDiscountAmount && order.couponCode && (order.discount || 0) > 0 && !order.camphorDiscount && !order.otherDiscount) {
    couponDiscountAmount = order.discount || 0;
  }

  // Reusable helper to render each summary metric row
  const renderSummaryMetric = (
    label: string,
    val: number,
    isDiscount = false
  ) => {
    ws.mergeCells(`F${currRow}:G${currRow}`);
    const row = ws.getRow(currRow);
    row.height = 20;

    for (let c = 6; c <= 7; c++) {
      const cell = row.getCell(c);
      cell.value = label;
      cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FF475569" } };
      cell.alignment = { horizontal: "right", vertical: "middle" };
    }

    const valueCell = row.getCell(8);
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
  ws.mergeCells(`F${currRow}:G${currRow}`);
  const grandRow = ws.getRow(currRow);
  grandRow.height = 28;
  const grandBorders = {
    top: { style: "thin" as const, color: { argb: "FF93C5FD" } },
    bottom: { style: "double" as const, color: { argb: "FF1E3A8A" } },
  };

  for (let c = 6; c <= 7; c++) {
    const cell = grandRow.getCell(c);
    cell.value = "Order total:";
    cell.font = { name: "Arial", size: 11, bold: true, color: { argb: "FF1E3A8A" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFF6FF" } };
    cell.alignment = { horizontal: "right", vertical: "middle" };
    cell.border = grandBorders;
  }

  const grandCell = grandRow.getCell(8);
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

  ws.mergeCells(`C${currRow}:H${currRow}`);
  for (let c = 3; c <= 8; c++) {
    const cell = remarkRow.getCell(c);
    cell.value = order.remark || "—";
    cell.font = { name: "Arial", size: 9, italic: true, color: { argb: "FF334155" } };
    cell.alignment = { horizontal: "left", vertical: "top" };
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
