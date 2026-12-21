import type { Request, Response } from "express";
import { Device } from "../models/device.model.js";
import { DeviceRequest } from "../models/device-request.model.js";
import { User } from "../models/user.model.js";
import { serializeAuthUser } from "./auth.controller.js";
import type { DeviceOptionsInput, DeviceVerifyInput } from "../schemas/device.schema.js";
import { audit } from "../services/device-audit.service.js";
import { DeviceConflictError, findKnownDevices, handleVerifiedRegistration, NEW_DEVICE_BLOCKED_MESSAGE } from "../services/device-auth.service.js";
import { issueSession, readPreauth } from "../services/session.service.js";
import {
  buildAuthenticationOptions,
  buildRegistrationOptions,
  resolveRelyingParty,
  verifyAuthentication,
  verifyRegistration,
  WebAuthnError,
} from "../services/webauthn.service.js";
import { ensureUserStaffId } from "../utils/staff-id.js";
import { clientIp } from "../utils/request-meta.js";

/**
 * Step 2 of sign-in (step 1 = password, see auth.controller `login`).
 *
 *   POST /api/auth/device/options  { mode: "authenticate" | "register" }
 *   POST /api/auth/device/verify   { mode, response }
 *
 * Both require the short-lived pre-auth cookie set by a correct password. A normal session
 * cookie is only issued when an APPROVED device signs a fresh one-time challenge.
 */

const PREAUTH_USER_SELECT =
  "phone name companyName email gstin tagline role address city state stateCode pan photo staffId district status deviceEnrollmentOpenUntil createdAt";

function requirePreauth(req: Request) {
  const preauth = readPreauth(req);
  if (!preauth) {
    throw new WebAuthnError("Your sign-in session expired. Please enter your phone number and password again.", 401, "PREAUTH_REQUIRED");
  }
  return preauth;
}

async function loadPreauthUserById(userId: string) {
  const user = await User.findById(userId).select(PREAUTH_USER_SELECT).lean();
  if (!user || user.status !== "active") {
    throw new WebAuthnError("Your account is inactive. Please contact your administrator.", 403, "ACCOUNT_INACTIVE");
  }
  return user;
}

function sendError(res: Response, err: any, fallback: string) {
  if (err instanceof WebAuthnError || err instanceof DeviceConflictError) {
    res.status(err.status).json({ success: false, code: err.code, message: err.message });
    return;
  }
  console.error(`[DeviceAuth] ${fallback}:`, err);
  res.status(500).json({ success: false, message: fallback });
}

export async function deviceOptions(req: Request<{}, {}, DeviceOptionsInput>, res: Response): Promise<void> {
  try {
    const preauth = requirePreauth(req);
    const rp = resolveRelyingParty(req);
    const [user, known] = await Promise.all([
      loadPreauthUserById(preauth.sub),
      findKnownDevices(preauth.sub),
    ]);

    if (req.body.mode === "authenticate") {
      if (known.length === 0) {
        res.status(409).json({ success: false, code: "NO_DEVICE", message: "No device is registered for this account yet." });
        return;
      }
      const options = await buildAuthenticationOptions({
        rp,
        userId: preauth.sub,
        preauthId: preauth.pid,
        allowCredentials: known.map((d) => ({ id: d.credentialId, transports: d.transports })),
      });
      res.json({ success: true, mode: "authenticate", options });
      return;
    }

    // Registration: exclude every passkey we already know, so a device that already has one gets
    // a clear "already registered" error instead of silently creating a duplicate request.
    const options = await buildRegistrationOptions({
      rp,
      userId: preauth.sub,
      userName: user.phone,
      displayName: user.name || user.phone,
      preauthId: preauth.pid,
      excludeCredentialIds: known.map((d) => ({ id: d.credentialId, transports: d.transports })),
    });
    res.json({ success: true, mode: "register", options });
  } catch (err) {
    sendError(res, err, "Could not start device verification");
  }
}

async function completeLogin(req: Request, res: Response, user: any, deviceId: string, staffIdOverride?: string) {
  const userId = String(user._id);
  const [, staffId] = await Promise.all([
    issueSession(req, res, { id: userId, phone: user.phone, role: user.role, did: deviceId }),
    staffIdOverride !== undefined ? Promise.resolve(staffIdOverride) : ensureUserStaffId(userId, user.staffId),
  ]);
  res.json({
    success: true,
    status: "approved",
    message: `Welcome back, ${user.name || user.phone}!`,
    user: serializeAuthUser(user, staffId),
  });
}

