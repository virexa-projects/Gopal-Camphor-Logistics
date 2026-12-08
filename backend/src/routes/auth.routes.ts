import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  getAuthStatus,
  getCompanyPublic,
  register,
  login,
  logout,
  getMe,
  updateProfile,
  changePassword,
} from "../controllers/auth.controller.js";
import { uploadStaffPhoto } from "../controllers/staff.controller.js";
import { uploadProfilePhoto, convertToWebp } from "../middleware/upload.js";
import { validateBody } from "../middleware/validate.js";
import { registerSchema, loginSchema, updateProfileSchema, changePasswordSchema } from "../schemas/auth.schema.js";
import { authenticate, requireRole } from "../middleware/auth.js";

const router = Router();

// Rate limiter for authentication actions to prevent brute force and credential stuffing (Rule 8)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // 50 requests per IP per window
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many authentication attempts from this IP. Please try again after 15 minutes.",
  },
});

// Check if any users exist in the database (forces register tab if 0 users)
router.get("/status", getAuthStatus);
// Public company profile endpoint (returns company logo, name, tagline)
router.get("/company", getCompanyPublic);

// Registration & Login with Zod schema validation
router.post("/register", authLimiter, validateBody(registerSchema), register);
router.post("/login", authLimiter, validateBody(loginSchema), login);
router.post("/logout", logout);

// Profile endpoints protected by HTTP-only cookie
router.get("/me", authenticate, getMe);
router.put("/profile", authenticate, validateBody(updateProfileSchema), updateProfile);
router.put("/change-password", authLimiter, authenticate, validateBody(changePasswordSchema), changePassword);
router.post("/upload-photo", authLimiter, authenticate, uploadProfilePhoto.single("photo"), convertToWebp, uploadStaffPhoto);

// Dedicated Admin access verification route
router.get("/verify-admin", authenticate, requireRole("admin"), (req, res) => {
  res.json({
    success: true,
    message: "Admin authorization verified successfully.",
    user: req.user,
  });
});

export default router;
