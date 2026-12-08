import { Request, Response } from "express";
import ExcelJS from "exceljs";
import { Readable } from "stream";
import path from "path";
import { Store } from "../models/store.model.js";
import { Location } from "../models/location.model.js";
import { broadcastCatalogUpdate } from "../websocket.js";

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
  const clean = header
    .replace(/^\uFEFF/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  if (clean === "sno" || clean === "slno" || clean === "serialno") return "sno";
  if (clean.includes("storename") || clean === "name" || clean === "store") return "name";
  if (clean.includes("areaname") || clean === "area" || clean.includes("locality")) return "area";
  if (clean === "city" || clean === "cityname" || clean === "town") return "city";
  if (clean === "district" || clean === "dist" || clean === "districtname") return "district";
  if (clean === "state" || clean === "statename") return "state";
  if (clean.includes("gst") || clean.includes("tax")) return "gst";
  if (clean.includes("address") || clean === "street") return "address";
  if (clean.includes("contact") || clean.includes("phone") || clean.includes("mobile")) return "contactPhone";
  if (clean.includes("camphor") && (clean.includes("disc") || clean.includes("dis"))) return "camphorDiscount";
  if (clean.includes("other") && (clean.includes("disc") || clean.includes("dis"))) return "otherDiscount";
  return clean;
}

function stripUtf8Bom(buffer: Buffer): Buffer {
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return buffer.subarray(3);
  }
  return buffer;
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
 * Helper to auto-generate the next unique store code sequence (STR-1001, etc.)
 */
