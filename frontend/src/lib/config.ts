/**
 * Application environment configuration module (Rule 1 & Rule 9).
 * Centralizes all environment variables for development and production environments.
 */
export const APP_CONFIG = {
  appName: import.meta.env.VITE_APP_NAME || "Gopal Karpooram Logistics",
  env: ((import.meta.env.VITE_APP_ENV || import.meta.env.MODE || "development") as string) as
    | "development"
    | "production"
    | "test",
  isProduction: (import.meta.env.VITE_APP_ENV || import.meta.env.MODE) === "production",
  /**
   * Base API endpoint. Empty string uses the current origin / Vite reverse proxy.
   * In production, set to full URL e.g. https://api.gopalcamphor.com
   */
  apiUrl: import.meta.env.VITE_API_URL || "",
  /**
   * WebSocket stream endpoint. Empty string uses dynamic window.location host.
   * In production, set to e.g. wss://api.gopalcamphor.com/ws
   */
  wsUrl: import.meta.env.VITE_WS_URL || "",
  /**
   * Default target WhatsApp number for order dispatch (e.g. 919944943245).
   */
  whatsappTargetPhone: import.meta.env.VITE_WHATSAPP_TARGET_PHONE || "919944943245",
  /**
   * Public domain / base URL for generating external shareable links (such as tax invoices).
   * In production, set to e.g. https://orders.gopalcamphor.com
   */
  publicAppUrl: import.meta.env.VITE_PUBLIC_APP_URL || "",
} as const;

/**
 * Resolves a backend API path against APP_CONFIG.apiUrl so separated frontend/backend
 * deployments route requests to the backend origin instead of the frontend origin (Rule 1 & Rule 3).
 * Safely avoids duplicate "/api/api/..." segments when VITE_API_URL ends with "/api".
 */
export function resolveApiUrl(path: string, baseOverride: string = APP_CONFIG.apiUrl): string {
  const base = (baseOverride || "").trim().replace(/\/+$/, "");
  if (!base || /^https?:\/\//i.test(path) || path.startsWith("data:") || path.startsWith("blob:")) {
    return path;
  }
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const cleanBase =
    base.toLowerCase().endsWith("/api") &&
    (normalizedPath.startsWith("/api/") || normalizedPath === "/api" || normalizedPath.startsWith("/uploads/"))
      ? base.slice(0, -4)
      : base;
  return `${cleanBase}${normalizedPath}`;
}

/**
 * Resolves backend-hosted /uploads and /api asset URLs against APP_CONFIG.apiUrl,
 * keeping frontend static assets (e.g. /images/..., /favicon.png) on the frontend origin.
 */
export function resolveUploadUrl(src: string): string {
  if (src.startsWith("/uploads/") || src.startsWith("/api/")) {
    return resolveApiUrl(src);
  }
  return src;
}
