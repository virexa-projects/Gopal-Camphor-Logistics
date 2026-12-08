import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { Product } from "../models/product.model.js";

// Resolve ES module paths
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables for database connection
dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), "backend/.env") });

export interface CsvProductRow {
  code: string;
  category: string;
  product: string;
  productNo: string;
  pack: string;
  basicRate: number;
  gstRate: number;
}

/**
 * Splits a CSV line respecting quoted values.
 */
function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++; // skip escaped quote
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }

  result.push(current.trim());
  return result;
}

/**
 * Reads and parses Gopal_Camphor_Pricing.csv
 */
export function readPricingCsv(filePath: string): CsvProductRow[] {
  if (!fs.existsSync(filePath)) {
    throw new Error(`CSV file not found at: ${filePath}`);
  }

  const fileContent = fs.readFileSync(filePath, "utf-8");
  const lines = fileContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    throw new Error("CSV file must contain a header row and at least one data row.");
  }

  const headerLine = lines[0];
  const headers = parseCsvLine(headerLine).map((h) => h.toUpperCase().replace(/[^A-Z0-9 ]/g, "").trim());

  // Map expected header positions: CODE, CATEGORY, PRODUCT, PRODUCT NO, PACK, BASIC RATE, GST
  const codeIdx = headers.findIndex((h) => h === "CODE" || h.includes("CODE"));
  const catIdx = headers.findIndex((h) => h.includes("CAT"));
  const prodNoIdx = headers.findIndex((h) => h === "PRODUCT NO" || h === "PRODUCTNO" || h.includes("PRODUCT NO"));
  const prodIdx = headers.findIndex(
    (h) => h === "PRODUCT" || h === "PRODUCT NAME" || ((h.includes("PRODUCT") || h.includes("NAME")) && !h.includes("NO"))
  );
  const packIdx = headers.findIndex((h) => h === "PACK" || h.includes("PACK") || h.includes("UNIT"));
  const rateIdx = headers.findIndex((h) => h.includes("BASIC") || h === "RATE" || h === "PRICE");
  const gstIdx = headers.findIndex((h) => h === "GST" || h.includes("GST") || h.includes("TAX"));

  if (codeIdx === -1 || prodIdx === -1) {
    throw new Error(`CSV is missing required headers: CODE, PRODUCT. Found: ${headers.join(", ")}`);
  }

  const rows: CsvProductRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    if (!cols || cols.length === 0) continue;

    const code = (cols[codeIdx] || "").replace(/^"|"$/g, "").trim();
    const product = (cols[prodIdx] || "").replace(/^"|"$/g, "").trim();
    if (!product || !code) continue;

    const category = (catIdx !== -1 && cols[catIdx] ? cols[catIdx].replace(/^"|"$/g, "").trim() : "") || "Camphor";
    const productNo = prodNoIdx !== -1 && cols[prodNoIdx] ? cols[prodNoIdx].replace(/^"|"$/g, "").trim() : "";
    const pack = (packIdx !== -1 && cols[packIdx] ? cols[packIdx].replace(/^"|"$/g, "").trim() : "") || "Box";
    const rawRate = rateIdx !== -1 && cols[rateIdx] ? parseFloat(cols[rateIdx].replace(/[^0-9.]/g, "")) : 0;
    const basicRate = !isNaN(rawRate) ? rawRate : 0;
    const rawGst = gstIdx !== -1 && cols[gstIdx] ? parseFloat(cols[gstIdx].replace(/[^0-9.]/g, "")) : 0;
    const gstRate = !isNaN(rawGst) ? rawGst : 0;

    rows.push({
      code,
      category,
      product,
      productNo,
      pack,
      basicRate,
      gstRate,
    });
  }

  return rows;
}

/**
 * Seeds products and baseline regional pricing into MongoDB from Gopal_Camphor_Pricing.csv.
 */
