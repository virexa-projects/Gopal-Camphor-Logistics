import { z } from "zod";

/**
 * Zod schema for validating product creation requests.
 */
export const createProductSchema = z.object({
  name: z
    .string({ required_error: "Product name is required" })
    .trim()
    .min(2, "Product name must be at least 2 characters")
    .max(120, "Product name cannot exceed 120 characters"),
  category: z
    .string({ required_error: "Category is required" })
    .trim()
    .min(2, "Category must be at least 2 characters"),
  unit: z
    .string({ required_error: "Unit / pack specification is required" })
    .trim()
    .min(1, "Unit cannot be empty"),
  pack: z.string().trim().max(80).optional(),
  productNo: z
    .string()
    .trim()
    .max(60, "Product No cannot exceed 60 characters")
    .optional()
    .default(""),
  description: z
    .string()
    .trim()
    .max(500, "Description cannot exceed 500 characters")
    .optional()
    .default(""),
  basicRate: z.coerce
    .number({ invalid_type_error: "Basic rate must be a valid number" })
    .min(0, "Basic rate cannot be negative")
    .optional()
    .default(0),
  gstRate: z.coerce
    .number({ invalid_type_error: "GST rate must be a valid number" })
    .min(0, "GST rate must be at least 0%")
    .max(100, "GST rate cannot exceed 100%")
    .optional()
    .default(0),
  image: z
    .string()
    .trim()
    .optional()
    .default(""),
  images: z
    .array(z.string().trim())
    .optional()
    .default([]),
  active: z
    .boolean()
    .optional()
    .default(true),
});

/**
 * Zod schema for validating partial product updates.
 */
export const updateProductSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  category: z.string().trim().min(2).optional(),
  unit: z.string().trim().min(1).optional(),
  pack: z.string().trim().max(80).optional(),
  productNo: z.string().trim().max(60, "Product No cannot exceed 60 characters").optional(),
  description: z.string().trim().max(500).optional(),
  basicRate: z.coerce.number().min(0, "Basic rate cannot be negative").optional(),
  gstRate: z.coerce.number().min(0, "GST rate must be at least 0%").max(100, "GST rate cannot exceed 100%").optional(),
  image: z.string().trim().min(1, "Cover image cannot be empty").optional(),
  images: z.array(z.string().trim()).optional(),
  active: z.boolean().optional(),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
