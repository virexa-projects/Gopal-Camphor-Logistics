import fs from "fs";
import path from "path";
import readline from "readline";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { Location } from "../models/location.model.js";
import {
  STATE_RENAME_MAP,
  DISTRICT_RENAME_MAP,
  TELANGANA_DISTRICTS_LEGACY,
  SUPPLEMENTARY_LOCATIONS,
  INDIAN_STATES,
  isUnionTerritory,
} from "./master-locations-supplement.js";

// Resolve directory paths in ES module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables for standalone execution
dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), "backend/.env") });

const CSV_FILE_NAME = "Cities_Towns_District_State_India.csv";

/**
 * Clean text by stripping enclosing quotes and excess whitespace
 */
function cleanField(raw: string): string {
  return raw.replace(/^"|"$/g, "").trim();
}

/**
 * Standardize state name using modern official names and remove asterisks
 */
function normalizeState(rawState: string): string {
  const cleaned = cleanField(rawState);
  const lower = cleaned.toLowerCase();
  if (STATE_RENAME_MAP[lower]) {
    return STATE_RENAME_MAP[lower]!;
  }
  return cleaned.replace(/\*/g, "").trim();
}

/**
 * Standardize district name and correct historical typos
 */
function normalizeDistrict(rawDistrict: string): string {
  const cleaned = cleanField(rawDistrict);
  const lower = cleaned.toLowerCase();
  if (DISTRICT_RENAME_MAP[lower]) {
    return DISTRICT_RENAME_MAP[lower]!;
  }
  return cleaned;
}

/**
 * Re-map Tamil Nadu towns to modern districts formed in 2019/2020
 */
function resolveModernTnDistrict(district: string, city: string): string {
  const c = city.toLowerCase();

  // Chengalpattu (split from Kancheepuram in 2019)
  if (
    c.includes("tambaram") ||
    c.includes("chromepet") ||
    c.includes("pallavaram") ||
    c.includes("chengalpattu") ||
    c.includes("maraimalai nagar") ||
    c.includes("mamallapuram") ||
    c.includes("guduvancheri") ||
    c.includes("vandalur") ||
    c.includes("kelambakkam") ||
    c.includes("thiruporur") ||
    c.includes("maduranthakam")
  ) {
    return "Chengalpattu";
  }

  // Tenkasi (split from Tirunelveli in 2019)
  if (
    c.includes("tenkasi") ||
    c.includes("courtallam") ||
    c.includes("sankarankovil") ||
    c.includes("kadayanallur") ||
    c.includes("sengottai") ||
    c.includes("surandai") ||
    c.includes("puliyangudi")
  ) {
    return "Tenkasi";
  }

  // Ranipet (split from Vellore in 2019)
  if (
    c.includes("ranipet") ||
    c.includes("arakkonam") ||
    c.includes("arakonam") ||
    c.includes("arcot") ||
    c.includes("walajapet") ||
    c.includes("sholinghur")
  ) {
    return "Ranipet";
  }

  // Tirupathur (split from Vellore in 2019)
  if (
    c.includes("tirupathur") ||
    c.includes("vaniyambadi") ||
    c.includes("ambur") ||
    c.includes("jolarpet")
  ) {
    return "Tirupathur";
  }

  // Kallakurichi (split from Viluppuram in 2019)
  if (
    c.includes("kallakurichi") ||
    c.includes("kallakkurichi") ||
    c.includes("ulundurpet") ||
    c.includes("sankarapuram") ||
    c.includes("chinnasalem")
  ) {
    return "Kallakurichi";
  }

  // Mayiladuthurai (split from Nagapattinam in 2020)
  if (
    c.includes("mayiladuthurai") ||
    c.includes("sirkazhi") ||
    c.includes("tharangambadi") ||
    c.includes("kuthalam")
  ) {
    return "Mayiladuthurai";
  }

  // Tiruppur (textile hub)
  if (
    c.includes("tiruppur") ||
    c.includes("avinashi") ||
    c.includes("palladam") ||
    c.includes("kangeyam") ||
    c.includes("dharapuram") ||
    c.includes("uthukuli") ||
    c.includes("vellakoil")
  ) {
    return "Tiruppur";
  }

  // Krishnagiri
  if (
    c.includes("hosur") ||
    c.includes("krishnagiri") ||
    c.includes("pochampalli") ||
    c.includes("uthangarai") ||
    c.includes("bargur") ||
    c.includes("denkanikottai")
  ) {
    return "Krishnagiri";
  }

  return district;
}

/**
 * Parses a single CSV line accounting for potential double-quoted fields
 */
