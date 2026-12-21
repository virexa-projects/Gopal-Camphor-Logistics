import { Schema, model, Document, Types } from "mongoose";

/**
 * Append-only audit trail for device security events (never deleted on device replacement).
 * Doubles as the per-user "device login history" in the admin dashboard.
 */
export const DEVICE_AUDIT_EVENTS = [
  "login_success",
  "login_blocked", // credential belongs to a pending/rejected/revoked device
  "login_failed", // signature / challenge verification failed
  "device_registered", // first device auto-approved
  "request_created",
  "request_repeated",
  "request_approved",
  "request_rejected",
  "device_revoked",
  "enrollment_authorized",
  "policy_updated",
  "sessions_revoked",
] as const;
export type DeviceAuditEvent = (typeof DEVICE_AUDIT_EVENTS)[number];

export interface IDeviceAudit extends Document {
  event: DeviceAuditEvent;
  userId?: Types.ObjectId | null; // the account the event is about
  actorId?: Types.ObjectId | null; // admin who acted (null for user/system events)
  deviceId?: Types.ObjectId | null;
  requestId?: Types.ObjectId | null;
  ip: string;
  userAgent: string;
  details: string;
  createdAt: Date;
}

const deviceAuditSchema = new Schema<IDeviceAudit>(
  {
    event: { type: String, enum: DEVICE_AUDIT_EVENTS, required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    actorId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    deviceId: { type: Schema.Types.ObjectId, ref: "Device", default: null },
    requestId: { type: Schema.Types.ObjectId, ref: "DeviceRequest", default: null },
    ip: { type: String, default: "" },
    userAgent: { type: String, default: "", maxlength: 512 },
    details: { type: String, default: "", maxlength: 500 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Cursor-paginated history views: global feed and per-user feed.
// The global feed uses the built-in _id index (cannot be redefined).
deviceAuditSchema.index({ userId: 1, _id: -1 });

export const DeviceAudit = model<IDeviceAudit>("DeviceAudit", deviceAuditSchema);
