import { z } from "zod";
import { EXPENSE_TYPES, EXPENSE_STATUSES } from "../models/expense.model.js";

/**
 * Zod validation schema for creating a new field expense (Rule 8).
 */
export const createExpenseSchema = z.object({
  type: z.enum(EXPENSE_TYPES, {
    required_error: "Expense type is required (Petrol, Tea / food, Other)",
  }),
  amount: z
    .number({ required_error: "Amount is required" })
    .positive("Expense amount must be greater than zero"),
  date: z
    .string({ required_error: "Expense date is required" })
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must follow YYYY-MM-DD format"),
  remark: z.string().trim().max(500, "Remark cannot exceed 500 characters").optional(),
  photo: z.string().optional(),
});

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;

/**
 * Zod validation schema for updating expense approval status (Admin only).
 */
export const updateExpenseStatusSchema = z.object({
  status: z.enum(EXPENSE_STATUSES, {
    required_error: "Status is required (pending, approved, rejected)",
  }),
  rejectionReason: z
    .string()
    .trim()
    .max(500, "Rejection reason cannot exceed 500 characters")
    .optional(),
});

export type UpdateExpenseStatusInput = z.infer<typeof updateExpenseStatusSchema>;

/**
 * Query schema for listing and filtering expenses with indexed pagination (Rule 10).
 */
export const expenseQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().trim().optional(),
  staffId: z.string().trim().optional(),
  type: z.enum([...EXPENSE_TYPES, "all"]).optional(),
  status: z.enum([...EXPENSE_STATUSES, "all"]).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export type ExpenseQueryInput = z.infer<typeof expenseQuerySchema>;
