import { Schema, model, Document, Types } from "mongoose";

/**
 * Server-side record for every issued session JWT (identified by its `jti`).
 *
 * The JWT alone is never trusted: every REST request and WebSocket connection checks that its
 * session row exists, is not revoked, and still belongs to an approved device. Revoking a row
 * (logout, device replacement, password reset, deactivation) therefore takes effect immediately,
 * even though the JWT itself has not expired.
 */
export interface IDeviceSession extends Document {
  jti: string;
  userId: Types.ObjectId;
  deviceId: Types.ObjectId;
  ip: string;
  userAgent: string;
  revokedAt?: Date | null;
  revokeReason?: string;
  expiresAt: Date;
  createdAt: Date;
}

const deviceSessionSchema = new Schema<IDeviceSession>(
  {
    jti: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    deviceId: { type: Schema.Types.ObjectId, ref: "Device", required: true },
    ip: { type: String, default: "" },
    userAgent: { type: String, default: "", maxlength: 512 },
    revokedAt: { type: Date, default: null },
    revokeReason: { type: String, default: "" },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

deviceSessionSchema.index({ userId: 1, revokedAt: 1 });
deviceSessionSchema.index({ deviceId: 1, revokedAt: 1 });
// Expired sessions are useless (JWT also expired), let MongoDB clean them up.
deviceSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const DeviceSession = model<IDeviceSession>("DeviceSession", deviceSessionSchema);
