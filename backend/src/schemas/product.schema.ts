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
  description: z
    .string()
    .trim()
    .max(500, "Description cannot exceed 500 characters")
    .optional()
    .default(""),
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
  description: z.string().trim().max(500).optional(),
  image: z.string().trim().optional(),
  images: z.array(z.string().trim()).optional(),
  active: z.boolean().optional(),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
