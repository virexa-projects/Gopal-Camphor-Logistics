import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { createOrderSchema } from "../schemas/order.schema.js";
import {
  createOrder,
  getOrders,
  getOrderById,
  getOrderInvoice,
} from "../controllers/order.controller.js";

const router = Router();

// Create new order with Zod validation and authentication (Rule 8)
router.post("/", authenticate, validateBody(createOrderSchema), createOrder);

// List orders with pagination and filtering (Rule 10)
router.get("/", authenticate, getOrders);

// Public Sales Invoice route for WhatsApp shared links (Rule 8)
router.get("/:id/invoice", getOrderInvoice);

// Get single order details
router.get("/:id", authenticate, getOrderById);

export default router;
