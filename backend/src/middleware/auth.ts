import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { User, UserRole } from "../models/user.model.js";
import { ENV } from "../config/env.js";

export interface AuthUserPayload {
  id: string;
  phone: string;
  role: UserRole;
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

/**
 * Verifies JWT signature and confirms user still exists with active status in MongoDB.
 */
export async function verifyActiveUserToken(
  token: string
): Promise<{ user?: AuthUserPayload; reason?: "inactive" | "missing" | "invalid" }> {
  try {
    const decoded = jwt.verify(token, ENV.JWT_SECRET) as AuthUserPayload;
    const user = await User.findById(decoded.id).select("role phone status").lean();
    if (!user) {
      return { reason: "missing" };
    }
    if (user.status !== "active") {
      return { reason: "inactive" };
    }
    return {
      user: {
        id: decoded.id,
        phone: user.phone,
        role: user.role,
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
        : "Session expired or invalid token. Please sign in again.";
    res.status(401).json({ success: false, message });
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
