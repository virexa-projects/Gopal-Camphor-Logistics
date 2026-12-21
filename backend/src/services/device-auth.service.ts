import type { Request } from "express";
import type { ClientSession } from "mongoose";
import { Types } from "mongoose";
import { Device, type IDevice } from "../models/device.model.js";
import { DeviceRequest, type DeviceRequestType } from "../models/device-request.model.js";
import { getDevicePolicy } from "../models/security-settings.model.js";
import { User } from "../models/user.model.js";
import { withOptionalTransaction } from "../utils/db-transaction.js";
import { approximateLocation, clientIp, parseUserAgent } from "../utils/request-meta.js";
import { audit, notifyAdmins } from "./device-audit.service.js";
import { revokeSessions } from "./session.service.js";

/** Message required by the product spec when a second device is blocked. */
export const NEW_DEVICE_BLOCKED_MESSAGE =
  "This account is already registered on another device. Your new device login request has been sent to the administrator for approval.";
export const FIRST_DEVICE_PENDING_MESSAGE =
  "Your device has been registered and is waiting for administrator approval. You can sign in once it is approved.";

export class DeviceConflictError extends Error {
  status = 409;
  code = "DEVICE_CONFLICT";
}

/** Statuses whose credentials we let the browser try, so we can tell the user their precise state. */
export const KNOWN_DEVICE_STATUSES = ["approved", "pending", "rejected", "revoked"] as const;

export async function findKnownDevices(userId: string) {
  return Device.find({ userId, status: { $in: KNOWN_DEVICE_STATUSES } })
    .sort({ _id: -1 })
    .limit(10)
    .select("credentialId transports status")
    .lean();
}

/**
 * Makes `deviceId` the user's ONLY approved device.
 *
 * Order of operations is chosen so that, even WITHOUT a transaction, the system never has two
 * approved devices (also guaranteed by the partial unique index): first revoke the old device,
 * then approve the new one. If approving fails, the old device is restored (compensation).
 * Afterwards every session of the old device is revoked and its sockets disconnected.
 */
export async function promoteDevice(params: {
  userId: string;
  deviceId: string;
  actorId?: string | null;
  reason: string;
  session?: ClientSession;
}): Promise<{ device: IDevice; revokedDeviceIds: string[] }> {
  const { userId, deviceId, actorId = null, session } = params;
  const now = new Date();

  const oldDevices = await Device.find({ userId, status: "approved", _id: { $ne: deviceId } })
    .select("_id")
    .session(session ?? null)
    .lean();
  const oldIds = oldDevices.map((d) => d._id);

  if (oldIds.length > 0) {
    await Device.updateMany(
      { _id: { $in: oldIds }, status: "approved" },
      { $set: { status: "revoked", revokedAt: now, revokedBy: actorId, revokeReason: params.reason } },
      { session }
    );
  }

  let device: IDevice | null = null;
  try {
    device = await Device.findOneAndUpdate(
      { _id: deviceId, userId, status: "pending" },
      { $set: { status: "approved", approvedAt: now, approvedBy: actorId } },
      { new: true, session }
    );
  } catch (err: any) {
    if (err?.code !== 11000) throw err; // E11000 = another approval won the race
  }

  if (!device) {
    if (!session && oldIds.length > 0) {
      // No transaction available: put the previous device back exactly as it was.
      await Device.updateMany(
        { _id: { $in: oldIds }, status: "revoked", revokedAt: now },
        { $set: { status: "approved", revokedAt: null, revokedBy: null, revokeReason: "" } }
      ).catch(() => undefined);
    }
    throw new DeviceConflictError("This device is no longer waiting for approval (it may have been decided already).");
  }

  return { device, revokedDeviceIds: oldIds.map(String) };
}

/** Called after a promotion commits: kill old sessions/sockets and close any enrollment window. */
export async function afterPromotion(userId: string, revokedDeviceIds: string[], reason: string) {
  if (revokedDeviceIds.length > 0) {
    await revokeSessions({ deviceId: revokedDeviceIds }, reason);
  }
  await User.updateOne({ _id: userId }, { $set: { deviceEnrollmentOpenUntil: null } });
}

/**
 * Decides whether a freshly registered passkey may be approved automatically.
 *  - admin opened an enrollment window for this user ("authorize device replacement"), or
 *  - policy auto-approves first devices AND this user has never had an approved device, or
 *  - bootstrap: the user is an admin and NO admin has an approved device (prevents total lockout).
 * Everything else (a second device, a device after revocation) needs an admin decision.
 */
async function canAutoApprove(user: { _id: unknown; role: string; deviceEnrollmentOpenUntil?: Date | null }) {
  if (user.deviceEnrollmentOpenUntil && user.deviceEnrollmentOpenUntil.getTime() > Date.now()) {
    return { ok: true, why: "enrollment window authorized by admin" };
  }
  const everApproved = await Device.exists({ userId: user._id, status: { $in: ["approved", "revoked"] } });
  if (!everApproved) {
    const policy = await getDevicePolicy();
    if (policy.autoApproveFirstDevice) return { ok: true, why: "first device (auto-approve policy)" };
    if (user.role === "admin") {
      const adminIds = await User.find({ role: "admin" }).select("_id").lean();
      const adminHasDevice = await Device.exists({ userId: { $in: adminIds.map((a) => a._id) }, status: "approved" });
      if (!adminHasDevice) return { ok: true, why: "bootstrap: first admin device" };
    }
  }
  return { ok: false, why: "" };
}

