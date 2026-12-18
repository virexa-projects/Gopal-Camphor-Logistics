import ExcelJS from "exceljs";
import {
  applyOrderRoundOff,
  computeOrderGstSlabs,
  computeOrderLineBreakdowns,
  normalizeOrderDiscounts,
} from "./order-totals.js";
import {
  applyBoxBorders,
  buildOrderExcelHeaderSection,
  formatTallyDate,
  resolveCompanyDefaults,
  type OrderExcelCompanyMeta,
} from "./order-excel-layout.js";
import { numberToIndianWords } from "./number-to-words.js";

export interface OrderItemMeta {
  productId?: string | undefined;
  code?: string | undefined;
  productNo?: string | undefined;
  hsn?: string | undefined;
  category?: string | undefined;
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
  orderType?: "order" | "visit" | undefined;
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
  roundOff?: number | undefined;
  total: number;
  couponCode?: string | undefined;
  remark?: string | undefined;
  status?: string | undefined;
  visitLocation?: string | undefined;
  latitude?: number | undefined;
  longitude?: number | undefined;
}

const TALLY_COLUMN_WIDTHS: Record<number, number> = {
  1: 3.54296875,
  2: 5.7265625,
  9: 8.08984375,
  10: 9.81640625,
  11: 11.08984375,
  12: 6.7265625,
  13: 4.6328125,
  14: 6.36328125,
  15: 11.7265625,
};

function formatTallySlabRate(rate: number): string {
  return Number.isInteger(rate) ? String(rate) : rate.toFixed(2);
}

function buildItemDescription(item: OrderItemMeta): string {
  const prodNo = (item.productNo || "").trim();
  const code = (item.code || "").trim();
  const name = (item.name || "").trim();
  const baseDesc =
    prodNo && !name.toUpperCase().includes(prodNo.toUpperCase()) ? `${prodNo} ${name}` : name;
  return code && !baseDesc.toUpperCase().includes(code.toUpperCase())
    ? `${baseDesc} (${code})`
    : baseDesc;
}

function applyItemGridRowBorders(
  ws: ExcelJS.Worksheet,
  rowNum: number,
  options: { isFirstRow?: boolean; mergeCols: "B:H" | "C:H" }
): void {
  const colsToOutline =
    options.mergeCols === "B:H"
      ? [1, 9, 10, 11, 12, 13, 14, 15]
      : [1, 2, 9, 10, 11, 12, 13, 14, 15];

  for (const col of colsToOutline) {
    applyBoxBorders(ws, rowNum, col, rowNum, col, {
      left: true,
      right: true,
      top: options.isFirstRow,
    });
  }

  const descStart = options.mergeCols === "B:H" ? 2 : 3;
  applyBoxBorders(ws, rowNum, descStart, rowNum, 8, {
    left: true,
    right: true,
    top: options.isFirstRow,
  });
}

/**
 * Builds the 100% Tally-identical "SALES ORDER" spreadsheet (.xlsx) for single-order downloads,
 * leaving unavailable optional Tally metadata cleanly blank.
 */
