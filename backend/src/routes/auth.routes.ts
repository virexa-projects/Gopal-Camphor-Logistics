import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  getAuthStatus,
  register,
  login,
  logout,
  getMe,
} from "../controllers/auth.controller.js";
import { validateBody } from "../middleware/validate.js";
import { registerSchema, loginSchema } from "../schemas/auth.schema.js";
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

// Registration & Login with Zod schema validation
router.post("/register", authLimiter, validateBody(registerSchema), register);
router.post("/login", authLimiter, validateBody(loginSchema), login);
router.post("/logout", logout);

// Profile endpoint protected by HTTP-only cookie
router.get("/me", authenticate, getMe);

// Dedicated Admin access verification route
router.get("/verify-admin", authenticate, requireRole("admin"), (req, res) => {
  res.json({
    success: true,
    message: "Admin authorization verified successfully.",
    user: req.user,
  });
});

export default router;
