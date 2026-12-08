import { Request, Response } from "express";
import ExcelJS from "exceljs";
import { Readable } from "stream";
import path from "path";
import { Product } from "../models/product.model.js";
import { broadcastCatalogUpdate } from "../websocket.js";

/**
 * Exact priority-based column matching for product catalog spreadsheets (Rule 1 & Rule 9).
 * Prevents secondary columns (e.g., HSN CODE, BRAND NAME) from overwriting CODE or PRODUCT.
 */
function normalizeHeaderKey(header: string): { key: string; exact: boolean } {
  const clean = header
    .replace(/^\uFEFF/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  if (clean === "productno" || clean === "prodno" || clean === "itemno") {
    return { key: "productNo", exact: true };
  }
  if (clean.includes("productno")) return { key: "productNo", exact: false };

  if (clean === "code" || clean === "productcode" || clean === "itemcode" || clean === "sku") {
    return { key: "code", exact: true };
  }
  if (clean.includes("hsncode") || clean.includes("barcode") || clean.includes("storecode")) {
    return { key: clean, exact: true };
  }
  if (clean.includes("code")) return { key: "code", exact: false };

  if (clean === "category" || clean === "cat") return { key: "category", exact: true };
  if (clean.includes("cat")) return { key: "category", exact: false };

  if (clean === "product" || clean === "productname" || clean === "itemname" || clean === "name" || clean === "item") {
    return { key: "name", exact: true };
  }
  if (clean.includes("brand") || clean.includes("company") || clean.includes("store")) {
    return { key: clean, exact: true };
  }
  if (clean.includes("product") || clean.includes("name")) return { key: "name", exact: false };

  if (clean === "pack" || clean === "unit" || clean === "uom" || clean === "packing") {
    return { key: "pack", exact: true };
  }
  if (clean.includes("pack") || clean.includes("unit") || clean.includes("uom")) {
    return { key: "pack", exact: false };
  }

  if (clean === "gst" || clean === "gstrate" || clean === "tax" || clean === "taxrate") {
    return { key: "gstRate", exact: true };
  }
  if (clean.includes("gst") || clean.includes("tax")) return { key: "gstRate", exact: false };

  if (clean === "basicrate" || clean === "basic" || clean === "rate" || clean === "price") {
    return { key: "basicRate", exact: true };
  }
  if (clean.includes("basic")) return { key: "basicRate", exact: false };
  if (clean.includes("rate") || clean.includes("price") || clean.includes("amount")) {
    if (clean.includes("sale") || clean.includes("selling")) return { key: "salesRate", exact: false };
    if (clean.includes("mrp")) return { key: "mrp", exact: false };
    return { key: "basicRate", exact: false };
  }

  if (clean === "image" || clean === "imageurl" || clean === "photourl" || clean === "photo") {
    return { key: "image", exact: true };
  }

  return { key: clean, exact: false };
}

function extractProductCellText(raw: any): string {
  if (raw === undefined || raw === null) return "";
  if (typeof raw === "object") {
    if ("text" in raw && raw.text !== undefined) return String(raw.text).trim();
    if ("result" in raw && raw.result !== undefined) return String(raw.result).trim();
    if (Array.isArray(raw.richText)) {
      return raw.richText.map((rt: any) => rt?.text || "").join("").trim();
    }
  }
  return String(raw).trim();
}

function stripUtf8Bom(buffer: Buffer): Buffer {
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return buffer.subarray(3);
  }
  return buffer;
}

interface ParsedProductRow {
  code: string;
  category: string;
  name: string;
  productNo: string;
  pack: string;
  basicRate: number;
  gstRate: number;
  imageUrl?: string | undefined;
}

function resolveOptionalImageUrl(raw: string | undefined): string | undefined {
  const val = (raw || "").trim();
  if (!val) return undefined;
  if (val.startsWith("/uploads/") || /^https?:\/\/.+/i.test(val)) {
    return val;
  }
  return undefined;
}

/**
 * POST /api/products/import
 * High-performance spreadsheet importer for CSV and Excel (.xlsx) catalogs.
 * Supports: CODE, CATEGORY, PRODUCT, PRODUCT NO, PACK, BASIC RATE, GST.
 */
