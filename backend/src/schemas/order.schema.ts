import { z } from "zod";
import { ORDER_STATUSES, ORDER_TYPES } from "../models/order.model.js";

/**
 * Zod schema for individual product lines inside an order.
 */
export const orderLineSchema = z.object({
  productId: z.string({ required_error: "Product ID is required" }).trim().min(1),
  code: z.string().trim().optional(),
  productNo: z.string().trim().optional(),
  category: z.string().trim().max(80).optional(),
  name: z.string({ required_error: "Product name is required" }).trim().min(1),
  unit: z.string().trim().default("pack"),
  quantity: z
    .number({ required_error: "Quantity is required" })
    .positive("Quantity must be greater than 0")
    .max(99999, "Quantity cannot exceed 99,999")
    .refine(
      (val) => Math.abs(Math.round(val * 10) - val * 10) < 1e-6,
      "Quantity allows at most 1 decimal place (e.g. 1.1 to 1.9, 2.0)"
    ),
  unitPrice: z.number({ required_error: "Unit price is required" }).nonnegative("Unit price cannot be negative"),
  gstRate: z.number().nonnegative("GST rate cannot be negative").default(0),
  specification: z.string().trim().max(500, "Specification cannot exceed 500 characters").optional().default(""),
});

/**
 * Zod validation schema for creating a new field sales order (Rule 8).
 */
export const createOrderSchema = z
  .object({
    storeId: z.string({ required_error: "Store ID is required" }).trim().min(1),
    storeName: z.string({ required_error: "Store name is required" }).trim().min(1),
    state: z.string().trim().optional().default(""),
    district: z.string().trim().optional().default(""),
    city: z.string({ required_error: "City is required" }).trim().min(1),
    area: z.string().trim().optional().default(""),
    agency: z.string().trim().default("All agencies"),
    orderType: z.enum(ORDER_TYPES).optional().default("order"),
    lines: z.array(orderLineSchema).optional().default([]),
    discount: z.number().nonnegative().optional().default(0),
    camphorDiscount: z.number().nonnegative().optional().default(0),
    otherDiscount: z.number().nonnegative().optional().default(0),
    couponDiscount: z.number().nonnegative().optional().default(0),
    couponCode: z.string().trim().optional(),
    couponTitle: z.string().trim().optional(),
    discountType: z.enum(["percent", "flat"]).optional(),
    discountValue: z.number().nonnegative().optional(),
    remark: z.string().trim().max(500, "Remark cannot exceed 500 characters").optional().default(""),
    // High-accuracy GPS Proof
    visitLocation: z.string().trim().optional().default(""),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    accuracy: z.number().nonnegative().optional(),
    mapsUrl: z
      .string()
      .trim()
      .regex(/^https?:\/\//i, "Maps URL must be an http/https link")
      .or(z.literal(""))
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.orderType !== "visit" && data.lines.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["lines"],
        message: "At least one product item is required",
      });
    }
  });

const isoDateField = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format")
  .optional()
  .or(z.literal(""));

const orderFilterFieldsSchema = z.object({
  search: z.string().trim().optional(),
  storeId: z.string().trim().optional(),
  store: z.string().trim().optional(),
  staffId: z.string().trim().optional(),
  status: z.enum(ORDER_STATUSES).optional(),
  orderType: z.enum(ORDER_TYPES).optional(),
  city: z.string().trim().optional(),
  agency: z.string().trim().optional(),
  from: isoDateField,
  to: isoDateField,
});

/**
 * Zod query schema for fetching and filtering orders with pagination (Rule 10).
 */
export const orderQuerySchema = orderFilterFieldsSchema.extend({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(200).default(20),
});

/**
 * Zod query schema for generating start/end date Excel reports (Rule 8 & Rule 10).
 */
export const orderReportQuerySchema = orderFilterFieldsSchema.refine(
  (data) => !data.from || !data.to || data.from <= data.to,
  {
    message: "Start date cannot be after End date",
    path: ["from"],
  }
);

export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES, { required_error: "Status is required" }),
  rejectionReason: z.string().trim().max(500, "Rejection reason cannot exceed 500 characters").optional(),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type OrderQueryInput = z.infer<typeof orderQuerySchema>;
export type OrderReportQueryInput = z.infer<typeof orderReportQuerySchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
