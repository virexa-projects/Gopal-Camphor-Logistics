import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User, UserRole } from "../models/user.model.js";
import { RegisterInput, LoginInput, UpdateProfileInput, ChangePasswordInput } from "../schemas/auth.schema.js";
import { ENV } from "../config/env.js";
import { ensureUserStaffId, generateNextStaffId } from "../utils/staff-id.js";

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
/**
 * Fetches the authoritative enterprise admin company profile (prioritizing admins with saved branding/GSTIN).
 */
export async function getEnterpriseAdmin() {
  return (
    (await User.findOne({
      role: "admin",
      gstin: { $exists: true, $ne: "" },
    })
      .sort({ updatedAt: -1 })
      .select("companyName photo tagline address city state stateCode gstin pan email phone")
      .lean()) ||
    (await User.findOne({
      role: "admin",
      photo: { $exists: true, $ne: "" },
    })
      .sort({ updatedAt: -1 })
      .select("companyName photo tagline address city state stateCode gstin pan email phone")
      .lean()) ||
    (await User.findOne({
      role: "admin",
      companyName: { $exists: true, $ne: "Gopal Karpooram" },
    })
      .sort({ updatedAt: -1 })
      .select("companyName photo tagline address city state stateCode gstin pan email phone")
      .lean()) ||
    (await User.findOne({ role: "admin" })
      .sort({ updatedAt: -1 })
      .select("companyName photo tagline address city state stateCode gstin pan email phone")
      .lean())
  );
}

/**
 * GET /api/auth/status
 * High-performance query to determine if any users exist in the system and return company branding.
 */
