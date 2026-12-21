import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { User } from "../models/user.model.js";
import { Order } from "../models/order.model.js";
import {
  CreateStaffInput,
  UpdateStaffInput,
  ResetStaffPasswordInput,
  ResetStaffPhoneInput,
} from "../schemas/staff.schema.js";
import { generateNextStaffId } from "../utils/staff-id.js";
import { revokeSessions } from "../services/session.service.js";
import { apiReadCache, evictAuthCache } from "../utils/read-cache.js";

/**
 * GET /api/staff
 * Lists staff members with high-speed indexed pagination and search (Rule 10: 1M+ Records Scalability).
 */
export async function getStaffList(req: Request, res: Response) {
  try {
    const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string, 10) || 12));
    const skip = (page - 1) * limit;

    const search = ((req.query.search as string) || "").trim();
    const role = (req.query.role as string) || "";
    const status = (req.query.status as string) || "";

    // Build optimized MongoDB query filter utilizing compound indexes
    const filter: Record<string, any> = {};

    if (role && role !== "all") {
      filter.role = role;
    }

    if (status && status !== "all") {
      filter.status = status;
    }

    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const searchRegex = new RegExp(escaped, "i");
      filter.$or = [
        { name: searchRegex },
        { phone: searchRegex },
        { staffId: searchRegex },
      ];
    }

    // Execute count and projection in parallel for minimal latency
    const [total, staff] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter)
        .select("-password")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    const totalPages = Math.ceil(total / limit) || 1;

    res.json({
      success: true,
      data: staff.map((s) => ({
        ...s,
        id: s._id.toString(),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    });
  } catch (error: any) {
    console.error("[getStaffList Error]", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve staff directory",
      error: error.message,
    });
  }
}

/**
 * GET /api/staff/:id
 * Retrieves single staff member details.
 */
export async function getStaffById(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const staff = await User.findById(id).select("-password").lean();

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: "Staff member not found",
      });
    }

    res.json({
      success: true,
      data: {
        ...staff,
        id: staff._id.toString(),
        staffId: staff.staffId || "",
      },
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch staff member",
      error: error.message,
    });
  }
}

/**
 * POST /api/staff
 * Creates a new staff member with an automatically generated Staff ID and encrypted password.
 */
export async function createStaff(req: Request, res: Response) {
  try {
    const { name, role, phone, password, address, photo, state, district, status } = req.body as CreateStaffInput;

    const normalizedPhone = phone.replace(/\D/g, "");

    // Check for existing user with this phone
    const existing = await User.findOne({ phone: normalizedPhone }).select("_id").lean();
    if (existing) {
      return res.status(409).json({
        success: false,
        message: `Phone number +91 ${normalizedPhone} is already registered to another staff member`,
      });
    }

    // Automatically generate sequential staff ID
    const staffId = await generateNextStaffId();

    // Securely hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    const newStaff = await User.create({
      staffId,
      name: name.trim(),
      role,
      phone: normalizedPhone,
      password: hashedPassword,
      address: address?.trim() || "",
      photo: photo?.trim() || "",
      state: state?.trim() || "",
      district: district?.trim() || "",
      status: status || "active",
    });

    apiReadCache.deleteByPrefix("auth:");

    res.status(201).json({
      success: true,
      message: `Staff member ${name} created with Employee Code ${staffId}`,
      data: {
        id: newStaff._id.toString(),
        staffId: newStaff.staffId,
        name: newStaff.name,
        role: newStaff.role,
        phone: newStaff.phone,
        address: newStaff.address,
        photo: newStaff.photo,
        state: newStaff.state,
        district: newStaff.district,
        status: newStaff.status,
        createdAt: newStaff.createdAt,
      },
    });
  } catch (error: any) {
    console.error("[createStaff Error]", error);
    res.status(500).json({
      success: false,
      message: "Failed to create staff member",
      error: error.message,
    });
  }
}

/**
 * PUT /api/staff/:id
 * Updates staff general details (name, role, address, photo, status).
 */
