import { Request, Response } from "express";
import ExcelJS from "exceljs";
import { Readable } from "stream";
import path from "path";
import { Store } from "../models/store.model.js";
import { Location } from "../models/location.model.js";

/**
 * Exact store import/export header columns requested by user (Rule 1 & Rule 9).
 */
export const STORE_HEADERS = [
  "S.No",
  "STORE NAME",
  "AREA NAME",
  "CITY",
  "DISTRICT",
  "STATE",
  "GST NUMBER",
  "ADDRESS",
  "CONTACT NUMBER",
  "CAMPHOR DISC %",
  "OTHER PRODUCT DIS %",
] as const;

/**
 * Normalizes header string to standard property key.
 */
function normalizeHeaderKey(header: string): string {
  const clean = header.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (clean === "sno" || clean === "slno" || clean === "serialno") return "sno";
  if (clean.includes("storename") || clean === "name" || clean === "store") return "name";
  if (clean.includes("areaname") || clean === "area" || clean.includes("locality")) return "area";
  if (clean === "city") return "city";
  if (clean === "district" || clean === "dist") return "district";
  if (clean === "state") return "state";
  if (clean.includes("gst") || clean.includes("tax")) return "gst";
  if (clean.includes("address") || clean === "street") return "address";
  if (clean.includes("contact") || clean.includes("phone") || clean.includes("mobile")) return "contactPhone";
  if (clean.includes("camphor") && (clean.includes("disc") || clean.includes("dis"))) return "camphorDiscount";
  if (clean.includes("other") && (clean.includes("disc") || clean.includes("dis"))) return "otherDiscount";
  return clean;
}

/**
 * Normalizes state name to title case canonical (e.g. "TAMILNADU" -> "Tamil Nadu").
 */
