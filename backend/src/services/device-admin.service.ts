import type { Request } from "express";
import { Types } from "mongoose";
import { Device } from "../models/device.model.js";
import { DeviceRequest } from "../models/device-request.model.js";
import { User } from "../models/user.model.js";
import { withOptionalTransaction } from "../utils/db-transaction.js";
import { audit, notifyAdmins } from "./device-audit.service.js";
import { afterPromotion, DeviceConflictError, promoteDevice } from "./device-auth.service.js";
import { revokeSessions } from "./session.service.js";

export class NotFoundError extends Error {
  status = 404;
  code = "NOT_FOUND";
}

const ENROLLMENT_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Admin approves a pending device request.
 *
 * Concurrency: the request is CLAIMED with a conditional update (status must still be "pending"),
 * so of two admins clicking Approve at once exactly one wins; the other gets 409.
 * With a replica set everything runs in one transaction; on a standalone server a failure after
 * the claim puts the request back to "pending" (compensation) and nothing is half-approved.
 */
export async function approveRequest(req: Request, requestId: string, adminId: string) {
  const now = new Date();
  const result = await withOptionalTransaction(async (session) => {
    const claimed = await DeviceRequest.findOneAndUpdate(
      { _id: requestId, status: "pending" },
      { $set: { status: "approved", decidedBy: adminId, decidedAt: now } },
      { new: true, session }
    );
    if (!claimed) {
      const exists = await DeviceRequest.exists({ _id: requestId }).session(session ?? null);
      if (!exists) throw new NotFoundError("Device request not found.");
      throw new DeviceConflictError("This request was already decided by another administrator.");
    }
    try {
      const promoted = await promoteDevice({
        userId: String(claimed.userId),
        deviceId: String(claimed.deviceId),
        actorId: adminId,
        reason: "replaced by admin-approved device",
        session,
      });
      return { claimed, ...promoted };
    } catch (err) {
      if (!session) {
        await DeviceRequest.updateOne(
          { _id: claimed._id, status: "approved", decidedAt: now },
          { $set: { status: "pending", decidedBy: null, decidedAt: null } }
        );
      }
      throw err;
    }
  });

  const userId = String(result.claimed.userId);
  await afterPromotion(userId, result.revokedDeviceIds, "device replaced by admin approval");
  await audit("request_approved", {
    req,
    userId,
    actorId: adminId,
    deviceId: result.device._id,
    requestId: result.claimed._id,
    details: result.revokedDeviceIds.length ? `replaced device(s) ${result.revokedDeviceIds.join(", ")}` : "first device",
  });
  notifyAdmins("DEVICE_REQUEST_DECIDED", { requestId, userId, status: "approved", decidedBy: adminId });
  return result.claimed;
}

/** Admin rejects: the new passkey is marked rejected, the existing approved device is untouched. */
export async function rejectRequest(req: Request, requestId: string, adminId: string, reason: string) {
  const claimed = await DeviceRequest.findOneAndUpdate(
    { _id: requestId, status: "pending" },
    { $set: { status: "rejected", decidedBy: adminId, decidedAt: new Date(), reason } },
    { new: true }
  );
  if (!claimed) {
    if (!(await DeviceRequest.exists({ _id: requestId }))) throw new NotFoundError("Device request not found.");
    throw new DeviceConflictError("This request was already decided by another administrator.");
  }
  await Device.updateOne(
    { _id: claimed.deviceId, status: "pending" },
    { $set: { status: "rejected", revokedAt: new Date(), revokedBy: adminId, revokeReason: reason } }
  );
  // The user is told on their next sign-in attempt from that device (login shows the reason).
  await audit("request_rejected", { req, userId: claimed.userId, actorId: adminId, deviceId: claimed.deviceId, requestId: claimed._id, details: reason });
  notifyAdmins("DEVICE_REQUEST_DECIDED", { requestId, userId: String(claimed.userId), status: "rejected", decidedBy: adminId });
  return claimed;
}