export async function importProducts(req: Request, res: Response) {
  try {
    const file = req.file;

    if (!file || !file.buffer) {
      return res.status(400).json({
        success: false,
        message: "No spreadsheet file uploaded. Please upload a .csv or .xlsx file.",
      });
    }

    const ext = path.extname(file.originalname).toLowerCase();
    const isCsv = ext === ".csv" || file.mimetype.includes("csv") || file.mimetype === "text/plain";

    const workbook = new ExcelJS.Workbook();

    if (isCsv) {
      await workbook.csv.read(Readable.from(stripUtf8Bom(file.buffer)));
    } else {
      await workbook.xlsx.load(file.buffer as any);
    }

    const worksheet = workbook.worksheets[0];
    if (!worksheet || worksheet.rowCount < 2) {
      return res.status(400).json({
        success: false,
        message: "Spreadsheet is empty or missing data rows.",
      });
    }

    // 1. Map header columns cleanly, preferring exact column names over fuzzy fallbacks
    const headerMap: Record<number, string> = {};
    const assignedKeyExactness: Record<string, boolean> = {};
    const firstRow = worksheet.getRow(1);

    firstRow.eachCell((cell, colNumber) => {
      const val = extractProductCellText(cell.value);
      if (!val) return;
      const { key, exact } = normalizeHeaderKey(val);
      if (!key) return;
      const alreadyAssigned = key in assignedKeyExactness;
      if (!alreadyAssigned || (exact && !assignedKeyExactness[key])) {
        // Remove previous fuzzy column mapping if an exact header column appears later
        if (alreadyAssigned && exact) {
          for (const [prevCol, prevKey] of Object.entries(headerMap)) {
            if (prevKey === key) delete headerMap[Number(prevCol)];
          }
        }
        headerMap[colNumber] = key;
        assignedKeyExactness[key] = exact;
      }
    });

    const mappedKeys = new Set(Object.values(headerMap));
    if (!mappedKeys.has("code") || !mappedKeys.has("name")) {
      return res.status(400).json({
        success: false,
        message:
          "Missing required header columns. Expected CODE and PRODUCT columns (plus CATEGORY, PRODUCT NO, PACK, BASIC RATE, GST).",
      });
    }

    const parsedByCode = new Map<string, ParsedProductRow>();

    // 2. Parse data rows strictly requiring CODE and PRODUCT (last row wins for duplicate codes in sheet)
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;

      const rowData: Record<string, string> = {};
      let gstIsPercentFormatted = false;
      row.eachCell((cell, colNumber) => {
        const key = headerMap[colNumber];
        if (!key) return;
        rowData[key] = extractProductCellText(cell.value);
        if (key === "gstRate" && cell.numFmt && cell.numFmt.includes("%")) {
          gstIsPercentFormatted = true;
        }
      });

      const code = (rowData["code"] || "").trim().toUpperCase();
      const name = (rowData["name"] || "").trim();
      if (!code || !name) return;

      const category = (rowData["category"] || "Camphor").trim() || "Camphor";
      const productNo = (rowData["productNo"] || "").trim();
      const pack = (rowData["pack"] || "Box").trim() || "Box";
      const rawBasic = parseFloat((rowData["basicRate"] || "0").replace(/[₹,\s]/g, ""));
      const basicRate = !isNaN(rawBasic) && rawBasic >= 0 ? rawBasic : 0;

      const rawGstStr =
        rowData["gstRate"] !== undefined && rowData["gstRate"] !== ""
          ? String(rowData["gstRate"]).replace(/[%\s]/g, "").trim()
          : "0";
      let rawGst = parseFloat(rawGstStr);
      // Excel percentage formatting stores 18% numerically as 0.18
      if (gstIsPercentFormatted && !isNaN(rawGst) && rawGst > 0 && rawGst <= 1) {
        rawGst = rawGst * 100;
      }
      const gstRate = !isNaN(rawGst) && rawGst >= 0 && rawGst <= 100 ? Number(rawGst.toFixed(2)) : 0;

      const imageUrl = resolveOptionalImageUrl(rowData["image"]);

      parsedByCode.set(code, {
        code,
        category,
        name,
        productNo,
        pack,
        basicRate,
        gstRate,
        ...(imageUrl ? { imageUrl } : {}),
      });
    });

    const parsedRows = Array.from(parsedByCode.values());

    if (parsedRows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid product rows found. Ensure CODE and PRODUCT columns are populated.",
      });
    }

    const DEFAULT_IMAGE = "/uploads/products/gopal-camphor-original.webp";

    // 3. Insert-only: check existing DB records by unique code and NEVER overwrite or delete existing products or images
    const codes = parsedRows.map((r) => r.code);
    const existingDocs = await Product.find({ code: { $in: codes } })
      .select("code")
      .lean();
    const existingCodes = new Set(
      existingDocs.map((d) => String(d.code || "").trim().toUpperCase())
    );

    const newRows = parsedRows.filter((item) => !existingCodes.has(item.code));
    const skippedCount = parsedRows.length - newRows.length;

    let createdDocs: Array<{ _id: any; name: string; code: string }> = [];
    if (newRows.length > 0) {
      const documentsToInsert = newRows.map((item) => {
        const resolvedImg = item.imageUrl || DEFAULT_IMAGE;
        return {
          name: item.name,
          code: item.code,
          productNo: item.productNo,
          category: item.category,
          unit: item.pack,
          pack: item.pack,
          basicRate: item.basicRate,
          gstRate: item.gstRate,
          description: `${item.category} - ${item.pack}`,
          image: resolvedImg,
          images: [resolvedImg],
          active: true,
        };
      });
      createdDocs = await Product.insertMany(documentsToInsert, { ordered: false });

      // Broadcast instant real-time websocket update only when new products are added
      try {
        broadcastCatalogUpdate("PRODUCTS_UPDATED");
      } catch {}
    }

    const createdCount = createdDocs.length;
    const processedProducts = createdDocs.slice(0, 50).map((doc) => ({
      id: doc._id.toString(),
      name: doc.name,
      code: doc.code,
      isNew: true,
    }));

    const message =
      createdCount > 0
        ? `Added ${createdCount} new product(s) (${skippedCount} existing skipped — existing data & images preserved).`
        : `No new products added — all ${skippedCount} row(s) already exist (existing data & images preserved).`;

    res.status(200).json({
      success: true,
      message,
      data: {
        totalRows: parsedRows.length,
        createdCount,
        updatedCount: 0,
        skippedCount,
        products: processedProducts,
      },
    });
  } catch (error: any) {
    console.error("[Product Import Controller] Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to parse and import spreadsheet.",
      error: error.message,
    });
  }
}