export async function seedProductsFromCsv(csvPath?: string) {
  const candidatePaths = [
    csvPath,
    path.resolve(process.cwd(), "Gopal_Camphor_Pricing.csv"),
    path.resolve(process.cwd(), "..", "Gopal_Camphor_Pricing.csv"),
    "D:\\Siva\\Virexa\\gobal karpooram\\Gopal_Camphor_Pricing.csv",
  ].filter(Boolean) as string[];

  let resolvedCsv: string | null = null;
  for (const p of candidatePaths) {
    if (fs.existsSync(p)) {
      resolvedCsv = p;
      break;
    }
  }

  if (!resolvedCsv) {
    throw new Error(`Unable to locate Gopal_Camphor_Pricing.csv. Checked paths: ${candidatePaths.join(", ")}`);
  }

  console.log(`📄 Loading products from: ${resolvedCsv}`);
  const items = readPricingCsv(resolvedCsv);
  console.log(`📦 Found ${items.length} product records to seed into database.`);

  const DEFAULT_IMAGE = "/uploads/products/gopal-camphor-original.webp";
  let createdCount = 0;
  let updatedCount = 0;

  for (const item of items) {
    // 1. Locate product strictly by unique code (avoid overwriting products that share a display name)
    const existing = await Product.findOne({ code: item.code });

    if (existing) {
      existing.name = item.product;
      existing.code = item.code;
      existing.productNo = item.productNo;
      existing.category = item.category;
      existing.unit = item.pack;
      existing.pack = item.pack;
      existing.basicRate = item.basicRate;
      existing.gstRate = item.gstRate;
      existing.active = true;
      if (!existing.image) {
        existing.image = DEFAULT_IMAGE;
      }
      await existing.save();
      updatedCount++;
    } else {
      await Product.create({
        name: item.product,
        code: item.code,
        productNo: item.productNo,
        category: item.category,
        unit: item.pack,
        pack: item.pack,
        basicRate: item.basicRate,
        gstRate: item.gstRate,
        description: `${item.category} - ${item.pack}`,
        image: DEFAULT_IMAGE,
        images: [DEFAULT_IMAGE],
        active: true,
      });
      createdCount++;
    }
  }

  return {
    totalItems: items.length,
    createdCount,
    updatedCount,
  };
}

/**
 * Standalone execution for `npm run seed:products`
 */
async function main() {
  const isProduction = process.env.NODE_ENV === "production";
  const MONGO_URI =
    (isProduction
      ? process.env.MONGODB_URI?.trim() || process.env.MONGO_URI?.trim()
      : process.env.MONGO_URI?.trim() || process.env.MONGODB_URI?.trim()) ||
    "mongodb://127.0.0.1:27017/gopal_camphor_logistics";

  console.log("=================================================");
  console.log("🪔 Gopal Camphor Logistics — Master Product Seeder");
  console.log("=================================================");
  console.log(`Connecting to MongoDB at: ${MONGO_URI.replace(/\/\/.*@/, "//***:***@")}`);

  await mongoose.connect(MONGO_URI);
  console.log("✅ MongoDB connected successfully!\n");

  try {
    const stats = await seedProductsFromCsv();
    console.log("=================================================");
    console.log("🎉 MASTER PRODUCT SEEDING COMPLETED!");
    console.log(`   Total Catalog Rows:    ${stats.totalItems}`);
    console.log(`   New Products Created:  ${stats.createdCount}`);
    console.log(`   Products Updated:      ${stats.updatedCount}`);
    console.log("=================================================\n");
  } catch (error) {
    console.error("❌ Seeding products failed:", error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

// Standalone runner execution
const isDirectExecution =
  process.argv[1] &&
  (process.argv[1].endsWith("seed-products.ts") || process.argv[1].endsWith("seed-products.js"));

if (isDirectExecution) {
  main().catch((err) => {
    console.error("Fatal error:", err);
    process.exit(1);
  });
}
