import { Router } from "express";
import { authenticate, optionalAuthenticate, requireRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { createOrderSchema, updateOrderStatusSchema } from "../schemas/order.schema.js";
import {
  createOrder,
  getOrders,
  getOrderById,
  getOrderInvoice,
  getOrderExcel,
  updateOrderStatus,
} from "../controllers/order.controller.js";

const router = Router();

// Create new order — restricted to field sales roles (block Admin from taking field orders, Rule 8)
router.post(
  "/",
  authenticate,
  requireRole("marketing", "shop", "agency", "account"),
  validateBody(createOrderSchema),
  createOrder
);

// List orders with pagination and filtering (Rule 10)
router.get("/", authenticate, getOrders);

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