export type RegistrationOutcome =
  | { status: "approved"; device: IDevice }
  | { status: "pending"; message: string; requestId: string };

/**
 * Stores a verified passkey and either approves it or opens/updates a pending access request.
 * The caller only issues a session when the outcome is "approved".
 */
export async function handleVerifiedRegistration(params: {
  req: Request;
  user: { _id: unknown; name?: string; phone: string; role: string; deviceEnrollmentOpenUntil?: Date | null };
  credential: { id: string; publicKey: Uint8Array; counter: number; transports?: string[] };
  credentialDeviceType: "singleDevice" | "multiDevice";
  credentialBackedUp: boolean;
  aaguid: string;
  rpId: string;
}): Promise<RegistrationOutcome> {
  const { req, user } = params;
  const userId = String(user._id);
  const info = parseUserAgent(req.headers["user-agent"]);
  const ip = clientIp(req);

  let device: IDevice;
  try {
    device = await Device.create({
      userId,
      credentialId: params.credential.id,
      publicKey: Buffer.from(params.credential.publicKey),
      counter: params.credential.counter,
      transports: params.credential.transports || [],
      credentialDeviceType: params.credentialDeviceType,
      credentialBackedUp: params.credentialBackedUp,
      aaguid: params.aaguid,
      rpId: params.rpId,
      status: "pending",
      info,
      registeredIp: ip,
    });
  } catch (err: any) {
    if (err?.code === 11000) {
      throw new DeviceConflictError("This passkey is already registered. Please sign in with it instead.");
    }
    throw err;
  }

  const auto = await canAutoApprove(user);
  if (auto.ok) {
    const { device: approved, revokedDeviceIds } = await withOptionalTransaction((session) =>
      promoteDevice({ userId, deviceId: String(device._id), reason: "replaced by new device", session })
    );
    await afterPromotion(userId, revokedDeviceIds, "device replaced");
    await audit("device_registered", { req, userId, deviceId: device._id, details: auto.why });
    return { status: "approved", device: approved };
  }

  const current = await Device.findOne({ userId, status: "approved" }).select("_id info").lean();
  const type: DeviceRequestType = current ? "replacement" : "first_device";
  const request = await upsertPendingRequest({ userId, deviceId: device._id as Types.ObjectId, previousDeviceId: current?._id ?? null, type, info, ip, location: approximateLocation(req) });
  const policy = await getDevicePolicy();

  const alert = {
    requestId: String(request._id),
    userId,
    userName: user.name || "",
    phone: user.phone,
    type,
    existingDevice: current ? `${current.info?.os} · ${current.info?.browser}` : null,
    newDevice: `${info.deviceType} · ${info.os} · ${info.browser}`,
    ip,
    location: request.location || null,
    attemptedAt: new Date().toISOString(),
    attemptCount: request.attemptCount,
    status: "pending",
  };

  if (request.attemptCount === 1) {
    await audit("request_created", { req, userId, deviceId: device._id, requestId: request._id, details: `${type}: ${alert.newDevice}` });
    notifyAdmins("DEVICE_REQUEST_CREATED", alert);
  } else {
    await audit("request_repeated", { req, userId, deviceId: device._id, requestId: request._id, details: `attempt #${request.attemptCount}` });
    notifyAdmins("DEVICE_REQUEST_REPEATED", alert);
    if (request.attemptCount % policy.repeatedAttemptAlertThreshold === 0) {
      notifyAdmins("DEVICE_UNAUTHORIZED_ATTEMPTS", alert);
    }
  }

  return {
    status: "pending",
    requestId: String(request._id),
    message: type === "replacement" ? NEW_DEVICE_BLOCKED_MESSAGE : FIRST_DEVICE_PENDING_MESSAGE,
  };
}

/**
 * One pending request per user (unique partial index). A repeat attempt points the existing
 * request at the newest pending passkey, marks the older pending passkey "superseded" and
 * bumps attemptCount, instead of creating duplicate records.
 */
async function upsertPendingRequest(p: {
  userId: string;
  deviceId: Types.ObjectId;
  previousDeviceId: unknown;
  type: DeviceRequestType;
  info: ReturnType<typeof parseUserAgent>;
  ip: string;
  location: string;
}) {
  for (let attempt = 0; attempt < 3; attempt++) {
    // Atomic swap: returns the request as it was BEFORE our update, so under concurrency each
    // caller supersedes exactly the passkey it replaced (no orphaned pending devices).
    const before = await DeviceRequest.findOneAndUpdate(
      { userId: p.userId, status: "pending" },
      {
        $set: { deviceId: p.deviceId, previousDeviceId: p.previousDeviceId, type: p.type, info: p.info, ip: p.ip, location: p.location, lastAttemptAt: new Date() },
        $inc: { attemptCount: 1 },
      },
      { new: false }
    );
    if (before) {
      if (String(before.deviceId) !== String(p.deviceId)) {
        await Device.updateOne({ _id: before.deviceId, status: "pending" }, { $set: { status: "superseded" } });
      }
      const current = await DeviceRequest.findById(before._id);
      if (current) return current;
      continue;
    }
    try {
      return await DeviceRequest.create({
        userId: p.userId,
        deviceId: p.deviceId,
        previousDeviceId: p.previousDeviceId,
        type: p.type,
        info: p.info,
        ip: p.ip,
        location: p.location,
      });
    } catch (err: any) {
      if (err?.code !== 11000) throw err; // a concurrent attempt created it first: loop and update it
    }
  }
  throw new DeviceConflictError("Too many simultaneous sign-in attempts. Please try again.");
}
