import { z } from "zod";

export const createPriceSchema = z.object({
  productId: z
    .string({ required_error: "Product ID is required" })
    .trim()
    .min(1, "Product ID cannot be empty"),
  state: z
    .string({ required_error: "State is required" })
    .trim()
    .min(1, "State cannot be empty")
    .max(80, "State cannot exceed 80 characters"),
  district: z
    .string()
    .trim()
    .max(80, "District cannot exceed 80 characters")
    .default("All districts"),
  agency: z
    .string()
    .trim()
    .max(100, "Agency cannot exceed 100 characters")
    .default("All agencies"),
  amount: z
    .number({ required_error: "Amount is required" })
    .min(0, "Amount must be at least 0"),
  gstRate: z
    .number()
    .min(0, "GST rate must be at least 0%")
    .max(100, "GST rate cannot exceed 100%")
    .default(0),
});

export const updatePriceSchema = createPriceSchema.partial();

export const batchPriceRowSchema = z.object({
  id: z.string().optional(),
  state: z.string().trim().min(1, "State is required"),
  district: z.string().trim().default("All districts"),
  agency: z.string().trim().default("All agencies"),
  amount: z.number().min(0, "Price must be at least 0"),
  gstRate: z.number().min(0).max(100).default(0),
});

export const batchSavePricesSchema = z.object({
  productId: z.string().trim().min(1, "Product ID is required"),
  added: z.array(batchPriceRowSchema).default([]),
  updated: z.array(batchPriceRowSchema.extend({ id: z.string().min(1) })).default([]),
  deleted: z.array(batchPriceRowSchema.extend({ id: z.string().min(1) })).default([]),
});

export const priceQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(20),
  search: z.string().trim().optional(),
  productId: z.string().trim().optional(),
  state: z.string().trim().optional(),
  district: z.string().trim().optional(),
  agency: z.string().trim().optional(),
});

export type CreatePriceInput = z.infer<typeof createPriceSchema>;
export type UpdatePriceInput = z.infer<typeof updatePriceSchema>;
export type BatchSavePricesInput = z.infer<typeof batchSavePricesSchema>;
export type PriceQueryInput = z.infer<typeof priceQuerySchema>;
