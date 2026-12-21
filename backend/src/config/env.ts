import dotenv from "dotenv";

// Load environment variables from .env file
dotenv.config();

const nodeEnv = (process.env.NODE_ENV || "development") as "development" | "production" | "test";
const isProduction = nodeEnv === "production";

function resolveRequiredSecret(envValue: string | undefined, devFallback: string, name: string): string {
  const trimmed = envValue?.trim();
  if (trimmed) return trimmed;
  if (isProduction) {
    throw new Error(`[ENV] Missing required ${name} environment variable in production.`);
  }
  return devFallback;
}

const resolvedMongoUri = isProduction
  ? process.env.MONGODB_URI?.trim() ||
    process.env.MONGO_URI?.trim() ||
    "mongodb://127.0.0.1:27017/gopal_camphor_logistics"
  : process.env.MONGO_URI?.trim() ||
    process.env.MONGODB_URI?.trim() ||
    "mongodb://127.0.0.1:27017/gopal_camphor_logistics";

if (isProduction && resolvedMongoUri.includes("YOUR_PASSWORD")) {
  throw new Error(
    "[ENV] Replace YOUR_PASSWORD in MONGODB_URI (backend/.env) before starting in production."
  );
}

/**
 * Production-ready typed environment configuration for Backend API (Rule 8 & Rule 9).
 */
export const ENV = {
  PORT: Number(process.env.PORT) || 5000,
  NODE_ENV: nodeEnv,
  isProduction,

  // Database Connection: uses MONGODB_URI first in production and MONGO_URI first in development
  MONGO_URI: resolvedMongoUri,
  MONGODB_URI: resolvedMongoUri,

  // Authentication & Security (must be provided via environment in production)
  JWT_SECRET: resolveRequiredSecret(
    process.env.JWT_SECRET,
    "gopal_camphor_dev_jwt_secret_key",
    "JWT_SECRET"
  ),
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
  COOKIE_SECRET: resolveRequiredSecret(
    process.env.COOKIE_SECRET,
    "gopal_camphor_dev_cookie_secret_key",
    "COOKIE_SECRET"
  ),
  COOKIE_NAME: process.env.COOKIE_NAME || "token",
  COOKIE_DOMAIN: process.env.COOKIE_DOMAIN || undefined,
  COOKIE_SAME_SITE: (process.env.COOKIE_SAME_SITE as "none" | "lax" | "strict" | undefined) ||
    (isProduction ? "none" : "lax"),
  COOKIE_SECURE: process.env.COOKIE_SECURE
    ? process.env.COOKIE_SECURE === "true"
    : isProduction,

  // Short-lived cookie that only proves "password was correct"; it never grants API access.
  PREAUTH_COOKIE_NAME: process.env.PREAUTH_COOKIE_NAME || "gk_preauth",

  // WebAuthn / passkey relying-party configuration (single-device login, see services/webauthn.service.ts).
  // WEBAUTHN_ORIGINS: exact browser origins allowed to complete passkey ceremonies (comma-separated).
  // WEBAUTHN_RP_ID is derived from the matching origin's hostname unless explicitly pinned.
  WEBAUTHN_RP_NAME: process.env.WEBAUTHN_RP_NAME?.trim() || "Gopal Karpooram",
  WEBAUTHN_RP_ID: process.env.WEBAUTHN_RP_ID?.trim() || undefined,
  WEBAUTHN_ORIGINS: (process.env.WEBAUTHN_ORIGINS || process.env.CLIENT_URL || "http://localhost:5173")
    .split(",")
    .map((o) => o.trim().replace(/\/+$/, ""))
    .filter(Boolean),
} as const;
