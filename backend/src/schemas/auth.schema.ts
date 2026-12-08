import { z } from "zod";

/**
 * Validation schema for user registration.
 * Ensures clean phone format and minimum password complexity.
 */
export const registerSchema = z.object({
  phone: z
    .string({ required_error: "Phone number is required" })
    .trim()
    .min(10, "Phone number must be at least 10 digits")
    .max(15, "Phone number cannot exceed 15 digits")
    .regex(/^[0-9+\-\s()]+$/, "Phone number can only contain digits and phone formatting")
    .refine((val) => {
      const digits = val.replace(/\D/g, "");
      return digits.length >= 10 && digits.length <= 15;
    }, "Phone number must contain 10 to 15 numeric digits"),
  password: z
    .string({ required_error: "Password is required" })
    .min(6, "Password must be at least 6 characters long"),
  name: z.string().trim().optional(),
});

/**
 * Validation schema for user login.
 */
export const loginSchema = z.object({
  phone: z
    .string({ required_error: "Phone number is required" })
    .trim()
    .min(1, "Phone number is required"),
  password: z
    .string({ required_error: "Password is required" })
    .min(1, "Password is required"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

/**
 * Validation schema for updating user profile.
 */
export const updateProfileSchema = z.object({
  name: z.string().trim().max(100).optional(),
  companyName: z.string().trim().max(120).optional(),
  email: z.string().trim().max(100).email("Invalid email format").or(z.literal("")).optional(),
  gstin: z
    .string()
    .trim()
    .max(30)
    .regex(/^[0-9A-Za-z]*$/, "GSTIN must be alphanumeric")
    .optional(),
  tagline: z.string().trim().max(200).optional(),
  address: z.string().trim().max(500).optional(),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  stateCode: z.string().trim().max(10).optional(),
  pan: z
    .string()
    .trim()
    .max(20)
    .regex(/^[0-9A-Za-z]*$/, "PAN must be alphanumeric")
    .optional(),
  photo: z
    .string()
    .trim()
    .refine(
      (val) => !val || val.startsWith("/uploads/") || /^https?:\/\//i.test(val),
      "Invalid photo URL"
    )
    .optional(),
});

/**
 * Validation schema for changing user password.
 */
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(6, "New password must be at least 6 characters long"),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

