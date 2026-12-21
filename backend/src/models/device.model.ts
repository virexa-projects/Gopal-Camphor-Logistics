import { Schema, model, Document, Types } from "mongoose";

/**
 * A WebAuthn (passkey) credential bound to one user's device.
 *
 * Lifecycle:
 *   pending   -> registered from a new device, waiting for an admin decision
 *   approved  -> the ONE device allowed to sign in for this user
 *   revoked   -> was approved, later replaced or revoked by an admin (kept for history)
 *   rejected  -> admin rejected the new-device request
 *   superseded-> a newer pending registration from the same user replaced this pending one
 *
 * Only the PUBLIC key is stored. The private key never leaves the user's authenticator
 * (Windows Hello / TPM, Touch ID / Secure Enclave, Android Keystore, iCloud Keychain, ...).
 */
export const DEVICE_STATUSES = ["pending", "approved", "revoked", "rejected", "superseded"] as const;
export type DeviceStatus = (typeof DEVICE_STATUSES)[number];

export interface DeviceInfo {
  deviceType: string; // "desktop" | "mobile" | "tablet" | "unknown"
  os: string;
  browser: string;
  userAgent: string;
}

export interface IDevice extends Document {
  userId: Types.ObjectId;
  credentialId: string; // base64url
  publicKey: Buffer; // COSE-encoded public key
  counter: number; // signature counter, used to detect cloned authenticators
  transports: string[];
  credentialDeviceType: "singleDevice" | "multiDevice";
  credentialBackedUp: boolean; // true = synced passkey (may exist on the owner's other devices)
  aaguid: string;
  rpId: string;
  status: DeviceStatus;
  info: DeviceInfo;
  registeredIp: string;
  lastUsedAt?: Date | null;
  lastUsedIp?: string;
  approvedAt?: Date | null;
  approvedBy?: Types.ObjectId | null;
  revokedAt?: Date | null;
  revokedBy?: Types.ObjectId | null;
  revokeReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const deviceSchema = new Schema<IDevice>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    credentialId: { type: String, required: true, unique: true }, // prevents credential duplication
    publicKey: { type: Buffer, required: true },
    counter: { type: Number, required: true, default: 0, min: 0 },
    transports: { type: [String], default: [] },
    credentialDeviceType: { type: String, enum: ["singleDevice", "multiDevice"], required: true },
    credentialBackedUp: { type: Boolean, default: false },
    aaguid: { type: String, default: "" },
    rpId: { type: String, required: true },
    status: { type: String, enum: DEVICE_STATUSES, required: true, default: "pending" },
    info: {
      deviceType: { type: String, default: "unknown" },
      os: { type: String, default: "Unknown OS" },
      browser: { type: String, default: "Unknown browser" },
      userAgent: { type: String, default: "", maxlength: 512 },
    },
    registeredIp: { type: String, default: "" },
    lastUsedAt: { type: Date, default: null },
    lastUsedIp: { type: String, default: "" },
    approvedAt: { type: Date, default: null },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    revokedAt: { type: Date, default: null },
    revokedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    revokeReason: { type: String, default: "", maxlength: 300 },
  },
  { timestamps: true }
);

// DATABASE-LEVEL GUARANTEE: at most ONE approved device per user.
// Any concurrent approval that would create a second approved device fails with E11000.
deviceSchema.index(
  { userId: 1 },
  { unique: true, partialFilterExpression: { status: "approved" }, name: "one_approved_device_per_user" }
);
// Admin dashboard listings (status tab, newest first) with cursor pagination on _id.
deviceSchema.index({ status: 1, _id: -1 });
deviceSchema.index({ userId: 1, status: 1, _id: -1 });

export const Device = model<IDevice>("Device", deviceSchema);
