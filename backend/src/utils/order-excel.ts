import ExcelJS from "exceljs";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import type { IOrder } from "../models/order.model.js";
import { numberToIndianWords } from "./number-to-words.js";

interface StoreMeta {
  address?: string | undefined;
  contactPhone?: string | undefined;
  gst?: string | undefined;
  camphorDiscount?: number | undefined;
  otherDiscount?: number | undefined;
}

/**
 * Resolves the path to the official GST Sales Invoice Excel template.
 * Tries multiple relative/absolute candidate paths so it resolves in dev, prod, and Docker.
 */
function resolveTemplatePath(): string | null {
  const candidates = [
    path.resolve(process.cwd(), "templates/invoice-template.xlsx"),
    path.resolve(process.cwd(), "backend/templates/invoice-template.xlsx"),
    fileURLToPath(new URL("../../templates/invoice-template.xlsx", import.meta.url)),
    fileURLToPath(new URL("../../../templates/invoice-template.xlsx", import.meta.url)),
    "d:/downloads/INVOICE FORMAT.xlsx",
  ];

  for (const c of candidates) {
    if (fs.existsSync(c)) {
      return c;
    }
  }
  return null;
}

/**
 * Formats a Date object or YYYY-MM-DD string to "D-MMM-YY" (e.g. "18-Nov-26").
 */
function formatShortDate(d: string | Date | undefined): string {
  if (!d) return "";
  const dateObj = typeof d === "string" ? new Date(d) : d;
  if (isNaN(dateObj.getTime())) return "";

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const day = dateObj.getDate();
  const month = months[dateObj.getMonth()];
  const year = String(dateObj.getFullYear()).slice(-2);
  return `${day}-${month}-${year}`;
}

/**
 * Resolves standard HSN/SAC code for the product.
 */
function resolveHsnCode(name: string, code?: string): string {
  if (code && /^\d{6,8}$/.test(code.trim())) {
    return code.trim();
  }
  const lower = name.toLowerCase();
  if (lower.includes("camphor") || lower.includes("karpooram")) {
    return "29142922";
  }
  if (lower.includes("powder") || lower.includes("dhoop")) {
    return "12119050";
  }
  if (lower.includes("kumkum")) {
    return "33049940";
  }
  return "29142922";
}

/**
 * Builds the official GST Sales Invoice Excel workbook (.xlsx) matching the exact
 * layout, typography, borders, and calculations of INVOICE FORMAT.xlsx (Rule 1, Rule 9).
 *
 * If a field has no data, it is left completely empty ("") as requested by the user.
 */
