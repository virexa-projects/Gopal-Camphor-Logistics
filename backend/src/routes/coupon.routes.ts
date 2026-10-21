import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import {
  createCouponSchema,
  updateCouponSchema,
  validateCouponSchema,
} from "../schemas/coupon.schema.js";
import {
  getCoupons,
  getCouponById,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  validateCoupon,
} from "../controllers/coupon.controller.js";

const router = Router();

// Read active offers for marketing person and admin (Rule 8 & Rule 10)
router.get("/", authenticate, getCoupons);

// Validate and calculate discount for marketing staff during order placement
router.post("/validate", authenticate, validateBody(validateCouponSchema), validateCoupon);

// Single coupon details
router.get("/:id", authenticate, getCouponById);

// Admin-only management endpoints (Rule 8)
router.post(
  "/",
  authenticate,
  requireRole("admin"),
  validateBody(createCouponSchema),
  createCoupon
);

router.put(
  "/:id",
  authenticate,
  requireRole("admin"),
  validateBody(updateCouponSchema),
  updateCoupon
);

router.delete(
  "/:id",
  authenticate,
  requireRole("admin"),
  deleteCoupon
);

export default router;
