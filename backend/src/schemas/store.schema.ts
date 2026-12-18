import { z } from "zod";
import { STORE_STATUSES, STORE_TYPES } from "../models/store.model.js";

/**
 * Zod validation schema for creating a new store or agency outlet.
 */
export const createStoreSchema = z.object({
  name: z
    .string({ required_error: "Store name is required" })
    .trim()
    .min(2, "Store name must be at least 2 characters")
    .max(120, "Store name cannot exceed 120 characters"),
  city: z
    .string({ required_error: "City is required" })
    .trim()
    .min(2, "City must be at least 2 characters")
    .max(80, "City cannot exceed 80 characters"),
  state: z
    .string({ required_error: "State is required" })
    .trim()
    .min(2, "State must be at least 2 characters")
    .max(80, "State cannot exceed 80 characters"),
  area: z
    .string({ required_error: "Area / locality is required" })
    .trim()
    .min(2, "Area must be at least 2 characters")
    .max(120, "Area cannot exceed 120 characters"),
  district: z
    .string({ required_error: "District is required" })
    .trim()
    .min(2, "District is required")
    .max(80, "District cannot exceed 80 characters"),
  address: z.string().trim().max(255).optional(),
  contactPhone: z
    .string()
    .trim()
    .max(120, "Contact number 1 cannot exceed 120 characters")
    .optional(),
  contactPhone2: z
    .string()
    .trim()
    .max(120, "Contact number 2 cannot exceed 120 characters")
    .optional(),
  gst: z
    .string()
    .trim()
    .max(20, "GSTIN cannot exceed 20 characters")
    .optional(),
  type: z.enum(STORE_TYPES).optional().default("store"),
  status: z.enum(STORE_STATUSES).optional(),
  camphorDiscount: z.coerce.number().min(0, "Camphor discount cannot be negative").max(100, "Camphor discount cannot exceed 100%").optional().default(0),
  otherDiscount: z.coerce.number().min(0, "Other product discount cannot be negative").max(100, "Other product discount cannot exceed 100%").optional().default(0),
  otherProductDiscount: z.coerce.number().min(0, "Other product discount cannot be negative").max(100, "Other product discount cannot exceed 100%").optional(),
});

/**
 * Zod validation schema for updating an existing store.
 */
export const updateStoreSchema = createStoreSchema.partial();

export type CreateStoreInput = z.infer<typeof createStoreSchema>;
export type UpdateStoreInput = z.infer<typeof updateStoreSchema>;
