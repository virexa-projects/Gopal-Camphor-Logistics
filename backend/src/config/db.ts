import mongoose from "mongoose";
import { ENV } from "./env.js";
import { autoSeedLocationsIfEmpty } from "../controllers/location.helpers.js";
import { backfillMissingStaffIds } from "../utils/staff-id.js";

/**
 * Connect to MongoDB with auto-retry and index creation enabled.
 * Runs idempotent startup backfills once after connection so GET endpoints stay strictly read-only.
 */
export async function connectDB(): Promise<void> {
  const uri = ENV.MONGO_URI;

  try {
    mongoose.set("strictQuery", true);
    await mongoose.connect(uri, {
      maxPoolSize: 50, // Optimize for high throughput GET/POST queries
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`[MongoDB] Connected successfully to: ${uri.replace(/\/\/.*@/, "//***:***@")}`);

    void Promise.all([
      autoSeedLocationsIfEmpty().catch((err) => console.warn("[Startup] Location seed skipped:", err)),
      backfillMissingStaffIds().catch((err) => console.warn("[Startup] Staff ID backfill skipped:", err)),
    ]);
  } catch (error) {
    console.error("[MongoDB] Connection failure:", error);
    // Do not crash server in development if MongoDB isn't running yet, allowing developers to see friendly API responses
    if (ENV.isProduction) {
      process.exit(1);
    }
  }
}
