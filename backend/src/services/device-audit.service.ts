import type { Request } from "express";
import { DeviceAudit, type DeviceAuditEvent } from "../models/device-audit.model.js";
import { broadcastToAdmins } from "../websocket.js";
import { clientIp } from "../utils/request-meta.js";

/**
 * Writes an append-only audit entry. Failures are logged, never thrown: an audit hiccup must not
 * turn into "login allowed" or "approval half-done", and callers already completed the real work.
 */
export async function audit(
  event: DeviceAuditEvent,
  fields: {
    req?: Request;
    userId?: unknown;
    actorId?: unknown;
    deviceId?: unknown;
    requestId?: unknown;
    details?: string;
  }
): Promise<void> {
  try {
    await DeviceAudit.create({
      event,
      userId: fields.userId ?? null,
      actorId: fields.actorId ?? null,
      deviceId: fields.deviceId ?? null,
      requestId: fields.requestId ?? null,
      ip: fields.req ? clientIp(fields.req) : "",
      userAgent: fields.req ? String(fields.req.headers["user-agent"] || "").slice(0, 512) : "",
      details: (fields.details || "").slice(0, 500),
    });
  } catch (err: any) {
    console.error(`[DeviceAudit] Failed to record ${event}:`, err?.message || err);
  }
}

/**
 * Instant admin notification over the existing realtime channel. The admin dashboard shows a
 * toast + refreshes the pending badge. Admins who are offline see the pending list on next visit.
 */
export type DeviceAlertType =
  | "DEVICE_REQUEST_CREATED"
  | "DEVICE_REQUEST_REPEATED"
  | "DEVICE_REQUEST_DECIDED"
  | "DEVICE_REVOKED"
  | "DEVICE_UNAUTHORIZED_ATTEMPTS";

export function notifyAdmins(type: DeviceAlertType, data: Record<string, unknown>): void {
  const sent = broadcastToAdmins(type, data);
  console.log(`[DeviceAuth] ${type} -> ${sent} admin socket(s)`, JSON.stringify(data).slice(0, 300));
}