function normalizeStateName(val: string): string {
  const clean = (val || "").trim();
  if (!clean) return "Tamil Nadu";
  const compact = clean.replace(/[\s_-]+/g, "").toLowerCase();
  if (compact === "tamilnadu") return "Tamil Nadu";
  if (compact === "kerala") return "Kerala";
  if (compact === "karnataka") return "Karnataka";
  if (compact === "andhrapradesh") return "Andhra Pradesh";
  if (compact === "telangana") return "Telangana";
  if (compact === "pondicherry" || compact === "puducherry") return "Puducherry";
  return clean
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

/**
 * Normalizes district, city, or area to Title Case canonical (e.g. "COIMBATORE" -> "Coimbatore").
 */
function normalizeTitleCase(val: string): string {
  const clean = (val || "").trim();
  if (!clean) return "";
  return clean
    .toLowerCase()
    .split(/[\s-]+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

/**
 * Background cleanup for legacy uppercase duplicates in Store and Location collections (Rule 10).
 */
async function cleanupDuplicateLocationsAndStores(): Promise<void> {
  try {
    await Store.updateMany(
      { state: { $regex: /^tamil\s*nadu$/i, $ne: "Tamil Nadu" } },
      { $set: { state: "Tamil Nadu" } }
    );
    await Store.updateMany(
      { district: { $regex: /^coimbatore$/i, $ne: "Coimbatore" } },
      { $set: { district: "Coimbatore" } }
    );
    await Store.updateMany(
      { city: { $regex: /^coimbatore$/i, $ne: "Coimbatore" } },
      { $set: { city: "Coimbatore" } }
    );
    await Location.deleteMany({
      $or: [
        { state: "TAMILNADU" },
        { district: "COIMBATORE" },
        { city: "COIMBATORE" },
      ],
    });
  } catch {
    // Non-blocking
  }
}

/**
 * Helper to auto-generate the next unique store code sequence (STR-1001, etc.)
 */
async function generateNextStoreCode(): Promise<string> {
  const stores = await Store.find({ code: { $regex: /^STR-\d+$/ } })
    .select("code")
    .lean();

  let maxSeq = 1000;
  for (const s of stores) {
    if (s.code) {
      const match = s.code.match(/^STR-(\d+)$/);
      if (match && match[1]) {
        const num = parseInt(match[1], 10);
        if (num > maxSeq) {
          maxSeq = num;
        }
      }
    }
  }

  let candidateSeq = maxSeq + 1;
  while (await Store.exists({ code: `STR-${candidateSeq}` })) {
    candidateSeq++;
  }

  return `STR-${candidateSeq}`;
}

/**
 * GET /api/stores/template
 * Downloads official blank import template Excel (.xlsx) with exact 11 header columns.
 */
export async function downloadStoreTemplate(_req: Request, res: Response): Promise<void> {
  try {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Stores Template");

    // Define columns
    sheet.columns = [
      { header: "S.No", key: "sno", width: 8 },
      { header: "STORE NAME", key: "name", width: 28 },
      { header: "AREA NAME", key: "area", width: 20 },
      { header: "CITY", key: "city", width: 18 },
      { header: "DISTRICT", key: "district", width: 18 },
      { header: "STATE", key: "state", width: 18 },
      { header: "GST NUMBER", key: "gst", width: 20 },
      { header: "ADDRESS", key: "address", width: 32 },
      { header: "CONTACT NUMBER", key: "contactPhone", width: 18 },
      { header: "CAMPHOR DISC %", key: "camphorDiscount", width: 18 },
      { header: "OTHER PRODUCT DIS %", key: "otherDiscount", width: 22 },
    ];

    // Style header row
    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
    headerRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1E293B" }, // Slate-800
    };
    headerRow.alignment = { vertical: "middle", horizontal: "center" };
    headerRow.height = 26;

    // Add sample rows for guidance
    sheet.addRow([
      1,
      "DMart",
      "sowripalayam",
      "Ariyalur",
      "Ariyalur",
      "Tamil Nadu",
      "33AAEFR3142A1ZX",
      "474, D.B. Road, sowripalayam",
      "9894678762",
      2,
      10,
    ]);

    sheet.addRow([
      2,
      "Sri Murugan Stores",
      "Gandhi Nagar",
      "Coimbatore",
      "Coimbatore",
      "Tamil Nadu",
      "",
      "12 Market Street",
      "9443312345",
      0,
      5,
    ]);

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="Store_Import_Template.xlsx"'
    );

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    console.error("[Store Controller] downloadStoreTemplate error:", error);
    res.status(500).json({ success: false, message: "Failed to generate template" });
  }
}

/**
 * GET /api/stores/export
 * Exports all registered stores into formatted Excel (.xlsx) with exact 11 header columns.
 */
export async function exportStores(_req: Request, res: Response): Promise<void> {
  try {
    await cleanupDuplicateLocationsAndStores();

    const stores = await Store.find()
      .sort({ name: 1 })
      .lean();

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Stores");

    sheet.columns = [
      { header: "S.No", key: "sno", width: 8 },
      { header: "STORE NAME", key: "name", width: 28 },
      { header: "AREA NAME", key: "area", width: 20 },
      { header: "CITY", key: "city", width: 18 },
      { header: "DISTRICT", key: "district", width: 18 },
      { header: "STATE", key: "state", width: 18 },
      { header: "GST NUMBER", key: "gst", width: 20 },
      { header: "ADDRESS", key: "address", width: 32 },
      { header: "CONTACT NUMBER", key: "contactPhone", width: 18 },
      { header: "CAMPHOR DISC %", key: "camphorDiscount", width: 18 },
      { header: "OTHER PRODUCT DIS %", key: "otherDiscount", width: 22 },
    ];

    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
    headerRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1E293B" },
    };
    headerRow.alignment = { vertical: "middle", horizontal: "center" };
    headerRow.height = 26;

    stores.forEach((s, idx) => {
      sheet.addRow([
        idx + 1,
        s.name,
        s.area || "",
        s.city || "",
        s.district || "",
        s.state || "",
        s.gst || "",
        s.address || "",
        s.contactPhone || "",
        s.camphorDiscount ?? 0,
        s.otherDiscount ?? 0,
      ]);
    });

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="Stores_Export.xlsx"'
    );

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    console.error("[Store Controller] exportStores error:", error);
    res.status(500).json({ success: false, message: "Failed to export stores" });
  }
}

/**
 * POST /api/stores/import
 * Bulk imports stores from CSV or Excel file matching the 11 header columns.
 */
