import { Router } from "express";
import rateLimit from "express-rate-limit";
import { ENV } from "../config/env.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { devicePolicySchema, rejectRequestSchema, revokeDeviceSchema } from "../schemas/device.schema.js";
import {
  getAudit,
  getDevices,
  getPendingCount,
  getPolicy,
  getRequests,
  postApprove,
  postAuthorizeReplacement,
  postReject,
  postRevoke,
  putPolicy,
} from "../controllers/device-admin.controller.js";

/**
 * Admin device-authorization API (/api/devices). Admin role only (Rule 8).
 * OpenAPI documentation: backend/docs/device-auth.openapi.yaml
 */
const router = Router();

router.use(authenticate, requireRole("admin"));

// Mutations are rate limited to blunt scripted abuse from a stolen admin session.
const adminActionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: ENV.NODE_ENV === "test" ? 10_000 : 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many device actions. Please wait a few minutes." },
});

router.get("/requests", getRequests);
router.get("/pending-count", getPendingCount);
router.get("/audit", getAudit);
router.get("/policy", getPolicy);
router.put("/policy", adminActionLimiter, validateBody(devicePolicySchema), putPolicy);
router.get("/", getDevices);

router.post("/requests/:id/approve", adminActionLimiter, postApprove);
router.post("/requests/:id/reject", adminActionLimiter, validateBody(rejectRequestSchema), postReject);
router.post("/users/:userId/authorize-replacement", adminActionLimiter, postAuthorizeReplacement);
router.post("/:id/revoke", adminActionLimiter, validateBody(revokeDeviceSchema), postRevoke);

export default router;