export async function deviceVerify(req: Request<{}, {}, DeviceVerifyInput>, res: Response): Promise<void> {
  try {
    const preauth = requirePreauth(req);

    if (req.body.mode === "register") {
      const user = await loadPreauthUserById(preauth.sub);
      const { info, rpId } = await verifyRegistration({ preauthId: preauth.pid, userId: preauth.sub, response: req.body.response as any });
      const outcome = await handleVerifiedRegistration({
        req,
        user,
        credential: info.credential,
        credentialDeviceType: info.credentialDeviceType,
        credentialBackedUp: info.credentialBackedUp,
        aaguid: info.aaguid,
        rpId,
      });
      if (outcome.status === "approved") {
        await completeLogin(req, res, user, String(outcome.device._id));
        return;
      }
      // Blocked: no session cookie. 202 = accepted for admin review.
      res.status(202).json({ success: false, status: "pending", code: "DEVICE_PENDING", message: outcome.message, requestId: outcome.requestId });
      return;
    }

    // --- authenticate ---
    const credentialId = String((req.body.response as any)?.id || "");
    const [user, device] = await Promise.all([
      loadPreauthUserById(preauth.sub),
      Device.findOne({ credentialId, userId: preauth.sub }),
    ]);

    if (!device) {
      await audit("login_failed", { req, userId: user._id, details: "unknown credential" });
      res.status(401).json({ success: false, code: "UNKNOWN_DEVICE", message: "This passkey is not registered for your account. Request access for this device instead." });
      return;
    }

    let authInfo;
    try {
      authInfo = await verifyAuthentication({
        preauthId: preauth.pid,
        userId: preauth.sub,
        response: req.body.response as any,
        credential: { id: device.credentialId, publicKey: device.publicKey, counter: device.counter, transports: device.transports },
      });
    } catch (err) {
      await audit("login_failed", { req, userId: user._id, deviceId: device._id, details: (err as Error).message });
      throw err;
    }

    if (device.status === "approved") {
      // Signature verified and device approved: persist usage update, audit, session, and staffId in parallel.
      const [, , , staffId] = await Promise.all([
        Device.updateOne(
          { _id: device._id },
          { $set: { counter: authInfo.newCounter, lastUsedAt: new Date(), lastUsedIp: clientIp(req), credentialBackedUp: authInfo.credentialBackedUp } }
        ),
        audit("login_success", { req, userId: user._id, deviceId: device._id }),
        issueSession(req, res, { id: preauth.sub, phone: user.phone, role: user.role, did: String(device._id) }),
        ensureUserStaffId(preauth.sub, user.staffId),
      ]);
      res.json({
        success: true,
        status: "approved",
        message: `Welcome back, ${user.name || user.phone}!`,
        user: serializeAuthUser(user, staffId),
      });
      return;
    }

    // Record usage for audit trail even when blocked
    await Promise.all([
      Device.updateOne(
        { _id: device._id },
        { $set: { counter: authInfo.newCounter, lastUsedAt: new Date(), lastUsedIp: clientIp(req), credentialBackedUp: authInfo.credentialBackedUp } }
      ),
      audit("login_blocked", { req, userId: user._id, deviceId: device._id, details: `device status ${device.status}` }),
    ]);

    if (device.status === "pending") {
      res.status(403).json({ success: false, status: "pending", code: "DEVICE_PENDING", message: NEW_DEVICE_BLOCKED_MESSAGE });
    } else if (device.status === "rejected") {
      const request = await DeviceRequest.findOne({ deviceId: device._id }).sort({ _id: -1 }).select("reason").lean();
      const reason = request?.reason || device.revokeReason;
      res.status(403).json({
        success: false,
        status: "rejected",
        code: "DEVICE_REJECTED",
        message: `Your administrator rejected access from this device.${reason ? ` Reason: ${reason}` : ""}`,
      });
    } else {
      res.status(403).json({
        success: false,
        status: "revoked",
        code: "DEVICE_REVOKED",
        message: "This device is no longer authorized for your account. You can request access again.",
      });
    }
  } catch (err) {
    sendError(res, err, "Device verification failed");
  }
}
