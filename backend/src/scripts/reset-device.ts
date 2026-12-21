/**
 * Emergency device recovery (e.g. the only admin lost their laptop/phone).
 *
 *   npm run device:reset -- <phone>
 *
 * Revokes the user's approved device(s), ends all their sessions, cancels any pending request and
 * opens a 1-hour enrollment window: their next sign-in registers the new device automatically.
 * Requires shell access to the server (same trust level as the database itself).
 */
import mongoose from "mongoose";
import { ENV } from "../config/env.js";
import { User } from "../models/user.model.js";
import { Device } from "../models/device.model.js";
import { DeviceRequest } from "../models/device-request.model.js";
import { DeviceSession } from "../models/device-session.model.js";
import { DeviceAudit } from "../models/device-audit.model.js";

async function main() {
  const phone = (process.argv[2] || "").replace(/\D/g, "");
  if (phone.length < 10) {
    console.error("Usage: npm run device:reset -- <phone number>");
    process.exit(1);
  }
  await mongoose.connect(ENV.MONGO_URI);
  const user = await User.findOne({ phone: { $in: [phone, phone.slice(-10)] } });
  if (!user) {
    console.error(`No user with phone ${phone}`);
    process.exit(1);
  }
  const now = new Date();
  const devices = await Device.updateMany(
    { userId: user._id, status: "approved" },
    { $set: { status: "revoked", revokedAt: now, revokeReason: "reset via server recovery script" } }
  );
  await DeviceRequest.updateMany({ userId: user._id, status: "pending" }, { $set: { status: "cancelled", decidedAt: now, reason: "recovery script" } });
  const sessions = await DeviceSession.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: now, revokeReason: "recovery script" } });
  user.deviceEnrollmentOpenUntil = new Date(Date.now() + 60 * 60 * 1000);
  await user.save();
  await DeviceAudit.create({ event: "enrollment_authorized", userId: user._id, details: "server recovery script (1h window)" });
  console.log(`Reset ${user.name || user.phone}: ${devices.modifiedCount} device(s) revoked, ${sessions.modifiedCount} session(s) ended.`);
  console.log("They can now sign in within 1 hour to register their new device.");
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
