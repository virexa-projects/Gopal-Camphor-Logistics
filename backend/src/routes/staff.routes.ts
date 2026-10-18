import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { uploadProfilePhoto, convertToWebp } from "../middleware/upload.js";
import {
  createStaffSchema,
  updateStaffSchema,
  resetStaffPasswordSchema,
  resetStaffPhoneSchema,
} from "../schemas/staff.schema.js";
import {
  getStaffList,
  getStaffById,
  createStaff,
  updateStaff,
  resetStaffPassword,
  resetStaffPhone,
  deleteStaff,
  uploadStaffPhoto,
} from "../controllers/staff.controller.js";

const router = Router();

// Strictly enforce authentication & Admin role for all staff management endpoints (Rule 8)
router.use(authenticate, requireRole("admin"));

// Multer profile photo upload converted automatically to WebP format
router.post("/upload-photo", uploadProfilePhoto.single("photo"), convertToWebp, uploadStaffPhoto);

// List & Create staff
router.get("/", getStaffList);
router.post("/", validateBody(createStaffSchema), createStaff);

// Single staff operations
router.get("/:id", getStaffById);
router.put("/:id", validateBody(updateStaffSchema), updateStaff);
router.delete("/:id", deleteStaff);

// Security credential resets by Admin
router.patch("/:id/reset-password", validateBody(resetStaffPasswordSchema), resetStaffPassword);
router.patch("/:id/reset-phone", validateBody(resetStaffPhoneSchema), resetStaffPhone);

export default router;
