import dotenv from "dotenv";

// Load environment variables from .env file
dotenv.config();

/**
 * Production-ready typed environment configuration for Backend API (Rule 8 & Rule 9).
 */
export const ENV = {
  PORT: Number(process.env.PORT) || 5000,
  NODE_ENV: (process.env.NODE_ENV || "development") as "development" | "production" | "test",
  isProduction: process.env.NODE_ENV === "production",

  // Database Connection
  MONGO_URI: process.env.MONGO_URI || "mongodb://127.0.0.1:27017/gopal_camphor_logistics",

  // Authentication & Security
  JWT_SECRET: process.env.JWT_SECRET || "gopal_camphor_super_secure_jwt_secret_key_2026_xyz",
  CLIENT_URL: process.env.CLIENT_URL || "http://localhost:5173",

  // CORS whitelist
  CORS_ORIGINS: process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(",").map((o) => o.trim()).filter(Boolean)
    : [
        process.env.CLIENT_URL || "http://localhost:5173",
        "http://localhost:5173",
        "http://localhost:8080",
        "http://127.0.0.1:5173",
      ],

  // HTTP-only Cookie Settings
  COOKIE_SECRET: process.env.COOKIE_SECRET || "gopal_camphor_cookie_secret_key",
  COOKIE_NAME: process.env.COOKIE_NAME || "token",
  COOKIE_DOMAIN: process.env.COOKIE_DOMAIN || undefined,
  COOKIE_SAME_SITE: (process.env.COOKIE_SAME_SITE as "none" | "lax" | "strict" | undefined) ||
    (process.env.NODE_ENV === "production" ? "none" : "lax"),
  COOKIE_SECURE: process.env.COOKIE_SECURE
    ? process.env.COOKIE_SECURE === "true"
    : process.env.NODE_ENV === "production",
} as const;
