import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { User, UserRole } from "../models/user.model.js";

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
    const token = req.cookies?.token;

    if (!token) {
      res.status(401).json({
        success: false,
        message: "Authentication required. Please sign in to continue.",
      });
      return;
    }

    const secret = process.env.JWT_SECRET || "gopal_camphor_super_secure_jwt_secret_key_2026_xyz";
    const decoded = jwt.verify(token, secret) as AuthUserPayload;

    // Fast check: verify user still exists in database
    const user = await User.findById(decoded.id).select("role phone").lean();
    if (!user) {
      res.clearCookie("token");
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
    res.clearCookie("token");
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