export async function updateStaff(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const updates = req.body as UpdateStaffInput;

    const staff = await User.findById(id);
    if (!staff) {
      return res.status(404).json({
        success: false,
        message: "Staff member not found",
      });
    }

    // Protect against self-demotion or self-deactivation
    if (req.user?.id === id && updates.status === "inactive") {
      return res.status(400).json({
        success: false,
        message: "You cannot deactivate your own current admin account",
      });
    }
    if (req.user?.id === id && updates.role !== undefined && updates.role !== "admin") {
      return res.status(400).json({
        success: false,
        message: "You cannot remove your own admin role while signed in",
      });
    }

    if (updates.name !== undefined) staff.name = updates.name.trim();
    if (updates.role !== undefined) staff.role = updates.role;
    if (updates.address !== undefined) staff.address = updates.address.trim();
    if (updates.photo !== undefined) staff.photo = updates.photo.trim();
    if (updates.state !== undefined) staff.state = updates.state.trim();
    if (updates.district !== undefined) staff.district = updates.district.trim();
    if (updates.status !== undefined) staff.status = updates.status;

    // If staff member lacks a staffId, generate one now
    if (!staff.staffId) {
      staff.staffId = await generateNextStaffId();
    }

    await staff.save();

    // Deactivated accounts lose every live session and socket immediately.
    if (updates.status === "inactive") {
      await revokeSessions({ userId: staff.id }, "account deactivated");
    } else if (updates.role !== undefined || updates.status !== undefined) {
      evictAuthCache({ userId: staff.id });
    }

    if (updates.name !== undefined && staff.name) {
      await Order.updateMany(
        { staffId: staff._id.toString() },
        { $set: { staffName: staff.name } }
      );
    }

    res.json({
      success: true,
      message: "Staff details updated successfully",
      data: {
        id: staff._id.toString(),
        staffId: staff.staffId,
        name: staff.name,
        role: staff.role,
        phone: staff.phone,
        address: staff.address,
        photo: staff.photo,
        state: staff.state,
        district: staff.district,
        status: staff.status,
        updatedAt: staff.updatedAt,
      },
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Failed to update staff member",
      error: error.message,
    });
  }
}

/**
 * PATCH /api/staff/:id/reset-password
 * Admin resets a staff member's login password.
 */
export async function resetStaffPassword(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const { password } = req.body as ResetStaffPasswordInput;

    const staff = await User.findById(id);
    if (!staff) {
      return res.status(404).json({
        success: false,
        message: "Staff member not found",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    staff.password = hashedPassword;
    await staff.save();
    // Password reset ends all sessions; the device (passkey) stays approved, so the user
    // signs in again with the new password on their SAME authorized device.
    await revokeSessions({ userId: staff.id }, "password reset by admin");

    res.json({
      success: true,
      message: `Password reset successfully for ${staff.name || staff.phone}`,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Failed to reset password",
      error: error.message,
    });
  }
}

/**
 * PATCH /api/staff/:id/reset-phone
 * Admin resets/updates a staff member's login phone number.
 */
export async function resetStaffPhone(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const { phone } = req.body as ResetStaffPhoneInput;

    const normalizedPhone = phone.replace(/\D/g, "");

    // Check if new phone is taken by another account
    const existing = await User.findOne({
      phone: normalizedPhone,
      _id: { $ne: id },
    })
      .select("_id")
      .lean();

    if (existing) {
      return res.status(409).json({
        success: false,
        message: `Phone number +91 ${normalizedPhone} is already assigned to another user`,
      });
    }

    const staff = await User.findById(id);
    if (!staff) {
      return res.status(404).json({
        success: false,
        message: "Staff member not found",
      });
    }

    staff.phone = normalizedPhone;
    await staff.save();
    evictAuthCache({ userId: staff.id });

    res.json({
      success: true,
      message: `Phone number updated to +91 ${normalizedPhone} for ${staff.name || "staff member"}`,
      phone: normalizedPhone,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Failed to update phone number",
      error: error.message,
    });
  }
}

/**
 * DELETE /api/staff/:id
 * Removes a staff member from the system (guards against self-deletion).
 */
export async function deleteStaff(req: Request, res: Response) {
  try {
    const { id } = req.params;

    if (req.user?.id === id) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own admin account while signed in",
      });
    }

    const target = await User.findById(id).select("role name phone").lean();
    if (!target) {
      return res.status(404).json({
        success: false,
        message: "Staff member not found",
      });
    }

    // Prevent any admin from deleting another administrator account (Rule 8)
    if (target.role === "admin") {
      return res.status(403).json({
        success: false,
        message: "Administrator accounts cannot be deleted",
      });
    }

    const deleted = await User.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Staff member not found",
      });
    }
    await revokeSessions({ userId: deleted.id }, "account deleted");
    apiReadCache.deleteByPrefix("auth:");

    res.json({
      success: true,
      message: `Staff member ${deleted.name || deleted.phone} removed successfully`,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Failed to delete staff member",
      error: error.message,
    });
  }
}

/**
 * POST /api/staff/upload-photo
 * Handles Multer uploaded profile photo and returns the public static path.
 */
export async function uploadStaffPhoto(req: Request, res: Response) {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No photo file provided for upload",
      });
    }

    const photoUrl = `/uploads/profiles/${req.file.filename}`;

    res.status(201).json({
      success: true,
      message: "Profile photo uploaded and converted to WebP successfully",
      photoUrl,
      filename: req.file.filename,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Failed to upload profile photo",
      error: error.message,
    });
  }
}

