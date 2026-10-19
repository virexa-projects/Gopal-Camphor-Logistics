import mongoose from "mongoose";
import { ENV } from "./env.js";

/**
 * Connect to MongoDB with auto-retry and index creation enabled.
 * Uses high-performance connection pool settings.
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
  } catch (error) {
    console.error("[MongoDB] Connection failure:", error);
    // Do not crash server in development if MongoDB isn't running yet, allowing developers to see friendly API responses
    if (ENV.isProduction) {
      process.exit(1);
    }
  }
}
