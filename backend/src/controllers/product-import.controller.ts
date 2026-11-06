import { Request, Response } from "express";
import ExcelJS from "exceljs";
import { Readable } from "stream";
import path from "path";
import { Product } from "../models/product.model.js";
import { Price } from "../models/price.model.js";
import { broadcastCatalogUpdate } from "../websocket.js";

/**
 * Helper to auto-generate the next unique product code sequence (PRD-1001, etc.)
 */
async function generateNextProductCode(): Promise<string> {
  const products = await Product.find({ code: { $regex: /^PRD-\d+$/ } })
    .select("code")
    .lean();

  let maxSeq = 1000;
  for (const p of products) {
    if (p.code) {
      const match = p.code.match(/^PRD-(\d+)$/);
      if (match && match[1]) {
        const num = parseInt(match[1], 10);
        if (num > maxSeq) {
          maxSeq = num;
        }
      }
    }
  }

  let candidateSeq = maxSeq + 1;
  while (await Product.exists({ code: `PRD-${candidateSeq}` })) {
    candidateSeq++;
  }

  return `PRD-${candidateSeq}`;
}

/**
 * Standardize column names to known product properties (Rule 1 & Rule 9).
 */
function normalizeHeaderKey(header: string): string {
  const clean = header.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (clean === "product" || clean.includes("productname") || clean.includes("name") || clean === "item" || clean === "title") return "name";
  if (clean.includes("cat")) return "category";
  if (clean.includes("pack") || clean.includes("unit") || clean.includes("uom") || clean.includes("packaging")) return "unit";
  if (clean.includes("salesrate") || clean.includes("salesprice") || clean === "sales") return "salesRate";
  if (clean.includes("basicrate") || clean.includes("basicprice") || clean === "basic") return "basicRate";
  if (clean.includes("mrp")) return "mrp";
  if (clean.includes("price") || clean.includes("rate") || clean.includes("amount")) return "price";
  if (clean.includes("gst") || clean.includes("tax")) return "gstRate";
  if (clean.includes("code") || clean === "sku") return "code";
  if (clean.includes("desc")) return "description";
  if (clean.includes("status") || clean.includes("active") || clean.includes("visible")) return "active";
  if (clean.includes("image") || clean.includes("photo")) return "image";
  return clean;
}

interface ParsedProductRow {
  name: string;
  category: string;
  unit: string;
  description: string;
  code?: string;
  price?: number;
  gstRate?: number;
  active: boolean;
  image: string;
}

/**
 * POST /api/products/import
 * High-performance spreadsheet importer for CSV and Excel (.xlsx, .xls) catalogs (Rule 8, Rule 9, Rule 10).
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

    // 2. Parse data rows
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return; // Skip headers

      const rowData: Record<string, any> = {};
      row.eachCell((cell, colNumber) => {
        const key = headerMap[colNumber];
        if (key) {
          // Handle cell types (hyperlinks, rich text, formula results)
          let val = cell.value;
          if (val && typeof val === "object") {
            if ("text" in val) val = (val as any).text;
            else if ("result" in val) val = (val as any).result;
          }
          rowData[key] = val !== undefined && val !== null ? val.toString().trim() : "";
        }
      });

      const name = (rowData["name"] || "").trim();
      if (!name) return; // Skip empty rows

      const category = (rowData["category"] || "Camphor").trim();
      const unit = (rowData["unit"] || "1 pack").trim();
      const description = (rowData["description"] || "").trim();
      const code = rowData["code"] ? rowData["code"].trim().toUpperCase() : undefined;

      // Extract price giving priority to salesRate, then standard price, basicRate, or mrp
      const rawSales = parseFloat(rowData["salesRate"] || "0");
      const rawPrice = parseFloat(rowData["price"] || "0");
      const rawBasic = parseFloat(rowData["basicRate"] || "0");
      const rawMrp = parseFloat(rowData["mrp"] || "0");

      const price = !isNaN(rawSales) && rawSales > 0
        ? rawSales
        : !isNaN(rawPrice) && rawPrice > 0
        ? rawPrice
        : !isNaN(rawBasic) && rawBasic > 0
        ? rawBasic
        : !isNaN(rawMrp) && rawMrp > 0
        ? rawMrp
        : undefined;

      const rawGst = parseFloat(rowData["gstRate"] || "12");
      const gstRate = !isNaN(rawGst) && rawGst >= 0 ? rawGst : 12;
      const rawActive = (rowData["active"] || "true").toLowerCase();
      const active = rawActive !== "false" && rawActive !== "0" && rawActive !== "inactive" && rawActive !== "no";
      const image = (rowData["image"] || "").trim() || "/uploads/products/gopal-camphor-original.webp";

      parsedRows.push({
        name,
        category,
        unit,
        description,
        code,
        price,
        gstRate,
        active,
        image,
      });
    });

    if (parsedRows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid product rows found. Ensure at least a 'Product' or 'Name' column is provided.",
      });
    }

    let createdCount = 0;
    let updatedCount = 0;
    const processedProducts: Array<{ id: string; name: string; code: string; isNew: boolean }> = [];

    for (const item of parsedRows) {
      // Check existing product by code or unique name
      let existing = null;
      if (item.code) {
        existing = await Product.findOne({ code: item.code });
      }
      if (!existing) {
        existing = await Product.findOne({ name: { $regex: new RegExp(`^${item.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") } });
      }

      let productDoc;
      if (existing) {
        existing.category = item.category || existing.category;
        existing.unit = item.unit || existing.unit;
        existing.pack = item.unit || existing.pack || existing.unit;
        if (item.description) existing.description = item.description;
        if (item.image && item.image !== "/uploads/products/gopal-camphor-original.webp") existing.image = item.image;
        existing.active = item.active;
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
        const productCode = item.code || (await generateNextProductCode());
        productDoc = await Product.create({
          name: item.name,
          code: productCode,
          category: item.category,
          unit: item.unit,
          pack: item.unit,
          description: item.description,
          image: item.image,
          images: [item.image],
          active: item.active,
        });
        createdCount++;
        processedProducts.push({
          id: productDoc._id.toString(),
          name: productDoc.name,
          code: productDoc.code,
          isNew: true,
        });
      }

      // Automatically configure baseline standard regional price if price is provided (Rule 1 & Rule 10)
      if (item.price !== undefined && item.price > 0) {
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
              amount: item.price,
              gstRate: item.gstRate ?? 12,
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
      message: `Successfully imported ${createdCount} new products and updated ${updatedCount} existing records.`,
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
