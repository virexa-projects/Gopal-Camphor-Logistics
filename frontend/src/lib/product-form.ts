import { z } from "zod";

export const COMMON_CATEGORIES = ["Camphor", "Incense", "Pooja essentials", "Dhoop", "Oils"];

// Zod client schema enforcing product details, pricing, and 1 to 6 photos
export const productClientSchema = z.object({
  name: z.string().trim().min(2, "Product name must be at least 2 characters"),
  productNo: z.string().trim().max(60, "Product No cannot exceed 60 characters").optional(),
  category: z.string().trim().min(2, "Category is required"),
  unit: z.string().trim().min(1, "Pack or unit is required (e.g. 1 jar, 500 ml)"),
  basicRate: z.coerce
    .number({ invalid_type_error: "Basic rate must be a number" })
    .min(0, "Basic rate cannot be negative"),
  gstRate: z.coerce
    .number({ invalid_type_error: "GST rate must be a number" })
    .min(0, "GST must be at least 0%")
    .max(100, "GST cannot exceed 100%"),
  description: z.string().trim().optional(),
  images: z
    .array(z.string().min(1))
    .min(1, "Please choose at least 1 product image (between 1 and 6)")
    .max(6, "Maximum 6 product images allowed"),
  active: z.boolean(),
});

export type ProductFormValues = {
  name: string;
  productNo: string;
  category: string;
  unit: string;
  basicRate: number;
  gstRate: number;
  description: string;
  images: string[];
  active: boolean;
};

/**
 * Returns default GST percentage for a given Gopal product category.
 */
export function getDefaultGstRateForCategory(category?: string): number {
  const cat = (category || "").trim().toLowerCase();
  if (cat.includes("camphor") || cat.includes("borneal") || cat.includes("rose water")) return 18;
  if (cat.includes("sambrani") || cat.includes("pooja powder") || cat.includes("pooja tablet")) return 5;
  if (cat.includes("kumkum") || cat.includes("vibuthi")) return 0;
  return 18;
}

/**
 * Bridges a Zod schema into a Formik-compatible field error map.
 */
export const validateWithZod = (schema: z.ZodSchema) => (values: ProductFormValues) => {
  const result = schema.safeParse(values);
  if (result.success) return {};
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as string;
    if (key && !errors[key]) {
      errors[key] = issue.message;
    }
  }
  return errors;
};

