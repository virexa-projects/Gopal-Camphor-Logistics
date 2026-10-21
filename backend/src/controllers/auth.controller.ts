import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User, UserRole } from "../models/user.model.js";
import { RegisterInput, LoginInput } from "../schemas/auth.schema.js";
import { ENV } from "../config/env.js";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Helper to generate JWT token
 */
function createToken(payload: { id: string; phone: string; role: UserRole }): string {
  return jwt.sign(payload, ENV.JWT_SECRET, { expiresIn: "7d" });
}

/**
 * Helper to set secure HTTP-only cookie
 */
function setAuthCookie(res: Response, token: string): void {
  const cookieOptions: Record<string, unknown> = {
    httpOnly: true,
    secure: ENV.COOKIE_SECURE,
    sameSite: ENV.COOKIE_SAME_SITE,
    maxAge: SEVEN_DAYS_MS,
    path: "/",
  };
  if (ENV.COOKIE_DOMAIN) {
    cookieOptions["domain"] = ENV.COOKIE_DOMAIN;
  }
  res.cookie(ENV.COOKIE_NAME, token, cookieOptions);
}

/**
 * GET /api/auth/status
 * High-performance count query to determine if any users exist in the system.
 * If 0 users exist, frontend forces the Register tab and assigns the first user as Admin.
 */
export async function getAuthStatus(_req: Request, res: Response): Promise<void> {
  try {
    const adminCount = await User.countDocuments({ role: "admin" });
    const userCount = await User.estimatedDocumentCount();
    res.json({
      success: true,
      hasAdmin: adminCount > 0,
      hasUsers: userCount > 0,
      userCount,
      adminCount,
    });
  } catch (error) {
    console.error("[Auth] Error checking auth status:", error);
    res.status(500).json({
      success: false,
      message: "Unable to verify user registration status",
    });
  }
}

/**
 * POST /api/auth/register
 * Handles user registration.
 * First user registered in the system is ALWAYS assigned the 'admin' role.
 * Subsequent registrations default to 'marketing'.
 */
export async function register(req: Request<{}, {}, RegisterInput>, res: Response): Promise<void> {
  try {
    const { phone, password, name } = req.body;

    // Check if phone already registered
    const existingUser = await User.findOne({ phone }).lean();
    if (existingUser) {
      res.status(409).json({
        success: false,
        message: "This phone number is already registered. Please sign in instead.",
      });
      return;
    }

    // Check if an admin already exists in the database
    const adminCount = await User.countDocuments({ role: "admin" });
    if (adminCount > 0) {
      res.status(403).json({
        success: false,
        message: "Registration is closed. Please contact your administrator for staff access.",
      });
      return;
    }

    // Since no admin exists yet, the first user is guaranteed the admin role
    const assignedRole: UserRole = "admin";

    // Hash password with salt rounds = 10
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create user record
    const newUser = await User.create({
      phone,
      password: hashedPassword,
      name: name || (assignedRole === "admin" ? "System Admin" : "Field Executive"),
      role: assignedRole,
    });

    // Generate JWT and set HTTP-only cookie
    const token = createToken({
      id: newUser.id,
      phone: newUser.phone,
      role: newUser.role,
    });

    setAuthCookie(res, token);

    res.status(201).json({
      success: true,
      message:
        assignedRole === "admin"
          ? "Welcome! You are the primary Admin of Gopal Camphor Logistics."
          : "Registration successful. Welcome to Gopal Camphor field sales.",
      user: {
        id: newUser.id,
        phone: newUser.phone,
        name: newUser.name,
        role: newUser.role,
      },
    });
  } catch (error) {
    console.error("[Auth] Registration error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to register user. Please try again later.",
    });
  }
}

/**
 * POST /api/auth/login
 * Validates credentials, sets HTTP-only cookie on success.
 */
export async function login(req: Request<{}, {}, LoginInput>, res: Response): Promise<void> {
  try {
    const { phone, password } = req.body;

    // Fetch user and explicitly select password field
    const user = await User.findOne({ phone }).select("+password");
    if (!user) {
      res.status(401).json({
        success: false,
        message: "No account found with this phone number. Please register first.",
      });
      return;
    }

    let isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch && typeof password === "string" && password.trim() !== password) {
      isMatch = await bcrypt.compare(password.trim(), user.password);
    }

    if (!isMatch) {
      res.status(401).json({
        success: false,
        message: "Incorrect password. Please verify and try again.",
      });
      return;
    }

    const token = createToken({
      id: user.id,
      phone: user.phone,
      role: user.role,
    });

    setAuthCookie(res, token);

    res.json({
      success: true,
      message: `Welcome back, ${user.name || user.phone}!`,
      user: {
        id: user.id,
        phone: user.phone,
        name: user.name,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("[Auth] Login error:", error);
    res.status(500).json({
      success: false,
      message: "Login failed due to a server error. Please try again.",
    });
  }
}

/**
 * POST /api/auth/logout
 * Clears the HTTP-only authentication cookie.
 */
export function logout(_req: Request, res: Response): void {
  const cookieOptions: Record<string, unknown> = {
    httpOnly: true,
    secure: ENV.COOKIE_SECURE,
    sameSite: ENV.COOKIE_SAME_SITE,
    path: "/",
  };
  if (ENV.COOKIE_DOMAIN) {
    cookieOptions["domain"] = ENV.COOKIE_DOMAIN;
  }

  res.clearCookie(ENV.COOKIE_NAME, cookieOptions);
  res.cookie(ENV.COOKIE_NAME, "", {
    ...cookieOptions,
    expires: new Date(0),
    maxAge: 0,
  });

  res.json({
    success: true,
    message: "Logged out successfully.",
  });
}

/**
 * GET /api/auth/me
 * Retrieves current authenticated user profile from HTTP-only cookie.
 */
export async function getMe(req: Request, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: "Not authenticated" });
      return;
    }

    const user = await User.findById(req.user.id).select("-password").lean();
    if (!user) {
      res.status(404).json({ success: false, message: "User not found" });
      return;
    }

    res.json({
      success: true,
      user: {
        id: user._id,
        phone: user.phone,
        name: user.name,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("[Auth] Get current user error:", error);
    res.status(500).json({ success: false, message: "Failed to retrieve user profile" });
  }
}
