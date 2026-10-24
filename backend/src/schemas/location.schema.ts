import { z } from "zod";

export const createLocationSchema = z.object({
  state: z
    .string({ required_error: "State name is required" })
    .trim()
    .min(1, "State cannot be empty")
    .max(100, "State cannot exceed 100 characters"),
  district: z
    .string()
    .trim()
    .max(100, "District cannot exceed 100 characters")
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() ? val.trim() : null)),
  city: z
    .string()
    .trim()
    .max(100, "City cannot exceed 100 characters")
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() ? val.trim() : null)),
  active: z.boolean().default(true),
});

export const updateLocationSchema = createLocationSchema.partial();

export const quickAddLocationSchema = z.object({
  state: z
    .string({ required_error: "State is required" })
    .trim()
    .min(1, "State cannot be empty")
    .max(100, "State cannot exceed 100 characters"),
  district: z
    .string()
    .trim()
    .max(100)
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() ? val.trim() : null)),
  city: z
    .string()
    .trim()
    .max(100)
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() ? val.trim() : null)),
});

export const locationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(10000).default(50),
  state: z.string().trim().optional(),
  district: z.string().trim().optional(),
  search: z.string().trim().optional(),
  active: z.enum(["true", "false", "all"]).optional(),
});

export const bulkCreateLocationSchema = z.object({
  state: z
    .string({ required_error: "State is required" })
    .trim()
    .min(1, "State cannot be empty")
    .max(100, "State cannot exceed 100 characters"),
  district: z
    .string()
    .trim()
    .max(100, "District cannot exceed 100 characters")
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() ? val.trim() : null)),
  cities: z
    .array(z.string().trim().max(100))
    .optional()
    .default([]),
  active: z.boolean().default(true),
});

export type CreateLocationInput = z.infer<typeof createLocationSchema>;
export type UpdateLocationInput = z.infer<typeof updateLocationSchema>;
export type BulkCreateLocationInput = z.infer<typeof bulkCreateLocationSchema>;

export type QuickAddLocationInput = z.infer<typeof quickAddLocationSchema>;
export type LocationQueryInput = z.infer<typeof locationQuerySchema>;
