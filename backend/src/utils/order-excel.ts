import ExcelJS from "exceljs";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { numberToIndianWords } from "./number-to-words.js";
import { User } from "../models/user.model.js";

export interface CompanyProfileMeta {
  companyName?: string | undefined;
  address?: string | undefined;
  city?: string | undefined;
  state?: string | undefined;
  stateCode?: string | undefined;
  gstin?: string | undefined;
  email?: string | undefined;
  pan?: string | undefined;
}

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
  gst?: number | undefined;
  total: number;
  remark?: string | undefined;
  visitLocation?: string | undefined;
}

/**
 * Resolves absolute path to template invoice workbook.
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
 * Resolves Item Code (replacing HSN code as requested by user).
 * Falls back to mapped catalog code or standard HSN if not present.
 */
function resolveItemCode(name: string, code?: string): string {
  if (code && code.trim()) {
    return code.trim();
  }
  const lower = name.toLowerCase();
  if (lower.includes("6g") || lower.includes("mini pouch")) return "GK-P01";
  if (lower.includes("15g")) return "GK-P02";
  if (lower.includes("30g")) return "GK-P03";
  if (lower.includes("50g") && lower.includes("pouch")) return "GK-P04";
  if (lower.includes("100g") && lower.includes("pouch")) return "GK-P05";
  if (lower.includes("no.1 ") || lower.includes("no.1 gopal")) return "GK-N01";
  if (lower.includes("no.2 ")) return "GK-N02";
  if (lower.includes("no.3 ")) return "GK-N03";
  if (lower.includes("no.4 ")) return "GK-N04";
  if (lower.includes("no.5 ")) return "GK-N05";
  if (lower.includes("no.6 ")) return "GK-N06";
  if (lower.includes("no.7 ")) return "GK-N07";
  if (lower.includes("no.8 ")) return "GK-N08";
  if (lower.includes("no.9 ")) return "GK-N09";
  if (lower.includes("no.10 ")) return "GK-N10";
  if (lower.includes("powder") || lower.includes("dhoop")) return "12119050";
  if (lower.includes("kumkum")) return "33049940";
  return "29142922";
}

/**
 * Builds the official GST Sales Invoice Excel workbook (.xlsx) matching the exact
 * layout, typography, borders, and calculations of INVOICE FORMAT.xlsx (Rule 1, Rule 9).
 */
