import ExcelJS from "exceljs";
import type { IOrder } from "../models/order.model.js";

/**
 * Builds a professionally formatted Excel workbook (.xlsx) for an order (Rule 1, Rule 2, Rule 9).
 * Features:
 * - Brand banner with company header.
 * - Key order metadata (Order number, store, location, staff, status, GPS coordinates).
 * - Full line items table with quantities, rates, GST, and totals.
 * - Tax breakdown and final grand total.
 */
export async function generateOrderExcelBuffer(order: IOrder): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Gopal Karpooram Logistics";
  workbook.lastModifiedBy = "Gopal Karpooram System";
  workbook.created = new Date();
  workbook.modified = new Date();

  const sheet = workbook.addWorksheet(`Order ${order.orderNumber}`, {
    views: [{ showGridLines: true }],
    pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true },
  });

  // Set explicit column widths
  sheet.columns = [
    { key: "col1", width: 7 }, // S.No
    { key: "col2", width: 15 }, // Code
    { key: "col3", width: 36 }, // Product Description
    { key: "col4", width: 12 }, // Unit
    { key: "col5", width: 10 }, // Qty
    { key: "col6", width: 16 }, // Unit Price
    { key: "col7", width: 12 }, // GST Rate
    { key: "col8", width: 18 }, // Line Total
  ];

  // 1. Company Brand Header Banner (A1:H1 & A2:H2)
  sheet.mergeCells("A1:H1");
  const titleCell = sheet.getCell("A1");
  titleCell.value = "GOPAL KARPOORAM — SALES ORDER MANIFEST";
  titleCell.font = { name: "Arial", size: 14, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } }; // Deep Navy
  titleCell.alignment = { vertical: "middle", horizontal: "center" };
  sheet.getRow(1).height = 32;

  sheet.mergeCells("A2:H2");
  const subTitleCell = sheet.getCell("A2");
  subTitleCell.value = "Factory Direct Pooja & Pure Camphor Logistics | Official Order Details";
  subTitleCell.font = { name: "Arial", size: 9, italic: true, color: { argb: "FFE2E8F0" } };
  subTitleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
  subTitleCell.alignment = { vertical: "middle", horizontal: "center" };
  sheet.getRow(2).height = 20;

  sheet.addRow([]); // Blank spacer (Row 3)
  sheet.getRow(3).height = 8;

  // 2. Order Metadata Information Block
  const orderDate = order.date || new Date(order.createdAt).toISOString().slice(0, 10);
  const orderTime = new Date(order.createdAt).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const storeLocation = [order.state, order.district, order.city, order.area].filter(Boolean).join(", ");
  const mapsLink =
    order.mapsUrl ||
    (order.latitude && order.longitude ? `https://www.google.com/maps?q=${order.latitude},${order.longitude}` : "Recorded");

  const metaRows = [
    [
      { label: "Order Number:", val: order.orderNumber, bold: true },
      { label: "Date & Time:", val: `${orderDate} ${orderTime}` },
    ],
    [
      { label: "Store Name:", val: order.storeName, bold: true },
      { label: "Order Status:", val: order.status.toUpperCase(), bold: true },
    ],
    [
      { label: "Store Location:", val: storeLocation || "-" },
      { label: "Price Category:", val: order.agency || "Standard" },
    ],
    [
      { label: "Sales Staff:", val: order.staffName || "-" },
      { label: "GPS Proof:", val: mapsLink },
    ],
  ];

  metaRows.forEach((rowPair) => {
    const r = sheet.addRow([
      rowPair[0]!.label,
      "",
      rowPair[0]!.val,
      "",
      "",
      rowPair[1]!.label,
      "",
      rowPair[1]!.val,
    ]);

    // Merge A:B for label 1, C:E for value 1
    const rowNum = r.number;
    sheet.mergeCells(`A${rowNum}:B${rowNum}`);
    sheet.mergeCells(`C${rowNum}:E${rowNum}`);
    sheet.mergeCells(`F${rowNum}:G${rowNum}`);

    // Style left label
    const l1 = sheet.getCell(`A${rowNum}`);
    l1.font = { name: "Arial", size: 9, bold: true, color: { argb: "FF475569" } };
    l1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };

    // Style left val
    const v1 = sheet.getCell(`C${rowNum}`);
    v1.font = { name: "Arial", size: 9, bold: Boolean(rowPair[0]!.bold), color: { argb: "FF0F172A" } };

    // Style right label
    const l2 = sheet.getCell(`F${rowNum}`);
    l2.font = { name: "Arial", size: 9, bold: true, color: { argb: "FF475569" } };
    l2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };

    // Style right val
    const v2 = sheet.getCell(`H${rowNum}`);
    v2.font = { name: "Arial", size: 9, bold: Boolean(rowPair[1]!.bold), color: { argb: "FF0F172A" } };

    sheet.getRow(rowNum).height = 20;
  });

  sheet.addRow([]); // Blank spacer (Row 8)
  sheet.getRow(sheet.rowCount).height = 10;

  // 3. Items Ordered Table Header (Row 9)
  const headerRow = sheet.addRow([
    "S.No",
    "Item Code",
    "Product Description",
    "Unit",
    "Quantity",
    "Unit Price (₹)",
    "GST Rate",
    "Line Total (₹)",
  ]);
  headerRow.height = 24;

  headerRow.eachCell((cell, colNum) => {
    cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF334155" } }; // Slate 700
    cell.alignment = {
      vertical: "middle",
      horizontal: colNum === 3 ? "left" : colNum === 6 || colNum === 8 ? "right" : "center",
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF94A3B8" } },
      bottom: { style: "medium", color: { argb: "FF0F172A" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  });

  // 4. Line Items Rows
  const startLineRow = sheet.rowCount + 1;
  order.lines.forEach((line, idx) => {
    const isEven = idx % 2 === 1;
    const currentLineTotal = line.lineTotal || (line.unitPrice * line.quantity);
    const itemRow = sheet.addRow([
      idx + 1,
      line.code || "-",
      line.name,
      line.unit || "pack",
      line.quantity,
      line.unitPrice,
      `${line.gstRate}%`,
      currentLineTotal,
    ]);
    const currentRowNum = itemRow.number;
    itemRow.height = 20;

    itemRow.eachCell((cell, colNum) => {
      cell.font = { name: "Arial", size: 9, color: { argb: "FF0F172A" } };
      cell.alignment = {
        vertical: "middle",
        horizontal: colNum === 3 ? "left" : colNum === 6 || colNum === 8 ? "right" : "center",
      };
      if (isEven) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
      }
      cell.border = {
        top: { style: "thin", color: { argb: "FFE2E8F0" } },
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        left: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };

      // Currency formatting for price and line total
      if (colNum === 6 || colNum === 8) {
        cell.numFmt = "₹#,##0.00";
      }
    });

    // Provide dynamic formula for Line Total: =E{row}*F{row}
    const lineTotalCell = itemRow.getCell(8);
    lineTotalCell.value = {
      formula: `E${currentRowNum}*F${currentRowNum}`,
      result: currentLineTotal,
    };
  });
  const endLineRow = sheet.rowCount;

  // 5. Summary & Totals Block (Rule 1 & Rule 9: Accurate statutory GST & clean discount)
  const calculatedSubtotal = Math.round(
    order.lines.reduce((sum, line) => sum + (line.lineTotal || line.unitPrice * line.quantity), 0) * 100
  ) / 100;
  const calculatedGst = Math.round(
    order.lines.reduce(
      (sum, line) => sum + ((line.lineTotal || line.unitPrice * line.quantity) * (line.gstRate / 100)),
      0
    ) * 100
  ) / 100;
  const discount = Math.round(Math.min(order.discount || 0, calculatedSubtotal) * 100) / 100;
  const calculatedGrandTotal = Math.round((calculatedSubtotal - discount + calculatedGst) * 100) / 100;

  const hasItems = endLineRow >= startLineRow;
  const subtotalRowIndex = endLineRow + 1;
  const discountRowIndex = discount > 0 ? subtotalRowIndex + 1 : 0;
  const gstRowIndex = discount > 0 ? subtotalRowIndex + 2 : subtotalRowIndex + 1;

  const summaryRows: Array<{
    label: string;
    value: ExcelJS.CellValue;
    bold: boolean;
    numFmt: string;
  }> = [
    {
      label: "Subtotal:",
      value: hasItems
        ? { formula: `SUM(H${startLineRow}:H${endLineRow})`, result: calculatedSubtotal }
        : calculatedSubtotal,
      bold: false,
      numFmt: "₹#,##0.00",
    },
  ];

  if (discount > 0) {
    summaryRows.push({
      label: `Coupon Discount (${order.couponCode || "COUPON"}):`,
      value: discount,
      bold: false,
      numFmt: "-₹#,##0.00",
    });
  }

  summaryRows.push({
    label: "GST Tax:",
    value: calculatedGst,
    bold: false,
    numFmt: "₹#,##0.00",
  });

  summaryRows.push({
    label: "GRAND TOTAL:",
    value: discount > 0
      ? { formula: `H${subtotalRowIndex}-H${discountRowIndex}+H${gstRowIndex}`, result: calculatedGrandTotal }
      : { formula: `H${subtotalRowIndex}+H${gstRowIndex}`, result: calculatedGrandTotal },
    bold: true,
    numFmt: "₹#,##0.00",
  });

  summaryRows.forEach((item, sIdx) => {
    const isGrandTotal = sIdx === summaryRows.length - 1;
    const r = sheet.addRow(["", "", "", "", "", item.label, "", ""]);
    const rowNum = r.number;
    sheet.mergeCells(`F${rowNum}:G${rowNum}`);

    const labelCell = sheet.getCell(`F${rowNum}`);
    labelCell.font = {
      name: "Arial",
      size: isGrandTotal ? 11 : 9.5,
      bold: true,
      color: { argb: isGrandTotal ? "FF1E3A8A" : "FF475569" },
    };
    labelCell.alignment = { vertical: "middle", horizontal: "right" };

    const valCell = sheet.getCell(`H${rowNum}`);
    valCell.value = item.value;
    valCell.font = {
      name: "Arial",
      size: isGrandTotal ? 12 : 9.5,
      bold: true,
      color: { argb: isGrandTotal ? "FF1E3A8A" : "FF0F172A" },
    };
    valCell.alignment = { vertical: "middle", horizontal: "right" };
    valCell.numFmt = item.numFmt;

    if (isGrandTotal) {
      r.height = 28;
      labelCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFF6FF" } }; // Light Blue
      valCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFF6FF" } };
      labelCell.border = {
        top: { style: "thin", color: { argb: "FF93C5FD" } },
        bottom: { style: "double", color: { argb: "FF1E3A8A" } },
      };
      valCell.border = {
        top: { style: "thin", color: { argb: "FF93C5FD" } },
        bottom: { style: "double", color: { argb: "FF1E3A8A" } },
        right: { style: "thin", color: { argb: "FF93C5FD" } },
      };
    } else {
      r.height = 20;
    }
  });

  // 6. Optional Remarks / Notes
  if (order.remark) {
    sheet.addRow([]);
    const remarkRow = sheet.addRow(["Remark:", "", order.remark]);
    const rNum = remarkRow.number;
    sheet.mergeCells(`C${rNum}:H${rNum}`);
    sheet.getCell(`A${rNum}`).font = { name: "Arial", size: 9, bold: true, color: { argb: "FF64748B" } };
    sheet.getCell(`C${rNum}`).font = { name: "Arial", size: 9, italic: true, color: { argb: "FF334155" } };
  }

  // Generate buffer
  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
