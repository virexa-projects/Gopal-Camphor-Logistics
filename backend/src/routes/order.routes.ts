import { Router } from "express";
import { authenticate, optionalAuthenticate, requireRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { createOrderSchema, updateOrderStatusSchema } from "../schemas/order.schema.js";
import {
  createOrder,
  getOrders,
  getOrdersReportExcel,
  getOrderById,
  getOrderInvoice,
  getOrderExcel,
  updateOrderStatus,
} from "../controllers/order.controller.js";
import { getOrderDashboardAnalytics } from "../controllers/order-analytics.controller.js";

const router = Router();

// Create new order — restricted to field sales roles (block Admin from taking field orders, Rule 8)
router.post(
  "/",
  authenticate,
  requireRole("marketing", "shop", "agency", "account"),
  validateBody(createOrderSchema),
  createOrder
);

// Roles allowed into the Order history module (list + Excel report).
// Marketing staff only place orders and are deliberately excluded (Rule 8);
// keep in sync with frontend/src/lib/role-access.ts.
const ORDER_HISTORY_ROLES = ["admin", "shop", "agency", "account"] as const;

// List orders with pagination and filtering (Rule 10)
router.get("/", authenticate, requireRole(...ORDER_HISTORY_ROLES), getOrders);

// Admin dashboard aggregated analytics (placed before /:id to avoid shadowing)
router.get("/analytics", authenticate, requireRole("admin"), getOrderDashboardAnalytics);

// Date-range Excel report download (placed before /:id to avoid route parameter shadowing)
router.get("/report/excel", authenticate, requireRole(...ORDER_HISTORY_ROLES), getOrdersReportExcel);

// Order Invoice and Excel routes: accessible via authenticated session OR signed share token (Rule 8)
router.get("/:id/invoice", optionalAuthenticate, getOrderInvoice);
router.get("/:id/excel", optionalAuthenticate, getOrderExcel);

// Update order status (Admin accept / reject) (Rule 8)
router.patch(
  "/:id/status",
  authenticate,
  requireRole("admin"),
  validateBody(updateOrderStatusSchema),
  updateOrderStatus
);

// Get single order details
router.get("/:id", authenticate, getOrderById);

export default router;