export async function generateOrderExcelBuffer(
  rawOrder: OrderExcelData,
  store?: StoreMeta | null,
  companyInput?: OrderExcelCompanyMeta | null
): Promise<Buffer> {
  const order = normalizeOrderDiscounts(rawOrder);
  const company = resolveCompanyDefaults(companyInput);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = company.companyName;
  workbook.created = new Date();

  const ws = workbook.addWorksheet("SALES ORDER", {
    views: [{ showGridLines: true }],
    pageSetup: {
      orientation: "portrait",
      fitToPage: false,
      fitToWidth: 1,
      fitToHeight: 1,
      margins: { left: 0.7, right: 0.7, top: 0.75, bottom: 0.75, header: 0.3, footer: 0.3 },
    },
  });
  ws.properties.defaultRowHeight = 14.5;

  for (const [colIdx, width] of Object.entries(TALLY_COLUMN_WIDTHS)) {
    ws.getColumn(Number(colIdx)).width = width;
  }

  buildOrderExcelHeaderSection(ws, order, store, company);

  const items = order.lines || [];
  const camphorDisc = Math.round((order.camphorDiscount ?? 0) * 100) / 100;
  const otherDisc = Math.round((order.otherDiscount ?? 0) * 100) / 100;
  const totalDisc = Math.round((order.discount ?? 0) * 100) / 100;
  const breakdowns = computeOrderLineBreakdowns(items, camphorDisc, otherDisc, totalDisc);
  const dueOnDate = formatTallyDate(order.date || order.createdAt);

  let currRow = 31;
  let calculatedSubtotal = 0;

  if (items.length === 0) {
    ws.mergeCells(`B${currRow}:H${currRow}`);
    const row = ws.getRow(currRow);
    row.getCell(2).value = "Store Visited — No Order";
    row.getCell(2).font = { name: "Arial", size: 10, bold: true };
    row.getCell(2).alignment = { vertical: "top", wrapText: true };
    row.getCell(2).numFmt = "@";
    applyItemGridRowBorders(ws, currRow, { isFirstRow: true, mergeCols: "B:H" });
    currRow++;
  } else {
    items.forEach((item, index) => {
      const b = breakdowns[index];
      const rawLineAmt =
        item.lineTotal != null ? item.lineTotal : (Number(item.unitPrice) || 0) * (Number(item.quantity) || 0);
      calculatedSubtotal += rawLineAmt;
      const lineTaxable = b ? b.taxableAmount : Math.round(rawLineAmt * 100) / 100;
      const unitLabel = (item.unit || "UNIT").replace(/"/g, "").trim() || "UNIT";
      const descText = buildItemDescription(item);

      const row = ws.getRow(currRow);
      if (descText.length > 48) {
        row.height = Math.ceil(descText.length / 48) * 14.5;
      }

      row.getCell(1).value = index + 1;
      row.getCell(1).font = { name: "Arial", size: 10 };
      row.getCell(1).alignment = { horizontal: "right", vertical: "top" };
      row.getCell(1).numFmt = "0";

      ws.mergeCells(`B${currRow}:H${currRow}`);
      row.getCell(2).value = descText;
      row.getCell(2).font = { name: "Arial", size: 10, bold: true };
      row.getCell(2).alignment = { vertical: "top", wrapText: true };
      row.getCell(2).numFmt = "@";

      row.getCell(9).value = (item.hsn || "").trim();
      row.getCell(9).font = { name: "Arial", size: 9 };
      row.getCell(9).alignment = { vertical: "top" };
      row.getCell(9).numFmt = "@";

      row.getCell(10).value = dueOnDate;
      row.getCell(10).font = { name: "Arial", size: 10, italic: true };
      row.getCell(10).alignment = { horizontal: "right", vertical: "top" };
      row.getCell(10).numFmt = "@";

      row.getCell(11).value = Number(item.quantity) || 0;
      row.getCell(11).font = { name: "Arial", size: 10, bold: true };
      row.getCell(11).alignment = { horizontal: "right", vertical: "top" };
      row.getCell(11).numFmt = `0.000 "${unitLabel}"`;

      row.getCell(12).value = Number(item.unitPrice) || 0;
      row.getCell(12).font = { name: "Arial", size: 9 };
      row.getCell(12).alignment = { horizontal: "right", vertical: "top" };
      row.getCell(12).numFmt = "0.00";

      row.getCell(13).value = unitLabel;
      row.getCell(13).font = { name: "Arial", size: 9 };
      row.getCell(13).alignment = { horizontal: "right", vertical: "top" };

      const lineDiscRate = b ? b.discountRate : 0;
      row.getCell(14).value = lineDiscRate > 0 ? lineDiscRate : "";
      row.getCell(14).font = { name: "Arial", size: 9 };
      row.getCell(14).alignment = { horizontal: "right", vertical: "top" };
      row.getCell(14).numFmt = lineDiscRate > 0 ? '0.##" %"' : "@";

      row.getCell(15).value = lineTaxable;
      row.getCell(15).font = { name: "Arial", size: 10, bold: true };
      row.getCell(15).alignment = { horizontal: "right", vertical: "top" };
      row.getCell(15).numFmt = "0.00";

      applyItemGridRowBorders(ws, currRow, { isFirstRow: index === 0, mergeCols: "B:H" });
      currRow++;

      const specText = (item.specification || "").trim();
      if (specText) {
        const specRow = ws.getRow(currRow);
        if (specText.length > 48) {
          specRow.height = Math.ceil(specText.length / 48) * 14.5;
        }
        ws.mergeCells(`B${currRow}:H${currRow}`);
        specRow.getCell(2).value = specText;
        specRow.getCell(2).font = { name: "Arial", size: 10, bold: true };
        specRow.getCell(2).alignment = { vertical: "top", wrapText: true };
        specRow.getCell(2).numFmt = "@";
        applyItemGridRowBorders(ws, currRow, { mergeCols: "B:H" });
        currRow++;
      }
    });
  }

  // Totals & Taxes
  const effectiveSubtotal = order.subtotal != null ? order.subtotal : Math.round(calculatedSubtotal * 100) / 100;
  const effectiveDiscount = totalDisc > 0 ? totalDisc : camphorDisc + otherDisc + (order.couponDiscount || 0);
  const taxableSubtotal = Math.max(0, Math.round((effectiveSubtotal - effectiveDiscount) * 100) / 100);
  const effectiveGst = order.gst != null ? order.gst : 0;
  const gstSlabs = computeOrderGstSlabs(items, camphorDisc, otherDisc, effectiveDiscount);
  const { roundOff, total: roundedGrandTotal } = applyOrderRoundOff(taxableSubtotal + effectiveGst);

  // Subtotal row (Row 65 equivalent)
  const subRow = ws.getRow(currRow);
  ws.mergeCells(`B${currRow}:H${currRow}`);
  subRow.getCell(2).value = "";
  subRow.getCell(15).value = taxableSubtotal;
  subRow.getCell(15).font = { name: "Arial", size: 10 };
  subRow.getCell(15).alignment = { horizontal: "right", vertical: "top" };
  subRow.getCell(15).numFmt = "0.00";
  applyItemGridRowBorders(ws, currRow, { mergeCols: "B:H" });
  applyBoxBorders(ws, currRow, 15, currRow, 15, { top: true, left: true, right: true });
  currRow++;

  const writeTaxOrRoundRow = (
    leftNote: string,
    label: string,
    amount: number,
    numFmt = "0.00"
  ) => {
    const r = ws.getRow(currRow);
    r.getCell(1).value = "";
    r.getCell(1).numFmt = "@";
    r.getCell(2).value = leftNote;
    r.getCell(2).font = { name: "Arial", size: 9, italic: true };
    r.getCell(2).alignment = { vertical: "top" };
    r.getCell(2).numFmt = "@";

    ws.mergeCells(`C${currRow}:H${currRow}`);
    r.getCell(3).value = label;
    r.getCell(3).font = { name: "Arial", size: 10, bold: true, italic: true };
    r.getCell(3).alignment = { horizontal: "right", vertical: "top" };
    r.getCell(3).numFmt = "@";

    r.getCell(15).value = amount;
    r.getCell(15).font = { name: "Arial", size: 10, bold: true };
    r.getCell(15).alignment = { horizontal: "right", vertical: "top" };
    r.getCell(15).numFmt = numFmt;

    applyItemGridRowBorders(ws, currRow, { mergeCols: "C:H" });
    currRow++;
  };

  if (gstSlabs.length > 0) {
    for (const slab of gstSlabs) {
      writeTaxOrRoundRow("", `OUTPUT CGST @ ${formatTallySlabRate(slab.cgstRate)} %`, slab.cgstAmount);
      writeTaxOrRoundRow("", `OUTPUT SGST @ ${formatTallySlabRate(slab.sgstRate)} %`, slab.sgstAmount);
    }
  } else if (effectiveGst > 0) {
    const halfGst = Math.round((effectiveGst / 2) * 100) / 100;
    writeTaxOrRoundRow("", "OUTPUT CGST", halfGst);
    writeTaxOrRoundRow("", "OUTPUT SGST", Math.round((effectiveGst - halfGst) * 100) / 100);
  }

  // Round Off row (Row 70 equivalent)
  const roundPrefix = roundOff < 0 ? "Less :" : roundOff > 0 ? "Add :" : "";
  writeTaxOrRoundRow(roundPrefix, "ROUND OFF.", roundOff, "+0.00;-0.00;0.00");

  // Grand Total row (Row 71 equivalent)
  const totalRow = ws.getRow(currRow);
  totalRow.height = 15.5;
  totalRow.getCell(1).value = "";
  totalRow.getCell(1).numFmt = "@";
  ws.mergeCells(`B${currRow}:H${currRow}`);
  totalRow.getCell(2).value = "Total";
  totalRow.getCell(2).font = { name: "Arial", size: 9 };
  totalRow.getCell(2).alignment = { horizontal: "right", vertical: "top" };
  totalRow.getCell(2).numFmt = "@";

  totalRow.getCell(15).value = roundedGrandTotal;
  totalRow.getCell(15).font = { name: "Arial", size: 12, bold: true };
  totalRow.getCell(15).alignment = { horizontal: "right", vertical: "top" };
  totalRow.getCell(15).numFmt = '"₹ "0.00';

  for (const col of [1, 9, 10, 11, 12, 13, 14, 15]) {
    applyBoxBorders(ws, currRow, col, currRow, col, { top: true, bottom: true, left: true, right: true });
  }
  applyBoxBorders(ws, currRow, 2, currRow, 8, { top: true, bottom: true, left: true, right: true });
  currRow++;

  // Tally Footer Rows (Rows 72–76 equivalent)
  const rWordsHdr = currRow;
  ws.mergeCells(`A${rWordsHdr}:F${rWordsHdr}`);
  ws.getCell(`A${rWordsHdr}`).value = "Amount Chargeable (in words)";
  ws.getCell(`A${rWordsHdr}`).font = { name: "Arial", size: 9 };
  ws.getCell(`A${rWordsHdr}`).alignment = { vertical: "top" };
  ws.getCell(`A${rWordsHdr}`).numFmt = "@";
  ws.mergeCells(`G${rWordsHdr}:O${rWordsHdr}`);
  ws.getCell(`G${rWordsHdr}`).value = "E. & O.E";
  ws.getCell(`G${rWordsHdr}`).font = { name: "Arial", size: 9, italic: true };
  ws.getCell(`G${rWordsHdr}`).alignment = { horizontal: "right", vertical: "top" };
  ws.getCell(`G${rWordsHdr}`).numFmt = "@";
  applyBoxBorders(ws, rWordsHdr, 1, rWordsHdr, 6, { top: true, left: true });
  applyBoxBorders(ws, rWordsHdr, 7, rWordsHdr, 15, { top: true, right: true });

  const rWordsVal = currRow + 1;
  const wordsText = numberToIndianWords(roundedGrandTotal);
  if (wordsText.length > 42) {
    ws.getRow(rWordsVal).height = Math.ceil(wordsText.length / 42) * 14.5;
  }
  ws.mergeCells(`A${rWordsVal}:F${rWordsVal}`);
  ws.getCell(`A${rWordsVal}`).value = wordsText;
  ws.getCell(`A${rWordsVal}`).font = { name: "Arial", size: 9, bold: true };
  ws.getCell(`A${rWordsVal}`).alignment = { vertical: "top", wrapText: true };
  ws.getCell(`A${rWordsVal}`).numFmt = "@";
  ws.mergeCells(`G${rWordsVal}:O${rWordsVal}`);
  ws.getCell(`G${rWordsVal}`).value = `for ${company.companyName}`;
  ws.getCell(`G${rWordsVal}`).font = { name: "Arial", size: 9, bold: true };
  ws.getCell(`G${rWordsVal}`).alignment = { vertical: "top" };
  ws.getCell(`G${rWordsVal}`).numFmt = "@";
  applyBoxBorders(ws, rWordsVal, 1, rWordsVal, 6, { left: true });
  applyBoxBorders(ws, rWordsVal, 7, rWordsVal, 15, { top: true, left: true, right: true });

  const rPan = currRow + 2;
  ws.mergeCells(`A${rPan}:C${rPan}`);
  ws.getCell(`A${rPan}`).value = "Company's PAN:";
  ws.getCell(`A${rPan}`).font = { name: "Arial", size: 9 };
  ws.getCell(`A${rPan}`).alignment = { vertical: "top" };
  ws.getCell(`A${rPan}`).numFmt = "@";
  ws.mergeCells(`D${rPan}:F${rPan}`);
  ws.getCell(`D${rPan}`).value = company.pan;
  ws.getCell(`D${rPan}`).font = { name: "Arial", size: 9, bold: true };
  ws.getCell(`D${rPan}`).alignment = { vertical: "top" };
  ws.getCell(`D${rPan}`).numFmt = "@";
  applyBoxBorders(ws, rPan, 1, rPan, 6, { left: true });
  applyBoxBorders(ws, rPan, 7, rPan, 15, { left: true, right: true });

  const rSign = currRow + 3;
  ws.mergeCells(`A${rSign}:F${rSign}`);
  ws.getCell(`A${rSign}`).value = "";
  ws.getCell(`A${rSign}`).font = { name: "Arial", size: 9 };
  ws.getCell(`A${rSign}`).alignment = { vertical: "top", wrapText: true };
  ws.getCell(`A${rSign}`).numFmt = "@";
  ws.mergeCells(`G${rSign}:O${rSign}`);
  ws.getCell(`G${rSign}`).value = "Authorised Signatory";
  ws.getCell(`G${rSign}`).font = { name: "Arial", size: 9 };
  ws.getCell(`G${rSign}`).alignment = { horizontal: "right", vertical: "top" };
  ws.getCell(`G${rSign}`).numFmt = "@";
  applyBoxBorders(ws, rSign, 1, rSign, 6, { left: true, bottom: true });
  applyBoxBorders(ws, rSign, 7, rSign, 15, { left: true, right: true, bottom: true });

  const rGen = currRow + 4;
  ws.mergeCells(`A${rGen}:O${rGen}`);
  ws.getCell(`A${rGen}`).value = "This is a Computer Generated Document";
  ws.getCell(`A${rGen}`).font = { name: "Arial", size: 9 };
  ws.getCell(`A${rGen}`).alignment = { horizontal: "center", vertical: "top" };
  ws.getCell(`A${rGen}`).numFmt = "@";
  applyBoxBorders(ws, rGen, 1, rGen, 15, { top: true });

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