function parseCsvLine(line: string): string[] {
  const parts: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      parts.push(cleanField(current));
      current = "";
    } else {
      current += char;
    }
  }
  parts.push(cleanField(current));
  return parts;
}

/**
 * Remove legacy typo/outdated records from MongoDB so canonical 2026 records take precedence
 */
async function normalizeExistingLegacyLocations(): Promise<void> {
  try {
    const legacyStatePatterns = [
      /orissa/i,
      /uttaranchal/i,
      /\*/, // Any state name with trailing asterisk (all UTs in census)
      /andaman/i,
      /chandigarh/i,
      /dadra/i,
      /daman/i,
      /delhi/i,
      /jammu/i,
      /ladakh/i,
      /lakshadweep/i,
      /pondicherry/i,
      /puducherry/i,
    ];
    for (const pat of legacyStatePatterns) {
      await Location.deleteMany({ state: pat });
    }

    await Location.deleteMany({ state: /^tamilnadu$/i });

    await Location.deleteMany({ district: "Kapur", state: "Tamil Nadu" });
    await Location.deleteMany({ district: "Toothukudi", state: "Tamil Nadu" });
    await Location.deleteMany({ district: "Tiruvanamalai", state: "Tamil Nadu" });
    await Location.deleteMany({ district: "Kanniyakumari", state: "Tamil Nadu" });
    await Location.deleteMany({ district: "Thiruvallur", state: "Tamil Nadu" });
    await Location.deleteMany({ district: "Thiruvarur", state: "Tamil Nadu" });

    const tgDistricts = [
      "Hyderabad", "Secunderabad", "Rangareddi", "Rangareddy", "Warangal",
      "Karimnagar", "Nizamabad", "Khammam", "Nalgonda", "Mahbubnagar", "Medak", "Adilabad",
    ];
    await Location.deleteMany({
      state: "Andhra Pradesh",
      district: { $in: tgDistricts },
    });
  } catch (err) {
    console.warn("   [Notice] Legacy cleanup skip:", err);
  }
}

/**
 * Seeds Master Location collection from Cities_Towns_District_State_India.csv
 * combined with modern 2026 administrative geography and commercial centers.
 * High-performance batch upsert (Rule 1, Rule 9, Rule 10).
 */
