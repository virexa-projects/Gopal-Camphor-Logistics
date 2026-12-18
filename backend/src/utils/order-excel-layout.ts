import ExcelJS from "exceljs";

export interface OrderExcelHeaderMeta {
  orderNumber?: string | undefined;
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
  status?: string | undefined;
  remark?: string | undefined;
  visitLocation?: string | undefined;
  latitude?: number | undefined;
  longitude?: number | undefined;
}

export interface OrderExcelStoreMeta {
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
}

export interface OrderExcelCompanyMeta {
  companyName?: string | undefined;
  address?: string | undefined;
  city?: string | undefined;
  state?: string | undefined;
  stateCode?: string | undefined;
  gstin?: string | undefined;
  pan?: string | undefined;
  email?: string | undefined;
}

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const STATE_GST_CODES: Record<string, string> = {
  "andhra pradesh": "37",
  "arunachal pradesh": "12",
  assam: "18",
  bihar: "10",
  chhattisgarh: "22",
  delhi: "07",
  goa: "30",
  gujarat: "24",
  haryana: "06",
  "himachal pradesh": "02",
  jharkhand: "20",
  karnataka: "29",
  kerala: "32",
  "madhya pradesh": "23",
  maharashtra: "27",
  odisha: "21",
  puducherry: "34",
  pondicherry: "34",
  punjab: "03",
  rajasthan: "08",
  "tamil nadu": "33",
  telangana: "36",
  "uttar pradesh": "09",
  uttarakhand: "05",
  "west bengal": "19",
};

export function resolveCompanyDefaults(company?: OrderExcelCompanyMeta | null) {
  const gstin = (company?.gstin || "").trim().toUpperCase() || "33ACHPG4958J1ZF";
  const derivedPan = gstin.length >= 12 ? gstin.substring(2, 12) : "ACHPG4958J";
  return {
    companyName: (company?.companyName || "").trim() || "GOKUL ENTERPRISES",
    address: (company?.address || "").trim() || "286-B,TELUGUBRAMIN STREET",
    city: (company?.city || "").trim() || "COIMBATORE-1",
    state: (company?.state || "").trim() || "Tamil Nadu",
    stateCode: (company?.stateCode || "").trim() || "33",
    gstin,
    pan: (company?.pan || "").trim().toUpperCase() || derivedPan,
    email: (company?.email || "").trim() || "camphorgopal@gmail.com",
  };
}

/**
 * Formats YYYY-MM-DD or Date into Tally voucher/due date style ("18-Dec-26").
 */
