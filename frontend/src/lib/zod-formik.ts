import { z } from "zod";

export { z };

/**
 * Universal Formik error map type supporting flat and deeply nested fields.
 */
export type FormikErrors<T> = {
  [K in keyof T]?: T[K] extends object ? FormikErrors<T[K]> | string : string;
};

/**
 * Helper to safely assign error messages into flat or nested Formik error trees.
 * Example path: ['outlet', 'address'] -> errors.outlet.address = 'Required'
 */
function assignNestedError(target: Record<string, any>, path: (string | number)[], message: string): void {
  if (path.length === 0) return;

  const firstKey = path[0];
  if (firstKey === undefined) return;

  if (path.length === 1) {
    if (!target[firstKey]) target[firstKey] = message;
    return;
  }

  let current = target;
  for (let i = 0; i < path.length - 1; i++) {
    const segment = path[i];
    const nextSegment = path[i + 1];

    if (segment === undefined) continue;

    if (!(segment in current)) {
      current[segment] = typeof nextSegment === "number" ? [] : {};
    }
    current = current[segment];
  }

  const lastSegment = path[path.length - 1];
  if (lastSegment !== undefined && !current[lastSegment]) {
    current[lastSegment] = message;
  }
}

/**
 * Global synchronous Formik validator function for any Zod schema.
 * Supports flat objects, nested objects, and arrays.
 *
 * Usage with Formik:
 * ```tsx
 * const formik = useFormik({
 *   initialValues: { phone: '', password: '' },
 *   validate: validateWithZod(mySchema),
 *   onSubmit: (values) => { ... }
 * });
 * ```
 */
export function validateWithZod<T extends Record<string, any>>(schema: z.ZodSchema<T>) {
  return (values: T): FormikErrors<T> => {
    const result = schema.safeParse(values);
    if (result.success) return {};

    const errors: Record<string, any> = {};
    for (const issue of result.error.issues) {
      assignNestedError(errors, issue.path, issue.message);
    }
    return errors as FormikErrors<T>;
  };
}

/**
 * Asynchronous Formik validator for schemas with async Zod refinements (e.g. database lookups).
 */
export function validateWithZodAsync<T extends Record<string, any>>(schema: z.ZodSchema<T>) {
  return async (values: T): Promise<FormikErrors<T>> => {
    const result = await schema.safeParseAsync(values);
    if (result.success) return {};

    const errors: Record<string, any> = {};
    for (const issue of result.error.issues) {
      assignNestedError(errors, issue.path, issue.message);
    }
    return errors as FormikErrors<T>;
  };
}

// =============================================================================
// Reusable Global Field Primitives
// =============================================================================

/** Standard Indian 10-digit mobile phone validator */
export const phoneSchema = z
  .string({ required_error: "Phone number is required" })
  .trim()
  .min(10, "Phone number must be at least 10 digits")
  .max(15, "Phone number cannot exceed 15 digits")
  .regex(/^[0-9+\-\s()]+$/, "Please enter a valid phone number with digits only");

/** Standard password validator */
export const passwordSchema = z
  .string({ required_error: "Password is required" })
  .min(6, "Password must be at least 6 characters long");

/** Generic non-empty string validator with customizable label */
export const requiredString = (fieldName: string) =>
  z
    .string({ required_error: `${fieldName} is required` })
    .trim()
    .min(1, `${fieldName} is required`);

/** Positive number validator (for prices, quantities, amounts) */
export const positiveNumber = (fieldName: string) =>
  z
    .number({ required_error: `${fieldName} is required` })
    .positive(`${fieldName} must be greater than 0`);

// =============================================================================
// Authentication Schemas
// =============================================================================

export const clientRegisterSchema = z.object({
  phone: phoneSchema,
  password: passwordSchema,
  name: z.string().trim().optional(),
});

export const clientLoginSchema = z.object({
  phone: z.string().trim().min(1, "Phone number is required"),
  password: z.string().min(1, "Password is required"),
});

export type ClientRegisterValues = z.infer<typeof clientRegisterSchema>;
export type ClientLoginValues = z.infer<typeof clientLoginSchema>;
