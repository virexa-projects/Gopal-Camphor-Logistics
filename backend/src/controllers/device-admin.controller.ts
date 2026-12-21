import type { Request, Response } from "express";
import { Types } from "mongoose";
import { DeviceAudit } from "../models/device-audit.model.js";
import { DeviceRequest } from "../models/device-request.model.js";
import { getDevicePolicy, SecuritySettings } from "../models/security-settings.model.js";
import type { DevicePolicyInput } from "../schemas/device.schema.js";
import { audit } from "../services/device-audit.service.js";
import {
  approveRequest,
  authorizeEnrollment,
  listDevices,
  listRequests,
  NotFoundError,
  rejectRequest,
  revokeDevice,
} from "../services/device-admin.service.js";
import { DeviceConflictError } from "../services/device-auth.service.js";

/**
 * Admin device-authorization dashboard API. Mounted at /api/devices behind
 * authenticate + requireRole("admin") (see routes/device.routes.ts).
 */

function parseLimit(raw: unknown): number {
  const n = Number(raw);
  return Number.isFinite(n) ? Math.min(Math.max(Math.trunc(n), 1), 100) : 25;
}

function validId(id: string | undefined, res: Response): id is string {
  if (!id || !Types.ObjectId.isValid(id)) {
    res.status(400).json({ success: false, message: "Invalid id." });
    return false;
  }
  return true;
}

function sendError(res: Response, err: any, fallback: string) {
  if (err instanceof NotFoundError || err instanceof DeviceConflictError) {
    res.status(err.status).json({ success: false, code: err.code, message: err.message });
    return;
  }
  console.error(`[DeviceAdmin] ${fallback}:`, err);
  res.status(500).json({ success: false, message: fallback });
}

const REQUEST_STATUSES = new Set(["pending", "approved", "rejected", "cancelled"]);
const DEVICE_STATUSES = new Set(["approved", "pending", "revoked", "rejected", "superseded"]);

/** GET /api/devices/requests?status=pending&limit=25&cursor=<id> */
export async function getRequests(req: Request, res: Response) {
  try {
    const status = String(req.query.status || "pending");
    if (!REQUEST_STATUSES.has(status)) return void res.status(400).json({ success: false, message: "Invalid status." });
    const result = await listRequests(status, parseLimit(req.query.limit), req.query.cursor as string | undefined);
    res.json({ success: true, ...result });
  } catch (err) {
    sendError(res, err, "Failed to load device requests");
  }
}

/** GET /api/devices/pending-count  (sidebar badge) */
export async function getPendingCount(_req: Request, res: Response) {
  try {
    const count = await DeviceRequest.countDocuments({ status: "pending" });
    res.json({ success: true, count });
  } catch (err) {
    sendError(res, err, "Failed to count device requests");
  }
}

/** GET /api/devices?status=approved&userId=&limit=&cursor= */
export async function getDevices(req: Request, res: Response) {
  try {
    const status = String(req.query.status || "approved");
    if (!DEVICE_STATUSES.has(status)) return void res.status(400).json({ success: false, message: "Invalid status." });
    const result = await listDevices(status, parseLimit(req.query.limit), req.query.cursor as string | undefined, req.query.userId as string | undefined);
    res.json({ success: true, ...result });
  } catch (err) {
    sendError(res, err, "Failed to load devices");
  }
}

/** GET /api/devices/audit?userId=&limit=&cursor=   (login history + admin actions) */
export async function getAudit(req: Request, res: Response) {
  try {
    const limit = parseLimit(req.query.limit);
    const filter: Record<string, unknown> = {};
    const cursor = req.query.cursor as string | undefined;
    if (cursor && Types.ObjectId.isValid(cursor)) filter["_id"] = { $lt: new Types.ObjectId(cursor) };
    const userId = req.query.userId as string | undefined;
    if (userId && Types.ObjectId.isValid(userId)) filter["userId"] = new Types.ObjectId(userId);
    const rows = await DeviceAudit.find(filter)
      .sort({ _id: -1 })
      .limit(limit + 1)
      .populate("userId", "name phone role")
      .populate("actorId", "name phone")
      .lean();
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    res.json({ success: true, data, nextCursor: hasMore ? String(data[data.length - 1]!._id) : null });
  } catch (err) {
    sendError(res, err, "Failed to load device history");
  }
}

/** POST /api/devices/requests/:id/approve */
export async function postApprove(req: Request<{ id: string }>, res: Response) {
  if (!validId(req.params.id, res)) return;
  try {
    const request = await approveRequest(req, req.params.id, req.user!.id);
    res.json({ success: true, message: "Device approved. The previous device was signed out.", request });
  } catch (err) {
    sendError(res, err, "Failed to approve device");
  }
}

/** POST /api/devices/requests/:id/reject  { reason? } */
export async function postReject(req: Request<{ id: string }>, res: Response) {
  if (!validId(req.params.id, res)) return;
  try {
    const request = await rejectRequest(req, req.params.id, req.user!.id, String(req.body?.reason || ""));
    res.json({ success: true, message: "Device request rejected.", request });
  } catch (err) {
    sendError(res, err, "Failed to reject device");
  }
}

/** POST /api/devices/:id/revoke  { reason? } */
export async function postRevoke(req: Request<{ id: string }>, res: Response) {
  if (!validId(req.params.id, res)) return;
  try {
    const device = await revokeDevice(req, req.params.id, req.user!.id, String(req.body?.reason || ""));
    res.json({ success: true, message: "Device revoked and signed out.", deviceId: String(device._id) });
  } catch (err) {
    sendError(res, err, "Failed to revoke device");
  }
}

/** POST /api/devices/users/:userId/authorize-replacement */
export async function postAuthorizeReplacement(req: Request<{ userId: string }>, res: Response) {
  if (!validId(req.params.userId, res)) return;
  try {
    const { until } = await authorizeEnrollment(req, req.params.userId, req.user!.id);
    res.json({
      success: true,
      message: "The user's next device registration (within 24 hours) will be approved automatically and replace the current device.",
      until,
    });
  } catch (err) {
    sendError(res, err, "Failed to authorize device replacement");
  }
}

/** GET /api/devices/policy */
export async function getPolicy(_req: Request, res: Response) {
  try {
    res.json({ success: true, policy: await getDevicePolicy() });
  } catch (err) {
    sendError(res, err, "Failed to load device policy");
  }
}

/** PUT /api/devices/policy  { autoApproveFirstDevice?, repeatedAttemptAlertThreshold? } */
export async function putPolicy(req: Request<{}, {}, DevicePolicyInput>, res: Response) {
  try {
    const update: Record<string, unknown> = { updatedBy: req.user!.id };
    if (req.body.autoApproveFirstDevice !== undefined) update["autoApproveFirstDevice"] = req.body.autoApproveFirstDevice;
    if (req.body.repeatedAttemptAlertThreshold !== undefined) update["repeatedAttemptAlertThreshold"] = req.body.repeatedAttemptAlertThreshold;
    await SecuritySettings.updateOne({ key: "device-policy" }, { $set: update }, { upsert: true });
    const policy = await getDevicePolicy();
    await audit("policy_updated", { req, actorId: req.user!.id, details: JSON.stringify(policy) });
    res.json({ success: true, message: "Device policy updated.", policy });
  } catch (err) {
    sendError(res, err, "Failed to update device policy");
  }
}
