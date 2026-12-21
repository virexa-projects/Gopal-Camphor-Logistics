import type { Request } from "express";
import type { DeviceInfo } from "../models/device.model.js";

/**
 * Human-readable device/browser/OS labels for the admin dashboard.
 *
 * SECURITY NOTE: this is DISPLAY information only. User-agent strings are trivially spoofed and
 * are never used to decide whether a device is trusted - only the WebAuthn signature is.
 */
export function parseUserAgent(uaRaw: string | undefined): DeviceInfo {
  const ua = (uaRaw || "").slice(0, 512);

  let os = "Unknown OS";
  // iPadOS 13+ reports as Macintosh; touch support is not visible server-side, so "Mac" may be an iPad.
  if (/iPad/i.test(ua)) os = "iPadOS";
  else if (/iPhone|iPod/i.test(ua)) os = "iOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Windows NT/i.test(ua)) os = "Windows";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/CrOS/i.test(ua)) os = "ChromeOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  let browser = "Unknown browser";
  if (/EdgA?\//i.test(ua)) browser = "Edge";
  else if (/SamsungBrowser\//i.test(ua)) browser = "Samsung Internet";
  else if (/OPR\//i.test(ua)) browser = "Opera";
  else if (/Firefox\/|FxiOS\//i.test(ua)) browser = "Firefox";
  else if (/CriOS\//i.test(ua)) browser = "Chrome";
  else if (/Chrome\//i.test(ua)) browser = "Chrome";
  else if (/Safari\//i.test(ua)) browser = "Safari";

  let deviceType = "desktop";
  if (/iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) deviceType = "tablet";
  else if (/Mobi|iPhone|iPod|Android/i.test(ua)) deviceType = "mobile";
  if (!ua) deviceType = "unknown";

  return { deviceType, os, browser, userAgent: ua };
}

/** Client IP (Express resolves X-Forwarded-For because server sets `trust proxy` = 1). */
export function clientIp(req: Request): string {
  return (req.ip || req.socket?.remoteAddress || "").replace(/^::ffff:/, "").slice(0, 64);
}

/**
 * Approximate location, ONLY from a header set by a trusted edge proxy (Cloudflare adds
 * CF-IPCountry). Without such a proxy we return "" rather than guessing from an IP database.
 */
export function approximateLocation(req: Request): string {
  const country = req.headers["cf-ipcountry"];
  if (typeof country === "string" && /^[A-Z]{2}$/.test(country) && country !== "XX") {
    return country;
  }
  return "";
}
