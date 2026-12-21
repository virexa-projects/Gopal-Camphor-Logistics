import { Router } from "express";
import rateLimit from "express-rate-limit";
import { ENV } from "../config/env.js";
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
import { deviceOptions, deviceVerify } from "../controllers/device-auth.controller.js";
import { deviceOptionsSchema, deviceVerifySchema } from "../schemas/device.schema.js";

const router = Router();

// Rate limiter for authentication actions to prevent brute force and credential stuffing (Rule 8)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: ENV.NODE_ENV === "test" ? 10_000 : 50, // 50 requests per IP per window (automated tests run from one IP)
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

// Device (passkey) step of sign-in. Tighter limit: each call creates a challenge or verifies a
// signature, and repeated new-device attempts must not flood admins with requests.
const deviceLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: ENV.NODE_ENV === "test" ? 10_000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many device verification attempts. Please try again after 15 minutes." },
});
router.post("/device/options", deviceLimiter, validateBody(deviceOptionsSchema), deviceOptions);
router.post("/device/verify", deviceLimiter, validateBody(deviceVerifySchema), deviceVerify);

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
