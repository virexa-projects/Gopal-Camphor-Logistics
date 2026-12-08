import { z } from "zod";

export const baseCouponSchema = z.object({
  code: z
    .string({ required_error: "Coupon code is required" })
    .trim()
    .min(2, "Code must be at least 2 characters")
    .max(20, "Code cannot exceed 20 characters")
    .transform((val) => val.toUpperCase().replace(/\s/g, "")),
  title: z
    .string({ required_error: "Coupon title is required" })
    .trim()
    .min(1, "Title cannot be empty")
    .max(100, "Title cannot exceed 100 characters"),
  minOrder: z
    .number({ required_error: "Minimum order subtotal is required" })
    .min(0, "Minimum order must be 0 or more"),
  maxOrder: z.number().min(0, "Maximum order must be 0 or more").nullable().optional(),
  type: z.enum(["percent", "flat"], {
    required_error: "Discount type must be 'percent' or 'flat'",
  }),
  value: z
    .number({ required_error: "Discount value is required" })
    .min(0, "Value must be positive"),
  maxDiscount: z.number().min(0, "Max discount must be 0 or more").nullable().optional(),
  validFrom: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "validFrom must be in YYYY-MM-DD format")
    .optional()
    .or(z.literal("")),
  validTill: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "validTill must be in YYYY-MM-DD format")
    .optional()
    .or(z.literal("")),
  agencies: z.array(z.string().trim()).default([]),
  active: z.boolean().default(true),
});

export const createCouponSchema = baseCouponSchema.refine(
  (data) => {
    if (data.type === "percent" && data.value > 100) return false;
    return true;
  },
  { message: "Percentage discount cannot exceed 100%", path: ["value"] }
).refine(
  (data) => {
    if (data.maxOrder != null && data.maxOrder <= data.minOrder) return false;
    return true;
  },
  { message: "Maximum order value must be greater than minimum order value", path: ["maxOrder"] }
).refine(
  (data) => {
    if (data.validFrom && data.validTill && data.validTill < data.validFrom) return false;
    return true;
  },
  { message: "Valid till date cannot be before valid from date", path: ["validTill"] }
);

export const updateCouponSchema = baseCouponSchema
  .partial()
  .refine(
    (data) => !(data.type === "percent" && data.value !== undefined && data.value > 100),
    { message: "Percentage discount cannot exceed 100%", path: ["value"] }
  )
  .refine(
    (data) => !(data.maxOrder != null && data.minOrder != null && data.maxOrder <= data.minOrder),
    { message: "Maximum order value must be greater than minimum order value", path: ["maxOrder"] }
  )
  .refine(
    (data) => !(data.validFrom && data.validTill && data.validTill < data.validFrom),
    { message: "Valid till date cannot be before valid from date", path: ["validTill"] }
  );

export const validateCouponSchema = z.object({
  code: z
    .string({ required_error: "Coupon code is required" })
    .trim()
    .min(1, "Coupon code cannot be empty")
    .transform((val) => val.toUpperCase().replace(/\s/g, "")),
  subtotal: z
    .number({ required_error: "Order subtotal is required" })
    .min(0, "Subtotal must be 0 or more"),
  agency: z.string().trim().default(""),
});

export const couponQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(500).default(50),
  active: z.enum(["true", "false", "all"]).optional(),
  type: z.enum(["percent", "flat", "all"]).optional(),
  agency: z.string().trim().optional(),
  search: z.string().trim().optional(),
});

export type CreateCouponInput = z.infer<typeof createCouponSchema>;
export type UpdateCouponInput = z.infer<typeof updateCouponSchema>;
export type ValidateCouponInput = z.infer<typeof validateCouponSchema>;
export type CouponQueryInput = z.infer<typeof couponQuerySchema>;