export function formatTallyDate(input: string | Date | undefined): string {
  if (!input) return "";
  let d: Date;
  if (typeof input === "string") {
    const trimmed = input.trim();
    const ymd = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
    d = ymd ? new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3])) : new Date(trimmed);
  } else {
    d = input;
  }
  if (isNaN(d.getTime())) return typeof input === "string" ? input : "";
  const dd = String(d.getDate()).padStart(2, "0");
  const mon = MONTH_SHORT[d.getMonth()] || "Jan";
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}-${mon}-${yy}`;
}

function formatStateWithCode(state?: string, explicitCode?: string): string {
  const clean = (state || "").trim();
  if (!clean) return "";
  const compact = clean.toLowerCase().replace(/\s+/g, " ");
  const code = explicitCode?.trim() || STATE_GST_CODES[compact] || "";
  return code ? `${clean}, Code : ${code}` : clean;
}

const THIN: ExcelJS.Border = { style: "thin", color: { argb: "FF000000" } };

/**
 * Applies left/right/top/bottom thin borders cleanly across a rectangular cell range.
 */
export function applyBoxBorders(
  ws: ExcelJS.Worksheet,
  r1: number,
  c1: number,
  r2: number,
  c2: number,
  edges: { top?: boolean | undefined; bottom?: boolean | undefined; left?: boolean | undefined; right?: boolean | undefined }
): void {
  for (let r = r1; r <= r2; r++) {
    const row = ws.getRow(r);
    for (let c = c1; c <= c2; c++) {
      const cell = row.getCell(c);
      const next: Partial<ExcelJS.Borders> = { ...(cell.border || {}) };
      if (edges.top && r === r1) next.top = THIN;
      if (edges.bottom && r === r2) next.bottom = THIN;
      if (edges.left && c === c1) next.left = THIN;
      if (edges.right && c === c2) next.right = THIN;
      cell.border = next;
    }
  }
}

function writeMergedText(
  ws: ExcelJS.Worksheet,
  range: string,
  value: string,
  opts: {
    size?: number;
    bold?: boolean;
    italic?: boolean;
    horizontal?: ExcelJS.Alignment["horizontal"];
    wrapText?: boolean;
    numFmt?: string;
  } = {}
): void {
  ws.mergeCells(range);
  const startRef = range.split(":")[0]!;
  const cell = ws.getCell(startRef);
  cell.value = value;
  cell.font = {
    name: "Arial",
    size: opts.size ?? 10,
    ...(opts.bold ? { bold: true } : {}),
    ...(opts.italic ? { italic: true } : {}),
  };
  cell.alignment = {
    vertical: "top",
    ...(opts.horizontal ? { horizontal: opts.horizontal } : {}),
    ...(opts.wrapText ? { wrapText: true } : {}),
  };
  cell.numFmt = opts.numFmt ?? "@";
}

function writePartyBlock(
  ws: ExcelJS.Worksheet,
  startRow: number,
  heading: string,
  storeName: string,
  address: string,
  area: string,
  city: string,
  phone1: string,
  phone2: string,
  gstin: string,
  stateDisplay: string
): void {
  writeMergedText(ws, `A${startRow}:F${startRow}`, heading, { size: 9 });
  writeMergedText(ws, `A${startRow + 1}:F${startRow + 1}`, storeName, { size: 10, bold: true });
  writeMergedText(ws, `A${startRow + 2}:F${startRow + 2}`, address, { size: 10, wrapText: true });
  writeMergedText(ws, `A${startRow + 3}:F${startRow + 3}`, area, { size: 10, wrapText: true });
  if (address.length > 36) ws.getRow(startRow + 2).height = Math.ceil(address.length / 36) * 14.5;
  if (area.length > 36) ws.getRow(startRow + 3).height = Math.ceil(area.length / 36) * 14.5;
  writeMergedText(ws, `A${startRow + 4}:F${startRow + 4}`, city, { size: 10 });
  writeMergedText(ws, `A${startRow + 5}:F${startRow + 5}`, phone1 ? `PH.NO:${phone1}` : "", { size: 10 });
  writeMergedText(ws, `A${startRow + 6}:F${startRow + 6}`, phone2 ? `ALT NO:${phone2}` : "", { size: 10 });
  writeMergedText(ws, `A${startRow + 7}:F${startRow + 7}`, "", { size: 10 });
  writeMergedText(ws, `A${startRow + 8}:C${startRow + 8}`, "GSTIN/UIN:", { size: 10 });
  writeMergedText(ws, `D${startRow + 8}:F${startRow + 8}`, gstin, { size: 10 });
  writeMergedText(ws, `A${startRow + 9}:C${startRow + 9}`, "State Name :", { size: 10 });
  writeMergedText(ws, `D${startRow + 9}:F${startRow + 9}`, stateDisplay, { size: 10 });

  applyBoxBorders(ws, startRow, 1, startRow + 9, 6, { top: true, left: true });
}

/**
 * Renders the 100% Tally SALES ORDER header, company, consignee, buyer,
 * voucher metadata, and 2-row item column header (Rows 1–30).
 */
export function buildOrderExcelHeaderSection(
  ws: ExcelJS.Worksheet,
  order: OrderExcelHeaderMeta,
  store?: OrderExcelStoreMeta | null,
  companyInput?: OrderExcelCompanyMeta | null
): void {
  const company = resolveCompanyDefaults(companyInput);
  const dated = formatTallyDate(order.date || order.createdAt);
  const voucherNo = (order.orderNumber || "").trim();

  // Row 1: SALES ORDER banner
  ws.getRow(1).height = 15.5;
  writeMergedText(ws, "A1:E1", "", { size: 10 });
  writeMergedText(ws, "F1:J1", "SALES ORDER", { size: 12, bold: true, horizontal: "center" });
  writeMergedText(ws, "K1:O1", "", { size: 9, italic: true, horizontal: "right" });

  // Row 2: Blank spacer
  const row2Cell = ws.getCell("A2");
  row2Cell.value = "";
  row2Cell.font = { name: "Arial", size: 9 };
  row2Cell.alignment = { horizontal: "center", vertical: "top", wrapText: true };
  row2Cell.numFmt = "@";

  // Rows 3–8: Seller Details (A3:F8)
  writeMergedText(ws, "A3:F3", company.companyName, { size: 10, bold: true });
  writeMergedText(ws, "A4:F4", company.address, { size: 10 });
  writeMergedText(ws, "A5:F5", company.city, { size: 10 });
  writeMergedText(ws, "A6:F6", company.gstin ? `GSTIN/UIN: ${company.gstin}` : "", { size: 10 });
  writeMergedText(
    ws,
    "A7:F7",
    company.state ? `State Name :  ${formatStateWithCode(company.state, company.stateCode)}` : "",
    { size: 10 }
  );
  writeMergedText(ws, "A8:F8", company.email ? `E-Mail : ${company.email}` : "", { size: 10 });
  applyBoxBorders(ws, 3, 1, 8, 6, { top: true, left: true });

  // Rows 3–12: Right-hand Voucher & Dispatch Grid (G3:O12)
  const voucherPairs: Array<{ row: number; gLabel: string; gVal: string; jLabel: string; jVal: string }> = [
    { row: 3, gLabel: "Voucher No.", gVal: voucherNo, jLabel: "Dated", jVal: dated },
    { row: 5, gLabel: "", gVal: "", jLabel: "Mode/Terms of Payment", jVal: "" },
    { row: 7, gLabel: "Buyer's Ref./Order No.", gVal: voucherNo, jLabel: "Other References", jVal: "" },
    { row: 9, gLabel: "Dispatched through", gVal: "", jLabel: "Destination", jVal: "" },
  ];

  for (const vp of voucherPairs) {
    writeMergedText(ws, `G${vp.row}:I${vp.row}`, vp.gLabel, { size: 9 });
    writeMergedText(ws, `G${vp.row + 1}:I${vp.row + 1}`, vp.gVal, { size: 10, bold: true });
    applyBoxBorders(ws, vp.row, 7, vp.row + 1, 9, { top: true, bottom: true, left: true, right: true });

    writeMergedText(ws, `J${vp.row}:O${vp.row}`, vp.jLabel, { size: 9 });
    writeMergedText(ws, `J${vp.row + 1}:O${vp.row + 1}`, vp.jVal, { size: 10, bold: true });
    applyBoxBorders(ws, vp.row, 10, vp.row + 1, 15, { top: true, bottom: true, left: true, right: true });
  }

  // Terms of Delivery (G11:O12) & empty right-panel area down to Row 28
  writeMergedText(ws, "G11:O11", "Terms of Delivery", { size: 9 });
  writeMergedText(ws, "G12:O12", (order.remark || "").trim(), { size: 10, bold: true, wrapText: true });
  applyBoxBorders(ws, 11, 7, 11, 15, { top: true, left: true, right: true });
  applyBoxBorders(ws, 12, 7, 28, 15, { left: true, right: true });

  // Rows 9–18 (Consignee) & Rows 19–28 (Buyer)
  const storeName = (store?.name || order.storeName || "").trim();
  const storeAddress = (store?.address || "").trim();
  const storeArea = (store?.area || order.area || "").trim();
  const storeCity = (store?.city || order.city || "").trim().toUpperCase();
  const phone1 = (store?.contactPhone || order.storePhone || "").trim();
  const phone2 = (store?.contactPhone2 || "").trim();
  const storeGst = (store?.gst || "").trim();
  const storeState = formatStateWithCode(store?.state || order.state);

  writePartyBlock(ws, 9, "Consignee (Ship to)", storeName, storeAddress, storeArea, storeCity, phone1, phone2, storeGst, storeState);
  writePartyBlock(ws, 19, "Buyer (Bill to)", storeName, storeAddress, storeArea, storeCity, phone1, phone2, storeGst, storeState);
  applyBoxBorders(ws, 28, 1, 28, 15, { bottom: true });

  // Rows 29–30: Item Table Column Headers
  ws.getCell("A29").value = "Sl";
  ws.getCell("A29").font = { name: "Arial", size: 10 };
  ws.getCell("A29").alignment = { vertical: "top" };
  ws.getCell("A29").numFmt = "@";
  ws.getCell("A30").value = "No.";
  ws.getCell("A30").font = { name: "Arial", size: 10 };
  ws.getCell("A30").alignment = { vertical: "top" };
  ws.getCell("A30").numFmt = "@";
  applyBoxBorders(ws, 29, 1, 30, 1, { top: true, bottom: true, left: true, right: true });

  writeMergedText(ws, "B29:H29", "Description of Goods", { size: 9, horizontal: "center" });
  writeMergedText(ws, "B30:H30", "", { size: 9, horizontal: "center" });
  applyBoxBorders(ws, 29, 2, 30, 8, { top: true, bottom: true, left: true, right: true });

  const rightHeaders: Array<{ col: number; letter: string; label: string }> = [
    { col: 9, letter: "I", label: "HSN/SAC" },
    { col: 10, letter: "J", label: "Due on" },
    { col: 11, letter: "K", label: "Quantity" },
    { col: 12, letter: "L", label: "Rate" },
    { col: 13, letter: "M", label: "per" },
    { col: 14, letter: "N", label: "Disc. %" },
    { col: 15, letter: "O", label: "Amount" },
  ];

  for (const h of rightHeaders) {
    const topCell = ws.getCell(`${h.letter}29`);
    topCell.value = h.label;
    topCell.font = { name: "Arial", size: 9 };
    topCell.alignment = { horizontal: "center", vertical: "top" };
    topCell.numFmt = "@";

    const botCell = ws.getCell(`${h.letter}30`);
    botCell.value = "";
    botCell.font = { name: "Arial", size: 9 };
    botCell.alignment = { horizontal: "center", vertical: "top" };
    botCell.numFmt = "@";

    applyBoxBorders(ws, 29, h.col, 30, h.col, { top: true, bottom: true, left: true, right: true });
  }
}
