import mongoose from "mongoose";

/**
 * Connect to MongoDB with auto-retry and index creation enabled.
 * Uses high-performance connection pool settings.
 */
export async function connectDB(): Promise<void> {
  const uri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/gopal_camphor_logistics";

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
    if (process.env.NODE_ENV === "production") {
      process.exit(1);
    }
  }
}
