import { z } from "zod";
import { USER_ROLES, USER_STATUSES } from "../models/user.model.js";

/**
 * Validation schema for creating a new staff member.
 */
export const createStaffSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Staff name must be at least 2 characters")
    .max(100, "Staff name cannot exceed 100 characters")
    .refine(
      (val) => !/^[+\d\s().-]{6,}$/.test(val),
      "Staff name cannot be a phone number"
    ),
  role: z.enum(USER_ROLES, {
    errorMap: () => ({ message: "Please select a valid role (admin, marketing, shop, agency, account)" }),
  }),
  phone: z
    .string()
    .trim()
    .min(10, "Phone number must be at least 10 digits")
    .max(15, "Phone number cannot exceed 15 digits")
    .regex(/^[0-9+\-\s()]+$/, "Phone number must contain valid digits")
    .refine((val) => {
      const digits = val.replace(/\D/g, "");
      return digits.length >= 10 && digits.length <= 15;
    }, "Phone number must contain 10 to 15 numeric digits"),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(100, "Password cannot exceed 100 characters"),
  address: z
    .string()
    .trim()
    .max(500, "Address cannot exceed 500 characters")
    .optional()
    .default(""),
  photo: z
    .string()
    .trim()
    .optional()
    .default(""),
  state: z
    .string()
    .trim()
    .optional()
    .default(""),
  district: z
    .string()
    .trim()
    .optional()
    .default(""),
  status: z
    .enum(USER_STATUSES)
    .optional()
    .default("active"),
});

export type CreateStaffInput = z.infer<typeof createStaffSchema>;

/**
 * Validation schema for updating general staff details (excluding credentials).
 */
export const updateStaffSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Staff name must be at least 2 characters")
    .max(100, "Staff name cannot exceed 100 characters")
    .refine(
      (val) => !/^[+\d\s().-]{6,}$/.test(val),
      "Staff name cannot be a phone number"
    )
    .optional(),
  role: z.enum(USER_ROLES).optional(),
  address: z
    .string()
    .trim()
    .max(500, "Address cannot exceed 500 characters")
    .optional(),
  photo: z
    .string()
    .trim()
    .optional(),
  state: z
    .string()
    .trim()
    .optional(),
  district: z
    .string()
    .trim()
    .optional(),
  status: z.enum(USER_STATUSES).optional(),
});

export type UpdateStaffInput = z.infer<typeof updateStaffSchema>;

/**
 * Validation schema for resetting a staff member's password.
 */
export const resetStaffPasswordSchema = z.object({
  password: z
    .string()
    .min(6, "New password must be at least 6 characters")
    .max(100, "New password cannot exceed 100 characters"),
});

export type ResetStaffPasswordInput = z.infer<typeof resetStaffPasswordSchema>;

/**
 * Validation schema for resetting/updating a staff member's phone number.
 */
export const resetStaffPhoneSchema = z.object({
  phone: z
    .string()
    .trim()
    .min(10, "Phone number must be at least 10 digits")
    .max(15, "Phone number cannot exceed 15 digits")
    .regex(/^[0-9+\-\s()]+$/, "Phone number must contain valid digits")
    .refine((val) => {
      const digits = val.replace(/\D/g, "");
      return digits.length >= 10 && digits.length <= 15;
    }, "Phone number must contain 10 to 15 numeric digits"),
});

export type ResetStaffPhoneInput = z.infer<typeof resetStaffPhoneSchema>;