export async function generateOrderExcelBuffer(
  order: IOrder,
  store?: StoreMeta | null
): Promise<Buffer> {
  const templatePath = resolveTemplatePath();

  if (!templatePath) {
    throw new Error("Invoice template file (invoice-template.xlsx) not found on server");
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(templatePath);

  const sheet = workbook.getWorksheet(1) || workbook.worksheets[0];
  if (!sheet) {
    throw new Error("Invalid invoice template: Sheet 1 not found");
  }

  // 1. Header Order Info
  sheet.getCell("G4").value = order.orderNumber || "";
  sheet.getCell("J4").value = formatShortDate(order.date || order.createdAt);

  // Clear optional delivery / reference fields if no data
  sheet.getCell("G6").value = "";
  sheet.getCell("J6").value = "";
  sheet.getCell("G8").value = "";
  sheet.getCell("J8").value = "";

  // 2. Consignee (Ship to) - Rows 10 to 18
  const storeAddress = store?.address || order.area || "";
  const storeCityDistrict = [order.district, order.city].filter(Boolean).join(", ");
  const storePhone = store?.contactPhone ? `PH.NO: ${store.contactPhone}` : "";
  const storeStateStr = order.state ? `${order.state}, Code : 33` : "Tamil Nadu, Code : 33";
  const storeGst = store?.gst || "";

  sheet.getCell("A10").value = order.storeName || "";
  sheet.getCell("A11").value = storeAddress;
  sheet.getCell("A12").value = order.area && order.area !== storeAddress ? order.area : "";
  sheet.getCell("A13").value = storeCityDistrict;
  sheet.getCell("A14").value = storePhone;
  sheet.getCell("A15").value = "";
  sheet.getCell("A16").value =
    order.visitLocation && order.visitLocation !== "Not captured"
      ? `Visit: ${order.visitLocation}`
      : "";
  sheet.getCell("D17").value = storeGst;
  sheet.getCell("D18").value = storeStateStr;

  sheet.getCell("G10").value = "";
  sheet.getCell("J10").value = "";
  sheet.getCell("G12").value = "";
  sheet.getCell("J12").value = "";
  sheet.getCell("G14").value = "";
  sheet.getCell("J14").value = order.city || "";
  sheet.getCell("G16").value = "";

  // 3. Buyer (Bill to) - Rows 20 to 28
  sheet.getCell("A20").value = order.storeName || "";
  sheet.getCell("A21").value = storeAddress;
  sheet.getCell("A22").value = order.area && order.area !== storeAddress ? order.area : "";
  sheet.getCell("A23").value = storeCityDistrict;
  sheet.getCell("A24").value = storePhone;
  sheet.getCell("A25").value = "";
  sheet.getCell("A26").value = "";
  sheet.getCell("D27").value = storeGst;
  sheet.getCell("D28").value = storeStateStr;

  // 4. Populate Line Items (Rows 31 to 62, max 32 items)
  const items = order.lines || [];
  let calculatedSubtotal = 0;

  // Tax breakdown buckets: keyed by gstRate (e.g. 5, 18, 12)
  const taxBuckets: Record<number, { taxable: number; hsnSet: Set<string> }> = {};
  const hsnBuckets: Record<
    string,
    { hsn: string; taxable: number; gstRate: number }
  > = {};

  const camphorRate = order.camphorDiscount ?? store?.camphorDiscount ?? 0;
  const otherRate = order.otherDiscount ?? store?.otherDiscount ?? 0;

  for (let i = 0; i < 32; i++) {
    const rowNum = 31 + i;
    const item = items[i];

    if (item) {
      const isCamphor =
        item.name.toLowerCase().includes("camphor") ||
        item.name.toLowerCase().includes("karpooram");
      const discPercent = isCamphor ? camphorRate : otherRate;
      const hsnCode = resolveHsnCode(item.name, item.code);
      const rawLineTotal = item.unitPrice * item.quantity;
      const lineDiscount = Math.round(rawLineTotal * (discPercent / 100) * 100) / 100;
      const lineNet = Math.round((rawLineTotal - lineDiscount) * 100) / 100;

      calculatedSubtotal += lineNet;

      // Group taxes
      const gstRate = item.gstRate || 0;
      if (!taxBuckets[gstRate]) {
        taxBuckets[gstRate] = { taxable: 0, hsnSet: new Set() };
      }
      taxBuckets[gstRate]!.taxable += lineNet;
      taxBuckets[gstRate]!.hsnSet.add(hsnCode);

      // Group by HSN
      if (!hsnBuckets[hsnCode]) {
        hsnBuckets[hsnCode] = { hsn: hsnCode, taxable: 0, gstRate };
      }
      hsnBuckets[hsnCode]!.taxable += lineNet;

      sheet.getCell(`A${rowNum}`).value = i + 1;
      sheet.getCell(`B${rowNum}`).value = item.name;
      sheet.getCell(`I${rowNum}`).value = hsnCode;
      sheet.getCell(`J${rowNum}`).value = item.quantity;
      sheet.getCell(`K${rowNum}`).value = item.unitPrice;
      sheet.getCell(`L${rowNum}`).value = (item.unit || "UNIT").toUpperCase();
      sheet.getCell(`M${rowNum}`).value = discPercent > 0 ? discPercent : "";
      sheet.getCell(`N${rowNum}`).value = lineNet;
    } else {
      // Clear empty field as requested
      sheet.getCell(`A${rowNum}`).value = "";
      sheet.getCell(`B${rowNum}`).value = "";
      sheet.getCell(`I${rowNum}`).value = "";
      sheet.getCell(`J${rowNum}`).value = "";
      sheet.getCell(`K${rowNum}`).value = "";
      sheet.getCell(`L${rowNum}`).value = "";
      sheet.getCell(`M${rowNum}`).value = "";
      sheet.getCell(`N${rowNum}`).value = "";
    }
  }

  calculatedSubtotal = Math.round(calculatedSubtotal * 100) / 100;
  sheet.getCell("N63").value = calculatedSubtotal;

  // 5. Output Taxes (Rows 64 to 67)
  let totalTax = 0;
  const ratesPresent = Object.keys(taxBuckets)
    .map(Number)
    .filter((r) => r > 0)
    .sort((a, b) => b - a); // e.g. [18, 5]

  // Slot 1: Row 64 & 65 (highest rate, e.g. 18% -> CGST 9% & SGST 9%, or 5%)
  const rate1 = ratesPresent[0];
  if (rate1) {
    const halfRate = rate1 / 2;
    const taxable1 = taxBuckets[rate1]!.taxable;
    const taxAmt = Math.round(taxable1 * (halfRate / 100) * 100) / 100;
    sheet.getCell("C64").value = `OUTPUT CGST @ ${halfRate} %`;
    sheet.getCell("N64").value = taxAmt;
    sheet.getCell("C65").value = `OUTPUT SGST @ ${halfRate} %`;
    sheet.getCell("N65").value = taxAmt;
    totalTax += taxAmt * 2;
  } else {
    sheet.getCell("C64").value = "";
    sheet.getCell("N64").value = "";
    sheet.getCell("C65").value = "";
    sheet.getCell("N65").value = "";
  }

  // Slot 2: Row 66 & 67 (second rate, e.g. 5% -> CGST 2.5% & SGST 2.5%)
  const rate2 = ratesPresent[1];
  if (rate2) {
    const halfRate = rate2 / 2;
    const taxable2 = taxBuckets[rate2]!.taxable;
    const taxAmt = Math.round(taxable2 * (halfRate / 100) * 100) / 100;
    sheet.getCell("C66").value = `OUTPUT CGST @ ${halfRate.toFixed(2)} %`;
    sheet.getCell("N66").value = taxAmt;
    sheet.getCell("C67").value = `OUTPUT SGST @ ${halfRate.toFixed(2)} %`;
    sheet.getCell("N67").value = taxAmt;
    totalTax += taxAmt * 2;
  } else {
    sheet.getCell("C66").value = "";
    sheet.getCell("N66").value = "";
    sheet.getCell("C67").value = "";
    sheet.getCell("N67").value = "";
  }

  // Row 68: Round Off
  totalTax = Math.round(totalTax * 100) / 100;
  const rawGrandTotal = calculatedSubtotal + totalTax;
  const finalGrandTotal = Math.round(rawGrandTotal);
  const roundOff = Math.round((finalGrandTotal - rawGrandTotal) * 100) / 100;

  sheet.getCell("C68").value = "ROUND OFF.";
  sheet.getCell("N68").value = roundOff !== 0 ? roundOff : 0;

  // Row 69: Total
  sheet.getCell("N69").value = finalGrandTotal;

  // Row 71: Words
  sheet.getCell("A71").value = numberToIndianWords(finalGrandTotal);

  // 6. HSN Summary Table (Rows 74 to 76)
  const hsnList = Object.values(hsnBuckets);
  let totalHsnTaxable = 0;
  let totalHsnCgst = 0;
  let totalHsnSgst = 0;

  for (let idx = 0; idx < 3; idx++) {
    const rowNum = 74 + idx;
    const hsnData = hsnList[idx];

    if (hsnData) {
      const halfRate = hsnData.gstRate / 2;
      const cgstAmt = Math.round(hsnData.taxable * (halfRate / 100) * 100) / 100;
      const sgstAmt = Math.round(hsnData.taxable * (halfRate / 100) * 100) / 100;
      const lineTax = Math.round((cgstAmt + sgstAmt) * 100) / 100;

      totalHsnTaxable += hsnData.taxable;
      totalHsnCgst += cgstAmt;
      totalHsnSgst += sgstAmt;

      sheet.getCell(`A${rowNum}`).value = hsnData.hsn;
      sheet.getCell(`I${rowNum}`).value = hsnData.taxable;
      sheet.getCell(`J${rowNum}`).value = `${halfRate.toFixed(1)}%`;
      sheet.getCell(`K${rowNum}`).value = cgstAmt;
      sheet.getCell(`L${rowNum}`).value = `${halfRate.toFixed(1)}%`;
      sheet.getCell(`M${rowNum}`).value = sgstAmt;
      sheet.getCell(`N${rowNum}`).value = lineTax;
    } else {
      sheet.getCell(`A${rowNum}`).value = "";
      sheet.getCell(`I${rowNum}`).value = "";
      sheet.getCell(`J${rowNum}`).value = "";
      sheet.getCell(`K${rowNum}`).value = "";
      sheet.getCell(`L${rowNum}`).value = "";
      sheet.getCell(`M${rowNum}`).value = "";
      sheet.getCell(`N${rowNum}`).value = "";
    }
  }

  // Row 77: HSN Total Row
  const totalTaxAmount = Math.round((totalHsnCgst + totalHsnSgst) * 100) / 100;
  sheet.getCell("I77").value = totalHsnTaxable > 0 ? totalHsnTaxable : "";
  sheet.getCell("K77").value = totalHsnCgst > 0 ? totalHsnCgst : "";
  sheet.getCell("M77").value = totalHsnSgst > 0 ? totalHsnSgst : "";
  sheet.getCell("N77").value = totalTaxAmount > 0 ? totalTaxAmount : "";

  // Row 78: Tax in words
  sheet.getCell("G78").value = numberToIndianWords(totalTaxAmount);

  // Row 80: Clear sample remarks name, put actual order remark if any
  sheet.getCell("A80").value = order.remark || "";

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
