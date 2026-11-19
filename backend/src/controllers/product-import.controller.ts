import { Request, Response } from "express";
import ExcelJS from "exceljs";
import { Readable } from "stream";
import path from "path";
import { Product } from "../models/product.model.js";
import { Price } from "../models/price.model.js";
import { broadcastCatalogUpdate } from "../websocket.js";

/**
 * Standardize column names to the 5 allowed product properties:
 * CODE, CATEGORY, PRODUCT, PACK, BASIC RATE (Rule 1 & Rule 9).
 */
function normalizeHeaderKey(header: string): string {
  const clean = header.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (clean === "code" || clean.includes("code") || clean === "sku") return "code";
  if (clean.includes("cat")) return "category";
  if (clean === "product" || clean.includes("product") || clean.includes("name") || clean === "item") return "name";
  if (clean === "pack" || clean.includes("pack") || clean.includes("unit") || clean.includes("uom")) return "pack";
  if (clean.includes("basic") || clean.includes("rate") || clean.includes("price") || clean.includes("amount")) return "basicRate";
  return clean;
}

interface ParsedProductRow {
  code: string;
  category: string;
  name: string;
  pack: string;
  basicRate: number;
}

/**
 * POST /api/products/import
 * High-performance spreadsheet importer for CSV and Excel (.xlsx, .xls) catalogs.
 * Strictly accepts 5 standard columns: CODE, CATEGORY, PRODUCT, PACK, BASIC RATE.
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
      await workbook.csv.read(Readable.from(file.buffer));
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

    // 1. Map header columns
    const headerMap: Record<number, string> = {};
    const firstRow = worksheet.getRow(1);

    firstRow.eachCell((cell, colNumber) => {
      const val = cell.value ? cell.value.toString().trim() : "";
      if (val) {
        headerMap[colNumber] = normalizeHeaderKey(val);
      }
    });

    const parsedRows: ParsedProductRow[] = [];

    // 2. Parse data rows strictly requiring CODE and PRODUCT
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return; // Skip headers

      const rowData: Record<string, any> = {};
      row.eachCell((cell, colNumber) => {
        const key = headerMap[colNumber];
        if (key) {
          let val = cell.value;
          if (val && typeof val === "object") {
            if ("text" in val) val = (val as any).text;
            else if ("result" in val) val = (val as any).result;
          }
          rowData[key] = val !== undefined && val !== null ? val.toString().trim() : "";
        }
      });

      const code = (rowData["code"] || "").trim().toUpperCase();
      const name = (rowData["name"] || "").trim();

      // Require both code and product name from the spreadsheet
      if (!code || !name) return;

      const category = (rowData["category"] || "Camphor").trim();
      const pack = (rowData["pack"] || "Box").trim();
      const rawBasic = parseFloat(rowData["basicRate"] || "0");
      const basicRate = !isNaN(rawBasic) && rawBasic >= 0 ? rawBasic : 0;

      parsedRows.push({
        code,
        category,
        name,
        pack,
        basicRate,
      });
    });

    if (parsedRows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid product rows found. Ensure CODE and PRODUCT columns are populated.",
      });
    }

    let createdCount = 0;
    let updatedCount = 0;
    const processedProducts: Array<{ id: string; name: string; code: string; isNew: boolean }> = [];
    const DEFAULT_IMAGE = "/uploads/products/gopal-camphor-original.webp";

    for (const item of parsedRows) {
      // Check existing product strictly by unique code (avoid overwriting products that share a display name)
      const existing = await Product.findOne({ code: item.code });

      let productDoc;
      if (existing) {
        existing.code = item.code;
        existing.name = item.name;
        existing.category = item.category || existing.category;
        existing.unit = item.pack || existing.unit;
        existing.pack = item.pack || existing.pack || item.pack;
        existing.active = true;
        await existing.save();
        productDoc = existing;
        updatedCount++;
        processedProducts.push({
          id: productDoc._id.toString(),
          name: productDoc.name,
          code: productDoc.code,
          isNew: false,
        });
      } else {
        productDoc = await Product.create({
          name: item.name,
          code: item.code,
          category: item.category,
          unit: item.pack,
          pack: item.pack,
          description: `${item.category} - ${item.pack}`,
          image: DEFAULT_IMAGE,
          images: [DEFAULT_IMAGE],
          active: true,
        });
        createdCount++;
        processedProducts.push({
          id: productDoc._id.toString(),
          name: productDoc.name,
          code: productDoc.code,
          isNew: true,
        });
      }

      // Configure baseline regional price if basic rate > 0
      if (item.basicRate > 0) {
        await Price.findOneAndUpdate(
          {
            productId: productDoc._id.toString(),
            state: "All states",
            district: "All districts",
            agency: "All agencies",
          },
          {
            $set: {
              productId: productDoc._id.toString(),
              state: "All states",
              district: "All districts",
              agency: "All agencies",
              amount: item.basicRate,
              gstRate: 12,
            },
          },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );
      }
    }

    // Broadcast instant real-time websocket update to active clients
    try {
      broadcastCatalogUpdate("PRODUCTS_UPDATED");
    } catch {}

    res.status(200).json({
      success: true,
      message: `Successfully processed ${parsedRows.length} products: ${createdCount} created, ${updatedCount} updated.`,
      data: {
        totalRows: parsedRows.length,
        createdCount,
        updatedCount,
        products: processedProducts.slice(0, 50),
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
 * Exports all products with strictly 5 columns: CODE, CATEGORY, PRODUCT, PACK, BASIC RATE.
 */
export async function exportProductsCsv(_req: Request, res: Response) {
  try {
    const products = await Product.find({}).sort({ code: 1, name: 1 }).lean();
    const prices = await Price.find({ state: "All states" }).lean();
    const priceMap = new Map<string, number>();
    for (const p of prices) {
      priceMap.set(p.productId, p.amount);
    }

    const lines: string[] = ["CODE,CATEGORY,PRODUCT,PACK,BASIC RATE"];
    for (const prod of products) {
      const code = prod.code || "";
      const cat = prod.category || "Camphor";
      const name = prod.name || "";
      const pack = prod.pack || prod.unit || "Box";
      const rate = priceMap.get(prod._id.toString()) ?? 0;
      const escape = (s: string) => `"${s.replace(/"/g, '""')}"`;
      lines.push(`${escape(code)},${escape(cat)},${escape(name)},${escape(pack)},${rate.toFixed(2)}`);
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