/** Revokes an approved device: its sessions end and its sockets close immediately. */
export async function revokeDevice(req: Request, deviceId: string, adminId: string, reason: string) {
  const device = await Device.findOneAndUpdate(
    { _id: deviceId, status: "approved" },
    { $set: { status: "revoked", revokedAt: new Date(), revokedBy: adminId, revokeReason: reason || "revoked by admin" } },
    { new: true }
  );
  if (!device) {
    if (!(await Device.exists({ _id: deviceId }))) throw new NotFoundError("Device not found.");
    throw new DeviceConflictError("Only an approved device can be revoked.");
  }
  const sessions = await revokeSessions({ deviceId: String(device._id) }, "device revoked by admin");
  await audit("device_revoked", { req, userId: device.userId, actorId: adminId, deviceId: device._id, details: `${reason || "revoked"}; ${sessions} session(s) ended` });
  notifyAdmins("DEVICE_REVOKED", { deviceId, userId: String(device.userId), revokedBy: adminId });
  return device;
}

/**
 * "Authorize device replacement": opens a 24h window in which the user's next passkey
 * registration is approved automatically (old device revoked at that moment). Useful when the
 * admin already knows the employee got a new phone/laptop, or for recovering from a lost device.
 */
export async function authorizeEnrollment(req: Request, userId: string, adminId: string) {
  const until = new Date(Date.now() + ENROLLMENT_WINDOW_MS);
  const user = await User.findByIdAndUpdate(userId, { $set: { deviceEnrollmentOpenUntil: until } }, { new: true })
    .select("name phone")
    .lean();
  if (!user) throw new NotFoundError("User not found.");
  // A pending request becomes moot: the user can simply register again inside the window.
  const pending = await DeviceRequest.findOneAndUpdate(
    { userId, status: "pending" },
    { $set: { status: "cancelled", decidedBy: adminId, decidedAt: new Date(), reason: "replacement authorized; re-register" } }
  );
  if (pending) await Device.updateOne({ _id: pending.deviceId, status: "pending" }, { $set: { status: "superseded" } });
  await audit("enrollment_authorized", { req, userId, actorId: adminId, details: `until ${until.toISOString()}` });
  return { until };
}

// ---------------------------------------------------------------------------
// Listings (cursor pagination on _id DESC; every filter is backed by an index)
// ---------------------------------------------------------------------------

function cursorFilter(cursor?: string) {
  return cursor && Types.ObjectId.isValid(cursor) ? { _id: { $lt: new Types.ObjectId(cursor) } } : {};
}

const USER_FIELDS = "name phone role staffId";
const ADMIN_FIELDS = "name phone";

export async function listRequests(status: string, limit: number, cursor?: string) {
  const rows = await DeviceRequest.find({ status, ...cursorFilter(cursor) })
    .sort({ _id: -1 })
    .limit(limit + 1)
    .populate("userId", USER_FIELDS)
    .populate("decidedBy", ADMIN_FIELDS)
    .populate("previousDeviceId", "info credentialBackedUp lastUsedAt createdAt")
    .lean();
  return page(rows, limit);
}

export async function listDevices(status: string, limit: number, cursor?: string, userId?: string) {
  const filter: Record<string, unknown> = { status, ...cursorFilter(cursor) };
  if (userId && Types.ObjectId.isValid(userId)) filter["userId"] = new Types.ObjectId(userId);
  const rows = await Device.find(filter)
    .sort({ _id: -1 })
    .limit(limit + 1)
    .select("-publicKey") // never ship key material to the dashboard
    .populate("userId", USER_FIELDS)
    .populate("approvedBy", ADMIN_FIELDS)
    .populate("revokedBy", ADMIN_FIELDS)
    .lean();
  return page(rows, limit);
}

function page<T extends { _id: unknown }>(rows: T[], limit: number) {
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  return { data, nextCursor: hasMore ? String(data[data.length - 1]!._id) : null };
}
