import { Request, Response, NextFunction } from "express";
import { Types } from "mongoose";
import { User, UserRole } from "../models/user.model.js";
import { ENV } from "../config/env.js";
import { Device } from "../models/device.model.js";
import { DeviceSession } from "../models/device-session.model.js";
import { decodeSessionToken } from "../utils/session-token.js";
import { getCachedAuthRecord, setCachedAuthRecord } from "../utils/read-cache.js";

export interface AuthUserPayload {
  id: string;
  phone: string;
  role: UserRole;
  /** Server-side session id (DeviceSession.jti) - used for logout & targeted revocation. */
  sessionId?: string;
  /** Approved device this session is bound to. */
  deviceId?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUserPayload;
    }
  }
}

export function clearAuthCookieHeader(res: Response): void {
  const clearOptions: Record<string, unknown> = {
    httpOnly: true,
    secure: ENV.COOKIE_SECURE,
    sameSite: ENV.COOKIE_SAME_SITE,
    path: "/",
  };
  if (ENV.COOKIE_DOMAIN) {
    clearOptions["domain"] = ENV.COOKIE_DOMAIN;
  }
  res.clearCookie(ENV.COOKIE_NAME, clearOptions);
}

/**
 * Extracts raw JWT from request cookies or Authorization Bearer header.
 */
export function extractTokenFromRequest(req: Request): string | undefined {
  return (
    req.cookies?.[ENV.COOKIE_NAME] ||
    req.headers.authorization?.replace(/^Bearer\s+/i, "")
  );
}

export type TokenRejectReason = "inactive" | "missing" | "invalid" | "revoked" | "device";

/**
 * Validates a session token at EVERY authentication boundary (REST + WebSocket).
 *
 * A valid signature is not enough. All of these must hold, checked against MongoDB:
 *   1. JWT signature / expiry / audience valid and it carries a session id + device id
 *   2. the DeviceSession row exists, belongs to the same user + device and is not revoked
 *   3. the device is still the user's APPROVED device (revoked/replaced devices fail here)
 *   4. the user still exists and is active
 * So a revoked device can never regain access with an old JWT, even before it expires.
 */
export async function verifyActiveUserToken(
  token: string
): Promise<{ user?: AuthUserPayload; reason?: TokenRejectReason }> {
  const decoded = decodeSessionToken(token);
  if (!decoded) return { reason: "invalid" };
  if (!Types.ObjectId.isValid(decoded.id) || !Types.ObjectId.isValid(decoded.did)) {
    return { reason: "invalid" };
  }

  try {
    const cached = getCachedAuthRecord(decoded.jti);
    if (cached && cached.id === decoded.id && cached.deviceId === decoded.did) {
      return {
        user: {
          id: cached.id,
          phone: cached.phone,
          role: cached.role,
          sessionId: cached.sessionId,
          deviceId: cached.deviceId,
        },
      };
    }

    const [session, device, user] = await Promise.all([
      DeviceSession.findOne({ jti: decoded.jti }).select("userId deviceId revokedAt expiresAt").lean(),
      Device.findById(decoded.did).select("userId status").lean(),
      User.findById(decoded.id).select("role phone status").lean(),
    ]);

    if (!user) return { reason: "missing" };
    if (
      !session ||
      session.revokedAt ||
      session.expiresAt.getTime() <= Date.now() ||
      String(session.userId) !== decoded.id ||
      String(session.deviceId) !== decoded.did
    ) {
      return { reason: "revoked" };
    }
    if (!device || device.status !== "approved" || String(device.userId) !== decoded.id) {
      return { reason: "device" };
    }
    if (user.status !== "active") return { reason: "inactive" };

    setCachedAuthRecord(decoded.jti, {
      id: decoded.id,
      phone: user.phone,
      role: user.role,
      sessionId: decoded.jti,
      deviceId: decoded.did,
      sessionExpiresAtMs: session.expiresAt.getTime(),
    });

    return {
      user: {
        id: decoded.id,
        phone: user.phone,
        role: user.role,
        sessionId: decoded.jti,
        deviceId: decoded.did,
      },
    };
  } catch {
    return { reason: "invalid" };
  }
}

/**
 * Authenticate incoming requests via HTTP-only cookie or Bearer header (Rule 8).
 */
export async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = extractTokenFromRequest(req);
  if (!token) {
    res.status(401).json({
      success: false,
      message: "Authentication required. Please sign in to continue.",
    });
    return;
  }

  const verified = await verifyActiveUserToken(token);
  if (!verified.user) {
    clearAuthCookieHeader(res);
    if (verified.reason === "inactive") {
      res.status(403).json({
        success: false,
        message: "Your account is inactive. Please contact your administrator.",
      });
      return;
    }
    const message =
      verified.reason === "missing"
        ? "User account no longer exists. Please sign in again."
        : verified.reason === "device"
        ? "This device is no longer authorized for your account. Please contact your administrator."
        : verified.reason === "revoked"
        ? "Your session was ended. Please sign in again."
        : "Session expired or invalid token. Please sign in again.";
    // `code` lets the frontend show the right screen without parsing messages
    res.status(401).json({ success: false, code: `SESSION_${(verified.reason || "invalid").toUpperCase()}`, message });
    return;
  }

  req.user = verified.user;
  next();
}

/**
 * Populates `req.user` when a valid active session exists, without failing anonymous callers.
 */
export async function optionalAuthenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const token = extractTokenFromRequest(req);
  if (token) {
    const verified = await verifyActiveUserToken(token);
    if (verified.user) {
      req.user = verified.user;
    }
  }
  next();
}

/**
 * Role-based authorization guard.
 * Restricts access to specified roles (e.g., admin only).
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: `Forbidden: Access requires one of [${allowedRoles.join(", ")}] roles. Your role is '${req.user.role}'.`,
      });
      return;
    }

    next();
  };
}