function extractCellText(raw: any): string {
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

    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="Store_Import_Template.xlsx"'
    );
    res.setHeader("Content-Length", buffer.byteLength);
    res.status(200).send(buffer);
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

    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="Stores_Export.xlsx"'
    );
    res.setHeader("Content-Length", buffer.byteLength);
    res.status(200).send(buffer);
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

    const ext = path.extname(req.file.originalname).toLowerCase();
    const workbook = new ExcelJS.Workbook();

    if (ext === ".csv" || req.file.mimetype.includes("csv") || req.file.mimetype === "text/plain") {
      const stream = Readable.from(stripUtf8Bom(req.file.buffer));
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
      const val = extractCellText(cell.value);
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

    const errors: string[] = [];
    const parsedRows: Array<{
      name: string;
      area: string;
      hasArea: boolean;
      city: string;
      district: string;
      state: string;
      gst: string;
      address: string;
      contactPhone: string;
      camphorDiscount: number;
      otherDiscount: number;
    }> = [];

    for (let r = 2; r <= sheet.rowCount; r++) {
      const row = sheet.getRow(r);
      const rawName = extractCellText(row.getCell(colMap.name!).value);
      if (!rawName) continue;
      const name = rawName;

      const rawCity = colMap.city ? extractCellText(row.getCell(colMap.city).value) : "";
      if (!rawCity) {
        errors.push(`Row ${r}: City is required for "${name}"`);
        continue;
      }
      const city = normalizeTitleCase(rawCity);

      const rawArea = colMap.area ? extractCellText(row.getCell(colMap.area).value) : "";
      const area = rawArea ? normalizeTitleCase(rawArea) : city;
      const hasArea = Boolean(rawArea);

      const rawDistrict = colMap.district ? extractCellText(row.getCell(colMap.district).value) : "";
      const district = rawDistrict ? normalizeTitleCase(rawDistrict) : city;

      const rawState = colMap.state ? extractCellText(row.getCell(colMap.state).value) : "Tamil Nadu";
      const state = normalizeStateName(rawState || "Tamil Nadu");

      const gst = colMap.gst ? extractCellText(row.getCell(colMap.gst).value).toUpperCase() : "";
      const address = colMap.address ? extractCellText(row.getCell(colMap.address).value) : "";
      const contactPhone = colMap.contactPhone ? extractCellText(row.getCell(colMap.contactPhone).value) : "";

      const camphorCell = colMap.camphorDiscount ? row.getCell(colMap.camphorDiscount) : undefined;
      const rawCamphor = camphorCell ? Number(extractCellText(camphorCell.value).replace(/[%\s]/g, "") || 0) : 0;
      const scaledCamphor =
        camphorCell?.numFmt?.includes("%") && !isNaN(rawCamphor) && rawCamphor > 0 && rawCamphor <= 1
          ? rawCamphor * 100
          : rawCamphor;
      const camphorDiscount = isNaN(scaledCamphor) ? 0 : Math.max(0, Math.min(100, Number(scaledCamphor.toFixed(2))));

      const otherCell = colMap.otherDiscount ? row.getCell(colMap.otherDiscount) : undefined;
      const rawOther = otherCell ? Number(extractCellText(otherCell.value).replace(/[%\s]/g, "") || 0) : 0;
      const scaledOther =
        otherCell?.numFmt?.includes("%") && !isNaN(rawOther) && rawOther > 0 && rawOther <= 1
          ? rawOther * 100
          : rawOther;
      const otherDiscount = isNaN(scaledOther) ? 0 : Math.max(0, Math.min(100, Number(scaledOther.toFixed(2))));

      parsedRows.push({
        name,
        area,
        hasArea,
        city,
        district,
        state,
        gst,
        address,
        contactPhone,
        camphorDiscount,
        otherDiscount,
      });
    }

    if (parsedRows.length === 0) {
      res.status(400).json({
        success: false,
        errors: errors.slice(0, 10),
        message: errors[0] || "No valid store rows found in the spreadsheet.",
      });
      return;
    }

    // Batch-check existing stores by name + city (case-insensitive) so existing DB rows are NEVER overwritten or deleted
    const existingStoreAreaKeys = new Set<string>();
    const existingStorePhoneKeys = new Set<string>();
    const existingStoreBlankAreaKeys = new Set<string>();
    const existingStoreCityKeys = new Set<string>();
    const BATCH_SIZE = 25;

    for (let i = 0; i < parsedRows.length; i += BATCH_SIZE) {
      const batch = parsedRows.slice(i, i + BATCH_SIZE);
      const orFilters = batch.map((row) => ({
        name: { $regex: new RegExp(`^\\s*${row.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "i") },
        city: { $regex: new RegExp(`^\\s*${row.city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "i") },
      }));
      const matchedDocs = await Store.find({ $or: orFilters })
        .select("name city area contactPhone")
        .lean();

      for (const s of matchedDocs) {
        const normName = (s.name || "").trim().toLowerCase();
        const normCity = (s.city || "").trim().toLowerCase();
        const normArea = (s.area || "").trim().toLowerCase();
        existingStoreCityKeys.add(`${normName}|${normCity}`);
        if (normArea) {
          existingStoreAreaKeys.add(`${normName}|${normCity}|${normArea}`);
        } else {
          existingStoreBlankAreaKeys.add(`${normName}|${normCity}`);
        }
        if (s.contactPhone) {
          existingStorePhoneKeys.add(`${normName}|${normCity}|${s.contactPhone.trim()}`);
        }
      }
    }

    // Precompute next sequential STR- code once in memory
    const existingCodeDocs = await Store.find({ code: { $regex: /^STR-\d+$/ } })
      .select("code")
      .lean();
    const usedCodes = new Set<string>();
    let maxSeq = 1000;
    for (const s of existingCodeDocs) {
      if (s.code) {
        usedCodes.add(s.code);
        const match = s.code.match(/^STR-(\d+)$/);
        if (match && match[1]) {
          const num = parseInt(match[1], 10);
          if (num > maxSeq) maxSeq = num;
        }
      }
    }
    const allocateNextCode = () => {
      let seq = maxSeq + 1;
      while (usedCodes.has(`STR-${seq}`)) seq++;
      maxSeq = seq;
      const code = `STR-${seq}`;
      usedCodes.add(code);
      return code;
    };

    const existingLocations = await Location.find({}).select("state district city").lean();
    const knownLocationKeys = new Set(
      existingLocations.map(
        (l) => `${(l.state || "").trim().toLowerCase()}|${(l.district || "").trim().toLowerCase()}|${(l.city || "").trim().toLowerCase()}`
      )
    );
    const newLocationsToInsert: Array<{ state: string; district: string; city: string; active: boolean }> = [];

    let skippedCount = 0;
    const newStoresToInsert: Array<Record<string, unknown>> = [];

    for (const row of parsedRows) {
      const normName = row.name.trim().toLowerCase();
      const normCity = row.city.trim().toLowerCase();
      const normArea = row.area.trim().toLowerCase();
      const areaKey = `${normName}|${normCity}|${normArea}`;
      const cityKey = `${normName}|${normCity}`;
      const phoneKey = row.contactPhone ? `${normName}|${normCity}|${row.contactPhone.trim()}` : "";

      const alreadyExists =
        existingStoreAreaKeys.has(areaKey) ||
        (phoneKey ? existingStorePhoneKeys.has(phoneKey) : false) ||
        existingStoreBlankAreaKeys.has(cityKey) ||
        (!row.hasArea && existingStoreCityKeys.has(cityKey));

      if (alreadyExists) {
        skippedCount++;
        continue;
      }

      // Reserve keys immediately so duplicate rows inside the same file are also skipped
      existingStoreCityKeys.add(cityKey);
      if (normArea) {
        existingStoreAreaKeys.add(areaKey);
      } else {
        existingStoreBlankAreaKeys.add(cityKey);
      }
      if (phoneKey) existingStorePhoneKeys.add(phoneKey);

      newStoresToInsert.push({
        name: row.name,
        code: allocateNextCode(),
        area: row.area,
        city: row.city,
        district: row.district,
        state: row.state,
        gst: row.gst,
        address: row.address,
        contactPhone: row.contactPhone,
        camphorDiscount: row.camphorDiscount,
        otherDiscount: row.otherDiscount,
        type: "store",
        status: "active",
      });

      const locKey = `${row.state.toLowerCase()}|${row.district.toLowerCase()}|${row.city.toLowerCase()}`;
      if (!knownLocationKeys.has(locKey)) {
        knownLocationKeys.add(locKey);
        newLocationsToInsert.push({ state: row.state, district: row.district, city: row.city, active: true });
      }
    }

    let createdCount = 0;
    if (newStoresToInsert.length > 0) {
      const inserted = await Store.insertMany(newStoresToInsert, { ordered: false });
      createdCount = inserted.length;
    }

    if (newLocationsToInsert.length > 0) {
      await Location.insertMany(newLocationsToInsert, { ordered: false }).catch(() => {});
    }

    const message =
      createdCount > 0
        ? `Added ${createdCount} new store(s) (${skippedCount} existing skipped — existing data preserved).`
        : `No new stores added — all ${skippedCount} row(s) already exist (existing data preserved).`;

    res.json({
      success: true,
      created: createdCount,
      updated: 0,
      skipped: skippedCount,
      total: createdCount,
      errors: errors.slice(0, 10),
      message,
    });

    if (createdCount > 0 || newLocationsToInsert.length > 0) {
      try {
        if (createdCount > 0) broadcastCatalogUpdate("STORES_UPDATED");
        if (newLocationsToInsert.length > 0) broadcastCatalogUpdate("LOCATIONS_UPDATED");
      } catch {}
    }
  } catch (error: any) {
    console.error("[Store Controller] importStores error:", error);
    res.status(500).json({ success: false, message: error.message || "Failed to import stores" });
  }
}
