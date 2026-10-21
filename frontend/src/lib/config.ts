/**
 * Application environment configuration module (Rule 1 & Rule 9).
 * Centralizes all environment variables for development and production environments.
 */
const env = import.meta.env as Record<string, string | undefined>;

export const APP_CONFIG = {
  appName: env["VITE_APP_NAME"] || "Gopal Karpooram Logistics",
  env: ((env["VITE_APP_ENV"] || env["MODE"] || "development") as string) as
    | "development"
    | "production"
    | "test",
  isProduction: (env["VITE_APP_ENV"] || env["MODE"]) === "production",
  /**
   * Base API endpoint. Empty string uses the current origin / Vite reverse proxy.
   * In production, set to full URL e.g. https://api.gopalcamphor.com
   */
  apiUrl: env["VITE_API_URL"] || "",
  /**
   * WebSocket stream endpoint. Empty string uses dynamic window.location host.
   * In production, set to e.g. wss://api.gopalcamphor.com/ws
   */
  wsUrl: env["VITE_WS_URL"] || "",
  /**
   * Default target WhatsApp number for order dispatch (e.g. 919944943245).
   */
  whatsappTargetPhone: env["VITE_WHATSAPP_TARGET_PHONE"] || "919944943245",
  /**
   * Public domain / base URL for generating external shareable links (such as tax invoices).
   * In production, set to e.g. https://orders.gopalcamphor.com
   */
  publicAppUrl: env["VITE_PUBLIC_APP_URL"] || "",
} as const;