export async function importStores(req: Request, res: Response): Promise<void> {
  try {
    if (!req.file || !req.file.buffer) {
      res.status(400).json({ success: false, message: "Please upload an Excel or CSV file" });
      return;
    }

    // Clean up any legacy uppercase duplicate records in database before processing (Rule 10)
    await cleanupDuplicateLocationsAndStores();

    const ext = path.extname(req.file.originalname).toLowerCase();
    const workbook = new ExcelJS.Workbook();

    if (ext === ".csv" || req.file.mimetype.includes("csv")) {
      const stream = Readable.from(req.file.buffer);
      await workbook.csv.read(stream);
    } else {
      await workbook.xlsx.load(req.file.buffer as any);
    }

    const sheet = workbook.getWorksheet(1) || workbook.worksheets[0];
    if (!sheet) {
      res.status(400).json({ success: false, message: "Spreadsheet is empty" });
      return;
    }

    // Read header row
    const firstRow = sheet.getRow(1);
    const colMap: Record<string, number> = {};

    firstRow.eachCell((cell, colNumber) => {
      const val = String(cell.value || "").trim();
      if (val) {
        const key = normalizeHeaderKey(val);
        colMap[key] = colNumber;
      }
    });

    if (!colMap.name || !colMap.city) {
      res.status(400).json({
        success: false,
        message:
          "Invalid columns. Required header columns: S.No, STORE NAME, AREA NAME, CITY, DISTRICT, STATE, GST NUMBER, ADDRESS, CONTACT NUMBER, CAMPHOR DISC %, OTHER PRODUCT DIS %",
      });
      return;
    }

    let createdCount = 0;
    let updatedCount = 0;
    const errors: string[] = [];

    for (let r = 2; r <= sheet.rowCount; r++) {
      const row = sheet.getRow(r);
      const rawName = String(row.getCell(colMap.name!).value || "").trim();
      if (!rawName) continue;
      const name = rawName;

      const rawCity = colMap.city ? String(row.getCell(colMap.city).value || "").trim() : "";
      if (!rawCity) {
        errors.push(`Row ${r}: City is required for "${name}"`);
        continue;
      }
      const city = normalizeTitleCase(rawCity);

      const rawArea = colMap.area ? String(row.getCell(colMap.area).value || "").trim() : "";
      const area = rawArea ? normalizeTitleCase(rawArea) : city;

      const rawDistrict = colMap.district ? String(row.getCell(colMap.district).value || "").trim() : "";
      const district = rawDistrict ? normalizeTitleCase(rawDistrict) : city;

      const rawState = colMap.state ? String(row.getCell(colMap.state).value || "").trim() : "Tamil Nadu";
      const state = normalizeStateName(rawState);

      const gst = colMap.gst ? String(row.getCell(colMap.gst).value || "").trim().toUpperCase() : "";
      const address = colMap.address ? String(row.getCell(colMap.address).value || "").trim() : "";
      const contactPhone = colMap.contactPhone ? String(row.getCell(colMap.contactPhone).value || "").trim() : "";

      const rawCamphor = colMap.camphorDiscount ? Number(row.getCell(colMap.camphorDiscount).value) : 0;
      const camphorDiscount = isNaN(rawCamphor) ? 0 : Math.max(0, Math.min(100, rawCamphor));

      const rawOther = colMap.otherDiscount ? Number(row.getCell(colMap.otherDiscount).value) : 0;
      const otherDiscount = isNaN(rawOther) ? 0 : Math.max(0, Math.min(100, rawOther));

      // Find existing store using case-insensitive regular expression to avoid duplicate stores (Rule 1 & Rule 9)
      const nameEscaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const cityEscaped = city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const distEscaped = district.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      let existing = await Store.findOne({
        name: { $regex: new RegExp(`^\\s*${nameEscaped}\\s*$`, "i") },
        $or: [
          { city: { $regex: new RegExp(`^\\s*${cityEscaped}\\s*$`, "i") } },
          { district: { $regex: new RegExp(`^\\s*${distEscaped}\\s*$`, "i") } },
          ...(contactPhone ? [{ contactPhone }] : []),
        ],
      });

      if (!existing) {
        // Fallback: Check if store name is unique case-insensitively
        existing = await Store.findOne({
          name: { $regex: new RegExp(`^\\s*${nameEscaped}\\s*$`, "i") },
        });
      }

      if (existing) {
        existing.name = name;
        existing.area = area || existing.area;
        existing.city = city || existing.city;
        existing.district = district || existing.district;
        existing.state = state || existing.state;
        if (gst) existing.gst = gst;
        if (address) existing.address = address;
        if (contactPhone) existing.contactPhone = contactPhone;
        existing.camphorDiscount = camphorDiscount;
        existing.otherDiscount = otherDiscount;
        await existing.save();
        updatedCount++;
      } else {
        const code = await generateNextStoreCode();
        await Store.create({
          name,
          code,
          area,
          city,
          district,
          state,
          gst,
          address,
          contactPhone,
          camphorDiscount,
          otherDiscount,
          type: "store",
          status: "active",
        });
        createdCount++;
      }

      // Auto-save location hierarchy to Master Locations DB without inserting duplicate casings (Rule 10)
      try {
        const stateEsc = state.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const distEsc = district.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const cityEsc = city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

        const existingLoc = await Location.findOne({
          state: { $regex: new RegExp(`^\\s*${stateEsc}\\s*$`, "i") },
          district: { $regex: new RegExp(`^\\s*${distEsc}\\s*$`, "i") },
          city: { $regex: new RegExp(`^\\s*${cityEsc}\\s*$`, "i") },
        });

        if (!existingLoc) {
          await Location.create({ state, district, city, active: true });
        }
      } catch {
        // Ignore duplicate key error on location upsert
      }
    }

    res.json({
      success: true,
      created: createdCount,
      updated: updatedCount,
      total: createdCount + updatedCount,
      errors: errors.slice(0, 10),
      message: `Successfully processed ${createdCount + updatedCount} stores (${createdCount} added, ${updatedCount} updated)`,
    });
  } catch (error: any) {
    console.error("[Store Controller] importStores error:", error);
    res.status(500).json({ success: false, message: error.message || "Failed to import stores" });
  }
}