export async function generateOrderExcelBuffer(
  order: OrderExcelData,
  store?: StoreMeta | null,
  company?: CompanyProfileMeta | null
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

  // 0. Company Details (Rows 3 to 8 - Seller Header Info from Admin Profile, Rule 8 & Rule 9)
  let companyData = company;
  if (!companyData) {
    try {
      const adminUser = await User.findOne({ role: "admin" }).lean();
      if (adminUser) {
        companyData = {
          companyName: (adminUser as any).companyName,
          address: adminUser.address,
          city: (adminUser as any).city,
          state: adminUser.state,
          stateCode: (adminUser as any).stateCode,
          gstin: (adminUser as any).gstin,
          email: (adminUser as any).email,
          pan: (adminUser as any).pan,
        };
      }
    } catch {
      // Fallback in standalone test execution
    }
  }

  const compName = companyData?.companyName || "GOKUL ENTERPRISES";
  const compAddress = companyData?.address || "286-B,TELUGUBRAMIN STREET";
  const compCity = companyData?.city || "COIMBATORE-1";
  const compGstin = companyData?.gstin || "33ACHPG4958J1ZF";
  const compState = companyData?.state || "Tamil Nadu";
  const compStateCode = companyData?.stateCode || "33";
  const compEmail = companyData?.email || "camphorgopal@gmail.com";
  const compPan = companyData?.pan || (compGstin.length >= 12 ? compGstin.substring(2, 12) : "ACHPG4958J");

  sheet.getCell("A3").value = compName;
  sheet.getCell("A4").value = compAddress;
  sheet.getCell("A5").value = compCity;
  sheet.getCell("A6").value = `GSTIN/UIN: ${compGstin}`;
  sheet.getCell("A7").value = `State Name :  ${compState}, Code : ${compStateCode}`;
  sheet.getCell("A8").value = `E-Mail : ${compEmail}`;

  const dateStr = formatShortDate(order.date || order.createdAt);

  // 1. Header Order Info (Right-hand dispatch & invoice details)
  sheet.getCell("G4").value = order.orderNumber || "";
  sheet.getCell("J4").value = dateStr;
  sheet.getCell("G6").value = "";
  sheet.getCell("J6").value = "21 Days"; // Mode / Terms of Payment
  sheet.getCell("G8").value = order.orderNumber ? `${order.orderNumber}  dt. ${dateStr}` : "";
  sheet.getCell("J8").value = order.agency || "";
  sheet.getCell("G10").value = order.orderNumber || "";
  sheet.getCell("J10").value = dateStr;
  sheet.getCell("G12").value = "";
  sheet.getCell("J12").value = "";
  sheet.getCell("G14").value = "Road Transport";
  sheet.getCell("J14").value = order.city || store?.city || "";
  sheet.getCell("G16").value = "Door Delivery";

  // 2. Consignee (Ship to) - Rows 10 to 18
  const storeAddress = store?.address || order.area || "";
  const storeCityDistrict = [order.district || store?.district, order.city || store?.city]
    .filter(Boolean)
    .join(", ");
  const rawPhone = order.storePhone || store?.contactPhone || "";
  const storePhone = rawPhone ? `PH.NO: ${rawPhone}` : "";
  const storeStateStr = `State Name :  ${order.state || store?.state || "Tamil Nadu"}, Code : 33`;
  const storeGst = store?.gst?.trim() ? store.gst.trim() : "URP";

  sheet.getCell("A10").value = order.storeName || store?.name || "";
  sheet.getCell("A11").value = storeAddress;
  sheet.getCell("A12").value = order.area && order.area !== storeAddress ? order.area : (store?.area || "");
  sheet.getCell("A13").value = storeCityDistrict;
  sheet.getCell("A14").value = storePhone;
  sheet.getCell("A15").value = order.staffName ? `Sales Rep: ${order.staffName}` : "";
  sheet.getCell("A16").value =
    order.visitLocation && order.visitLocation !== "Not captured"
      ? `Visit: ${order.visitLocation}`
      : (rawPhone ? `Order Contact: ${rawPhone}` : "");
  sheet.getCell("D17").value = storeGst;
  sheet.getCell("D18").value = storeStateStr;

  // 3. Buyer (Bill to) - Rows 20 to 28
  sheet.getCell("A20").value = order.storeName || store?.name || "";
  sheet.getCell("A21").value = storeAddress;
  sheet.getCell("A22").value = order.area && order.area !== storeAddress ? order.area : (store?.area || "");
  sheet.getCell("A23").value = storeCityDistrict;
  sheet.getCell("A24").value = storePhone;
  sheet.getCell("A25").value = order.staffName ? `Sales Rep: ${order.staffName}` : "";
  sheet.getCell("A26").value = rawPhone ? `Order Contact: ${rawPhone}` : "";
  sheet.getCell("D27").value = storeGst;
  sheet.getCell("D28").value = storeStateStr;

  // 4. Line Items Table: Set Header to "Item Code" in I29 (Rule 1 & Rule 9)
  sheet.getCell("I29").value = "Item Code";

  const items = order.lines || [];

  // Calculate camphor and other products gross subtotals to resolve discount rates cleanly
  const camphorLinesSubtotal = items
    .filter((it) => it.name.toLowerCase().includes("camphor") || it.name.toLowerCase().includes("karpooram"))
    .reduce((sum, it) => sum + it.unitPrice * it.quantity, 0);

  const otherLinesSubtotal = items
    .filter((it) => !(it.name.toLowerCase().includes("camphor") || it.name.toLowerCase().includes("karpooram")))
    .reduce((sum, it) => sum + it.unitPrice * it.quantity, 0);

  // Rate in %: e.g. 2 for 2%, 10 for 10%
  let camphorRate = store?.camphorDiscount ?? 0;
  if (!camphorRate && order.camphorDiscount && camphorLinesSubtotal > 0) {
    camphorRate = Math.round((order.camphorDiscount / camphorLinesSubtotal) * 100 * 10) / 10;
  }

  let otherRate = store?.otherDiscount ?? 0;
  if (!otherRate && order.otherDiscount && otherLinesSubtotal > 0) {
    otherRate = Math.round((order.otherDiscount / otherLinesSubtotal) * 100 * 10) / 10;
  }

  let calculatedSubtotal = 0;
  const taxBuckets: Record<number, { taxable: number; codeSet: Set<string> }> = {};
  const codeBuckets: Record<string, { code: string; taxable: number; gstRate: number }> = {};

  for (let i = 0; i < 32; i++) {
    const rowNum = 31 + i;
    const item = items[i];

    if (item) {
      const isCamphor =
        item.name.toLowerCase().includes("camphor") ||
        item.name.toLowerCase().includes("karpooram");
      const discPercent = isCamphor ? camphorRate : otherRate;
      const itemCode = resolveItemCode(item.name, item.code);
      const rawLineTotal = item.unitPrice * item.quantity;
      const lineDiscount = Math.round(rawLineTotal * (discPercent / 100) * 100) / 100;
      const lineNet = Math.round((rawLineTotal - lineDiscount) * 100) / 100;

      calculatedSubtotal += lineNet;

      const gstRate = item.gstRate || 0;
      if (!taxBuckets[gstRate]) {
        taxBuckets[gstRate] = { taxable: 0, codeSet: new Set() };
      }
      taxBuckets[gstRate]!.taxable += lineNet;
      taxBuckets[gstRate]!.codeSet.add(itemCode);

      if (!codeBuckets[itemCode]) {
        codeBuckets[itemCode] = { code: itemCode, taxable: 0, gstRate };
      }
      codeBuckets[itemCode]!.taxable += lineNet;

      sheet.getCell(`A${rowNum}`).value = i + 1;
      sheet.getCell(`B${rowNum}`).value = item.name;
      sheet.getCell(`I${rowNum}`).value = itemCode; // Item Code replaces HSN
      sheet.getCell(`J${rowNum}`).value = item.quantity;
      sheet.getCell(`K${rowNum}`).value = item.unitPrice;
      sheet.getCell(`L${rowNum}`).value = (item.unit || "UNIT").toUpperCase();
      sheet.getCell(`M${rowNum}`).value = discPercent > 0 ? discPercent : "";
      sheet.getCell(`N${rowNum}`).value = lineNet;
    } else {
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
    .sort((a, b) => b - a);

  const rate1 = ratesPresent[0];
  if (rate1) {
    const halfRate = rate1 / 2;
    const taxable1 = taxBuckets[rate1]!.taxable;
    const taxAmt = Math.round(taxable1 * (halfRate / 100) * 100) / 100;
    sheet.getCell("C64").value = `OUTPUT CGST @ ${halfRate % 1 === 0 ? halfRate : halfRate.toFixed(2)} %`;
    sheet.getCell("N64").value = taxAmt;
    sheet.getCell("C65").value = `OUTPUT SGST @ ${halfRate % 1 === 0 ? halfRate : halfRate.toFixed(2)} %`;
    sheet.getCell("N65").value = taxAmt;
    totalTax += taxAmt * 2;
  } else {
    sheet.getCell("C64").value = "";
    sheet.getCell("N64").value = "";
    sheet.getCell("C65").value = "";
    sheet.getCell("N65").value = "";
  }

  const rate2 = ratesPresent[1];
  if (rate2) {
    const halfRate = rate2 / 2;
    const taxable2 = taxBuckets[rate2]!.taxable;
    const taxAmt = Math.round(taxable2 * (halfRate / 100) * 100) / 100;
    sheet.getCell("C66").value = `OUTPUT CGST @ ${halfRate % 1 === 0 ? halfRate : halfRate.toFixed(2)} %`;
    sheet.getCell("N66").value = taxAmt;
    sheet.getCell("C67").value = `OUTPUT SGST @ ${halfRate % 1 === 0 ? halfRate : halfRate.toFixed(2)} %`;
    sheet.getCell("N67").value = taxAmt;
    totalTax += taxAmt * 2;
  } else {
    sheet.getCell("C66").value = "";
    sheet.getCell("N66").value = "";
    sheet.getCell("C67").value = "";
    sheet.getCell("N67").value = "";
  }

  // Row 68: Round Off & Grand Total
  totalTax = Math.round(totalTax * 100) / 100;
  const rawGrandTotal = calculatedSubtotal + totalTax;
  const finalGrandTotal = Math.round(rawGrandTotal);
  const roundOff = Math.round((finalGrandTotal - rawGrandTotal) * 100) / 100;

  sheet.getCell("C68").value = "ROUND OFF.";
  sheet.getCell("N68").value = roundOff !== 0 ? roundOff : 0;
  sheet.getCell("B69").value = "Total";
  sheet.getCell("N69").value = finalGrandTotal;
  sheet.getCell("A71").value = numberToIndianWords(finalGrandTotal);

  // 6. Tax Summary Table (Rows 72 to 78): Header in A72 is "Item Code"
  sheet.getCell("A72").value = "Item Code";

  const codeList = Object.values(codeBuckets);
  let totalTaxableVal = 0;
  let totalCgst = 0;
  let totalSgst = 0;

  for (let idx = 0; idx < 3; idx++) {
    const rowNum = 74 + idx;
    const itemData = codeList[idx];

    if (itemData) {
      const halfRate = itemData.gstRate / 2;
      const cgstAmt = Math.round(itemData.taxable * (halfRate / 100) * 100) / 100;
      const sgstAmt = Math.round(itemData.taxable * (halfRate / 100) * 100) / 100;
      const lineTax = Math.round((cgstAmt + sgstAmt) * 100) / 100;

      totalTaxableVal += itemData.taxable;
      totalCgst += cgstAmt;
      totalSgst += sgstAmt;

      sheet.getCell(`A${rowNum}`).value = itemData.code;
      sheet.getCell(`I${rowNum}`).value = itemData.taxable;
      sheet.getCell(`J${rowNum}`).value = `${halfRate % 1 === 0 ? halfRate : halfRate.toFixed(2)}%`;
      sheet.getCell(`K${rowNum}`).value = cgstAmt;
      sheet.getCell(`L${rowNum}`).value = `${halfRate % 1 === 0 ? halfRate : halfRate.toFixed(2)}%`;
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

  // Row 77: Summary Total Row
  const totalTaxAmount = Math.round((totalCgst + totalSgst) * 100) / 100;
  sheet.getCell("A77").value = "Total";
  sheet.getCell("I77").value = totalTaxableVal > 0 ? totalTaxableVal : "";
  sheet.getCell("K77").value = totalCgst > 0 ? totalCgst : "";
  sheet.getCell("M77").value = totalSgst > 0 ? totalSgst : "";
  sheet.getCell("N77").value = totalTaxAmount > 0 ? totalTaxAmount : "";

  // Row 78: Tax Amount in Words
  sheet.getCell("A78").value = "Tax Amount (in words)  :";
  sheet.getCell("G78").value = numberToIndianWords(totalTaxAmount);

  // Row 79 & 80: Remarks and Staff Name (like "sangavi" in original template)
  sheet.getCell("A79").value = "Remarks:";
  sheet.getCell("A80").value = order.staffName
    ? `${order.staffName}${order.remark ? ` - ${order.remark}` : ""}`
    : (order.remark || "sangavi");
  sheet.getCell("G79").value = `for ${compName}`;
  sheet.getCell("A81").value = "Company's PAN:";
  sheet.getCell("D81").value = compPan;
  sheet.getCell("G81").value = "Authorised Signatory";

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
