import { Schema, model, Document, Types } from "mongoose";
import type { DeviceInfo } from "./device.model.js";

/**
 * An access request created when a user signs in from a device that is not their approved one
 * (or from their first device when the admin policy requires first-device approval).
 * The user stays fully blocked (no session cookie) until an admin approves.
 */
export const DEVICE_REQUEST_STATUSES = ["pending", "approved", "rejected", "cancelled"] as const;
export type DeviceRequestStatus = (typeof DEVICE_REQUEST_STATUSES)[number];
export type DeviceRequestType = "first_device" | "replacement";

export interface IDeviceRequest extends Document {
  userId: Types.ObjectId;
  deviceId: Types.ObjectId; // the pending Device holding the new public key
  previousDeviceId?: Types.ObjectId | null; // the approved device at request time (null for first device)
  type: DeviceRequestType;
  status: DeviceRequestStatus;
  info: DeviceInfo;
  ip: string;
  location: string; // only from a trusted proxy header (e.g. Cloudflare country); otherwise ""
  attemptCount: number; // repeated attempts while pending are folded into one request
  lastAttemptAt: Date;
  decidedBy?: Types.ObjectId | null;
  decidedAt?: Date | null;
  reason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const deviceRequestSchema = new Schema<IDeviceRequest>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    deviceId: { type: Schema.Types.ObjectId, ref: "Device", required: true },
    previousDeviceId: { type: Schema.Types.ObjectId, ref: "Device", default: null },
    type: { type: String, enum: ["first_device", "replacement"], required: true },
    status: { type: String, enum: DEVICE_REQUEST_STATUSES, required: true, default: "pending" },
    info: {
      deviceType: { type: String, default: "unknown" },
      os: { type: String, default: "Unknown OS" },
      browser: { type: String, default: "Unknown browser" },
      userAgent: { type: String, default: "", maxlength: 512 },
    },
    ip: { type: String, default: "" },
    location: { type: String, default: "" },
    attemptCount: { type: Number, default: 1, min: 1 },
    lastAttemptAt: { type: Date, default: () => new Date() },
    decidedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    decidedAt: { type: Date, default: null },
    reason: { type: String, default: "", maxlength: 300 },
  },
  { timestamps: true }
);

// No duplicate pending records: one open request per user (concurrent attempts collapse into it).
deviceRequestSchema.index(
  { userId: 1 },
  { unique: true, partialFilterExpression: { status: "pending" }, name: "one_pending_request_per_user" }
);
deviceRequestSchema.index({ status: 1, _id: -1 });
deviceRequestSchema.index({ deviceId: 1 });

export const DeviceRequest = model<IDeviceRequest>("DeviceRequest", deviceRequestSchema);
