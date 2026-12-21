import { Schema, model, Document } from "mongoose";

/**
 * Singleton (key = "device-policy") holding admin-configurable device authorization policy.
 */
export interface ISecuritySettings extends Document {
  key: string;
  /** true: a user's very first device is approved automatically. false: it needs admin approval. */
  autoApproveFirstDevice: boolean;
  /** Pending-request attempts after which admins get a "repeated unauthorized attempts" alert. */
  repeatedAttemptAlertThreshold: number;
  updatedBy?: Schema.Types.ObjectId | null;
}

const securitySettingsSchema = new Schema<ISecuritySettings>(
  {
    key: { type: String, required: true, unique: true, default: "device-policy" },
    autoApproveFirstDevice: { type: Boolean, default: true },
    repeatedAttemptAlertThreshold: { type: Number, default: 3, min: 2, max: 50 },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

export const SecuritySettings = model<ISecuritySettings>("SecuritySettings", securitySettingsSchema);

export async function getDevicePolicy() {
  const doc = await SecuritySettings.findOneAndUpdate(
    { key: "device-policy" },
    { $setOnInsert: { key: "device-policy" } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();
  return {
    autoApproveFirstDevice: doc?.autoApproveFirstDevice ?? true,
    repeatedAttemptAlertThreshold: doc?.repeatedAttemptAlertThreshold ?? 3,
  };
}