export async function getAuthStatus(_req: Request, res: Response): Promise<void> {
  try {
    const adminUser = await getEnterpriseAdmin();
    const adminCount = adminUser ? 1 : await User.countDocuments({ role: "admin" });
    const userCount = await User.estimatedDocumentCount();
    res.json({
      success: true,
      hasAdmin: Boolean(adminUser),
      hasUsers: userCount > 0,
      userCount,
      adminCount,
      company: {
        name: (adminUser as any)?.companyName || "Gopal Karpooram",
        logo: (adminUser as any)?.photo || "",
        tagline: (adminUser as any)?.tagline || "Field sales",
      },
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
 * GET /api/auth/company
 * Public endpoint to fetch official company profile (logo, name, tagline, address).
 */
export async function getCompanyPublic(_req: Request, res: Response): Promise<void> {
  try {
    const admin = await getEnterpriseAdmin();

    res.json({
      success: true,
      company: {
        name: (admin as any)?.companyName || "Gopal Karpooram",
        logo: (admin as any)?.photo || "",
        tagline: (admin as any)?.tagline || "Field sales",
        address: (admin as any)?.address || "",
        email: (admin as any)?.email || "",
        gstin: (admin as any)?.gstin || "",
      },
    });
  } catch (error) {
    console.error("[Auth] Error fetching company profile:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve company profile",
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
    const normalizedPhone = phone.replace(/\D/g, "");

    // Check if phone already registered
    const existingUser = await User.findOne({
      $or: [{ phone }, ...(normalizedPhone ? [{ phone: normalizedPhone }] : [])],
    }).lean();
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

    // Assign sequential Employee Code (EMP-001, EMP-002, ...) for first/registered account
    const staffId = await generateNextStaffId();

    // Create user record with normalized digit phone
    const newUser = await User.create({
      staffId,
      phone: normalizedPhone || phone.trim(),
      password: hashedPassword,
      name: name || (assignedRole === "admin" ? "System Admin" : "Field Executive"),
      role: assignedRole,
    });

    // Guard against concurrent initial registration race creating two admin accounts
    const postCount = await User.countDocuments({ role: "admin" });
    if (postCount > 1) {
      await User.findByIdAndDelete(newUser._id);
      res.status(403).json({
        success: false,
        message: "Registration is closed. Please contact your administrator for staff access.",
      });
      return;
    }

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
        staffId: newUser.staffId || staffId,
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
    const rawPhone = phone.trim();
    const digitsOnly = rawPhone.replace(/\D/g, "");
    const tenDigit = digitsOnly.length > 10 ? digitsOnly.slice(-10) : digitsOnly;
    const candidates = Array.from(new Set([rawPhone, digitsOnly, tenDigit].filter(Boolean)));

    // Fetch user and explicitly select password field
    const user = await User.findOne({ phone: { $in: candidates } }).select("+password");
    if (!user) {
      res.status(401).json({
        success: false,
        message: "Invalid phone number or password.",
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
        message: "Invalid phone number or password.",
      });
      return;
    }

    // Reject deactivated accounts
    if (user.status !== "active") {
      res.status(403).json({
        success: false,
        message: "Your account is inactive. Please contact your administrator.",
      });
      return;
    }

    const token = createToken({
      id: user.id,
      phone: user.phone,
      role: user.role,
    });

    setAuthCookie(res, token);

    // Backfill Employee Code automatically for existing accounts registered without one
    const staffId = await ensureUserStaffId(user.id, user.staffId);

    res.json({
      success: true,
      message: `Welcome back, ${user.name || user.phone}!`,
      user: {
        id: user.id,
        phone: user.phone,
        name: user.name,
        role: user.role,
        staffId,
        state: user.state || "",
        district: user.district || "",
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

    // Backfill Employee Code automatically for existing accounts registered without one
    const staffId = await ensureUserStaffId(user._id.toString(), user.staffId);

    res.json({
      success: true,
      user: {
        id: user._id,
        phone: user.phone,
        name: user.name || "",
        companyName: (user as any).companyName || "GOKUL ENTERPRISES",
        email: (user as any).email || "camphorgopal@gmail.com",
        gstin: (user as any).gstin || "33ACHPG4958J1ZF",
        tagline: (user as any).tagline || "",
        role: user.role,
        address: user.address || "286-B,TELUGUBRAMIN STREET",
        city: (user as any).city || "COIMBATORE-1",
        state: user.state || "Tamil Nadu",
        stateCode: (user as any).stateCode || "33",
        pan: (user as any).pan || "ACHPG4958J",
        photo: user.photo || "",
        staffId,
        district: user.district || "",
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error("[Auth] Get current user error:", error);
    res.status(500).json({ success: false, message: "Failed to retrieve user profile" });
  }
}

/**
 * PUT /api/auth/profile
 * Updates the authenticated user's company profile information.
 */
export async function updateProfile(req: Request, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: "Not authenticated" });
      return;
    }

    const { name, companyName, email, gstin, tagline, address, city, state, stateCode, pan, photo } = req.body as UpdateProfileInput;
    const updateFields: Record<string, string> = {};

    if (name !== undefined) updateFields["name"] = name.trim();
    if (companyName !== undefined) updateFields["companyName"] = companyName.trim();
    if (email !== undefined) updateFields["email"] = email.trim();
    if (gstin !== undefined) updateFields["gstin"] = gstin.trim().toUpperCase();
    if (tagline !== undefined) updateFields["tagline"] = tagline.trim();
    if (address !== undefined) updateFields["address"] = address.trim();
    if (city !== undefined) updateFields["city"] = city.trim();
    if (state !== undefined) updateFields["state"] = state.trim();
    if (stateCode !== undefined) updateFields["stateCode"] = stateCode.trim();
    if (pan !== undefined) {
      updateFields["pan"] = pan.trim().toUpperCase();
    } else if (gstin && gstin.trim().length >= 12) {
      updateFields["pan"] = gstin.trim().substring(2, 12).toUpperCase();
    }
    if (photo !== undefined) updateFields["photo"] = photo.trim();

    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      { $set: updateFields },
      { new: true, runValidators: true }
    )
      .select("-password")
      .lean();

    if (!updatedUser) {
      res.status(404).json({ success: false, message: "User not found" });
      return;
    }

    // If admin is updating company branding, synchronize across all admin accounts
    if (req.user.role === "admin") {
      const enterpriseSync: Record<string, string> = {};
      if (companyName !== undefined) enterpriseSync["companyName"] = companyName.trim();
      if (email !== undefined) enterpriseSync["email"] = email.trim();
      if (gstin !== undefined) enterpriseSync["gstin"] = gstin.trim().toUpperCase();
      if (tagline !== undefined) enterpriseSync["tagline"] = tagline.trim();
      if (address !== undefined) enterpriseSync["address"] = address.trim();
      if (city !== undefined) enterpriseSync["city"] = city.trim();
      if (state !== undefined) enterpriseSync["state"] = state.trim();
      if (stateCode !== undefined) enterpriseSync["stateCode"] = stateCode.trim();
      if (updateFields["pan"] !== undefined) enterpriseSync["pan"] = updateFields["pan"];
      if (photo !== undefined) enterpriseSync["photo"] = photo.trim();
      if (Object.keys(enterpriseSync).length > 0) {
        await User.updateMany({ role: "admin" }, { $set: enterpriseSync });
      }
    }

    res.json({
      success: true,
      message: "Company profile updated successfully",
      user: {
        id: updatedUser._id,
        phone: updatedUser.phone,
        name: updatedUser.name || "",
        companyName: (updatedUser as any).companyName || "GOKUL ENTERPRISES",
        email: (updatedUser as any).email || "",
        gstin: (updatedUser as any).gstin || "",
        tagline: (updatedUser as any).tagline || "",
        role: updatedUser.role,
        address: updatedUser.address || "",
        city: (updatedUser as any).city || "",
        state: updatedUser.state || "",
        stateCode: (updatedUser as any).stateCode || "33",
        pan: (updatedUser as any).pan || "",
        photo: updatedUser.photo || "",
        staffId: updatedUser.staffId || "",
        createdAt: updatedUser.createdAt,
      },
    });
  } catch (error: any) {
    console.error("[Auth] Update profile error:", error);
    res.status(500).json({ success: false, message: error.message || "Failed to update profile" });
  }
}

/**
 * PUT /api/auth/change-password
 * Securely verifies current password with bcrypt and hashes new password.
 */
export async function changePassword(req: Request, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: "Not authenticated" });
      return;
    }

    const { currentPassword, newPassword } = req.body as ChangePasswordInput;

    const user = await User.findById(req.user.id).select("+password");
    if (!user) {
      res.status(404).json({ success: false, message: "User not found" });
      return;
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      res.status(400).json({ success: false, message: "Current password is incorrect" });
      return;
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    await user.save();

    res.json({
      success: true,
      message: "Password changed successfully",
    });
  } catch (error: any) {
    console.error("[Auth] Change password error:", error);
    res.status(500).json({ success: false, message: error.message || "Failed to change password" });
  }
}
