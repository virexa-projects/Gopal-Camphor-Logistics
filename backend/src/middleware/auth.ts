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

/**
 * Authenticate incoming requests via HTTP-only cookie.
 * Does not read or depend on client-side localStorage (Rule 8 hardened security).
 */
export async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token =
      req.cookies?.[ENV.COOKIE_NAME] ||
      req.headers.authorization?.replace(/^Bearer\s+/i, "");

    if (!token) {
      res.status(401).json({
        success: false,
        message: "Authentication required. Please sign in to continue.",
      });
      return;
    }

    const decoded = jwt.verify(token, ENV.JWT_SECRET) as AuthUserPayload;

    // Fast check: verify user still exists in database
    const user = await User.findById(decoded.id).select("role phone").lean();
    if (!user) {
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
      res.status(401).json({
        success: false,
        message: "User account no longer exists. Please sign in again.",
      });
      return;
    }

    req.user = {
      id: decoded.id,
      phone: user.phone,
      role: user.role,
    };

    next();
  } catch (error) {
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
    res.status(401).json({
      success: false,
      message: "Session expired or invalid token. Please sign in again.",
    });
  }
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