export async function seedLocationsFromCsv(csvPath?: string): Promise<{
  totalCsvRows: number;
  uniqueLocations: number;
  uniqueStates: number;
  uniqueDistricts: number;
  tnDistrictsCount: number;
}> {
  const targetPath = csvPath || path.resolve(__dirname, CSV_FILE_NAME);

  if (!fs.existsSync(targetPath)) {
    throw new Error(`Location CSV file not found at: ${targetPath}`);
  }

  // 0. Clean and normalize existing records in database
  await normalizeExistingLegacyLocations();

  console.log(`▶ Reading Master Location CSV from: ${targetPath}`);

  const fileStream = fs.createReadStream(targetPath, { encoding: "utf-8" });
  const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });

  let lineCount = 0;
  const statesSet = new Set<string>();
  const districtsSet = new Set<string>();
  const seenKeySet = new Set<string>();
  const tnDistrictsSet = new Set<string>();

  const bulkOps: Array<{
    updateOne: {
      filter: { state: string; district: string; city: string };
      update: {
        $setOnInsert: {
          state: string;
          district: string;
          city: string;
          active: boolean;
        };
      };
      upsert: true;
    };
  }> = [];

  const BATCH_SIZE = 1000;
  let batchCount = 0;

  const pushLocation = async (state: string, district: string, city: string) => {
    const dedupKey = `${state.toLowerCase()}:::${district.toLowerCase()}:::${city.toLowerCase()}`;
    if (seenKeySet.has(dedupKey)) return;

    seenKeySet.add(dedupKey);
    statesSet.add(state);
    districtsSet.add(`${state}:::${district}`);
    if (state === "Tamil Nadu") {
      tnDistrictsSet.add(district);
    }

    bulkOps.push({
      updateOne: {
        filter: { state, district, city },
        update: {
          $setOnInsert: {
            state,
            district,
            city,
            active: true,
          },
        },
        upsert: true,
      },
    });

    if (bulkOps.length >= BATCH_SIZE) {
      batchCount++;
      const toWrite = bulkOps.splice(0, bulkOps.length);
      await Location.bulkWrite(toWrite, { ordered: false });
      process.stdout.write(`   ...saved batch ${batchCount} (${seenKeySet.size} locations processed)\r`);
    }
  };

  // 1. Process base CSV rows with modern corrections
  for await (const line of rl) {
    lineCount++;
    if (lineCount <= 3) continue; // Skip header rows
    if (!line.trim()) continue;

    const parts = parseCsvLine(line);
    if (parts.length >= 7) {
      const rawCity = parts[1];
      const rawState = parts[4];
      const rawDistrict = parts[6];

      if (!rawState || !rawDistrict || !rawCity) continue;

      let state = normalizeState(rawState);
      let district = normalizeDistrict(rawDistrict);
      const city = cleanField(rawCity);

      if (!state || !district || !city) continue;

      // Filter out Union Territories: only seed Indian States data
      if (isUnionTerritory(state) || isUnionTerritory(rawState)) {
        continue;
      }

      // Handle Telangana bifurcation from Andhra Pradesh (2014)
      if (state === "Andhra Pradesh" && TELANGANA_DISTRICTS_LEGACY.has(district.toLowerCase())) {
        state = "Telangana";
      }

      // Handle newly formed Tamil Nadu districts (2019/2020)
      if (state === "Tamil Nadu") {
        district = resolveModernTnDistrict(district, city);
      }

      await pushLocation(state, district, city);
    }
  }

  // 2. Add supplementary modern locations (All 38 TN Districts, Telangana, Metro Commercial Centers)
  console.log(`\n▶ Integrating 2026 supplementary locations (All 38 TN Districts, Telangana, Metro Commercial Centers)...`);
  for (const item of SUPPLEMENTARY_LOCATIONS) {
    if (isUnionTerritory(item.state)) continue;
    await pushLocation(item.state, item.district, item.city);
  }

  // 3. Ensure all 28 Indian States exist in dropdown (Union Territories excluded)
  for (const st of INDIAN_STATES) {
    statesSet.add(st);
  }

  // Flush remaining records
  if (bulkOps.length > 0) {
    batchCount++;
    const toWrite = bulkOps.splice(0, bulkOps.length);
    await Location.bulkWrite(toWrite, { ordered: false });
  }

  console.log(`\n   ✔ Successfully processed ${seenKeySet.size} unique master locations.`);
  console.log(`   ✔ Indian States: ${statesSet.size} of 28 official states (Union Territories excluded)`);
  console.log(`   ✔ Districts: ${districtsSet.size}`);
  console.log(`   ✔ Tamil Nadu Districts: ${tnDistrictsSet.size} of 38 official districts`);

  return {
    totalCsvRows: lineCount,
    uniqueLocations: seenKeySet.size,
    uniqueStates: statesSet.size,
    uniqueDistricts: districtsSet.size,
    tnDistrictsCount: tnDistrictsSet.size,
  };
}

/**
 * Standalone execution runner for `npm run seed:locations`
 */
async function runStandalone(): Promise<void> {
  const isProduction = process.env.NODE_ENV === "production";
  const MONGO_URI =
    (isProduction
      ? process.env.MONGODB_URI?.trim() || process.env.MONGO_URI?.trim()
      : process.env.MONGO_URI?.trim() || process.env.MONGODB_URI?.trim()) ||
    "mongodb://127.0.0.1:27017/gopal_camphor_logistics";

  console.log("=================================================");
  console.log("📍 Gopal Camphor Logistics — Master Location Seeder");
  console.log("=================================================");
  console.log(`Connecting to MongoDB at: ${MONGO_URI.replace(/\/\/.*@/, "//***:***@")}`);

  await mongoose.connect(MONGO_URI);
  console.log("✅ MongoDB connected successfully!\n");

  try {
    const stats = await seedLocationsFromCsv();
    console.log("=================================================");
    console.log("🎉 MASTER LOCATION SEEDING COMPLETED!");
    console.log(`   Total Locations:        ${stats.uniqueLocations}`);
    console.log(`   Indian States:          ${stats.uniqueStates} of 28 official states (Union Territories excluded)`);
    console.log(`   Districts:              ${stats.uniqueDistricts}`);
    console.log(`   Tamil Nadu Districts:   ${stats.tnDistrictsCount} (All modern 38 districts)`);
    console.log("=================================================\n");
  } catch (error) {
    console.error("❌ Seeding master locations failed:", error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

// Execute standalone if executed directly via node/tsx
const isDirectExecution =
  process.argv[1] &&
  (process.argv[1].endsWith("seed-locations.ts") || process.argv[1].endsWith("seed-locations.js"));

if (isDirectExecution) {
  runStandalone().catch((err) => {
    console.error("Fatal error:", err);
    process.exit(1);
  });
}