/**
 * GET /api/products/export
 * Exports all products with standard catalog columns: CODE, CATEGORY, PRODUCT, PRODUCT NO, PACK, BASIC RATE, GST.
 */
export async function exportProductsCsv(_req: Request, res: Response) {
  try {
    const products = await Product.find({}).sort({ code: 1, name: 1 }).lean();

    const lines: string[] = ["CODE,CATEGORY,PRODUCT,PRODUCT NO,PACK,BASIC RATE,GST"];
    for (const prod of products) {
      const code = prod.code || "";
      const cat = prod.category || "Camphor";
      const name = prod.name || "";
      const productNo = prod.productNo || "";
      const pack = prod.pack || prod.unit || "Box";
      const rate = typeof prod.basicRate === "number" ? prod.basicRate : 0;
      const gst = typeof prod.gstRate === "number" ? prod.gstRate : 0;
      const escape = (s: string) => {
        // Guard against Excel CSV formula injection on export while preserving quoted formatting
        const neutralized = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
        return `"${neutralized.replace(/"/g, '""')}"`;
      };
      lines.push(`${escape(code)},${escape(cat)},${escape(name)},${escape(productNo)},${escape(pack)},${rate.toFixed(2)},${gst}`);
    }

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="Gopal_Camphor_Pricing.csv"');
    res.status(200).send(lines.join("\r\n"));
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Failed to export product catalog CSV",
      error: error.message,
    });
  }
}
