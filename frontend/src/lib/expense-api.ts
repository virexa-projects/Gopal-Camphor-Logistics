import { z } from "zod";
import { APP_CONFIG } from "@/lib/config";
import { EXPENSE_TYPES, type ExpenseType } from "./expenses";

export const EXPENSE_STATUSES = ["pending", "approved", "rejected"] as const;
export type ExpenseStatus = (typeof EXPENSE_STATUSES)[number];

export const clientCreateExpenseSchema = z.object({
  type: z.enum(EXPENSE_TYPES, {
    required_error: "Expense type is required (Petrol, Tea / food, Other)",
  }),
  amount: z
    .number({ required_error: "Amount is required" })
    .positive("Expense amount must be greater than zero"),
  date: z
    .string({ required_error: "Expense date is required" })
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must follow YYYY-MM-DD format"),
  remark: z.string().trim().max(500).optional(),
  photo: z.string().optional(),
});

export type ClientCreateExpenseInput = z.infer<typeof clientCreateExpenseSchema>;

export const clientUpdateExpenseStatusSchema = z.object({
  status: z.enum(EXPENSE_STATUSES),
  rejectionReason: z.string().trim().max(500).optional(),
});

export type ClientUpdateExpenseStatusInput = z.infer<typeof clientUpdateExpenseStatusSchema>;

export interface ExpenseItem {
  id?: string | undefined;
  _id?: string | undefined;
  staffId: string;
  staffName: string;
  type: ExpenseType;
  amount: number;
  date: string;
  remark?: string | undefined;
  photo?: string | undefined;
  status: ExpenseStatus;
  approvedBy?: string | undefined;
  approvedAt?: string | undefined;
  rejectionReason?: string | undefined;
  createdAt: string;
  updatedAt?: string | undefined;
}

export interface ExpenseListResponse {
  success: boolean;
  data: ExpenseItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const API_BASE = APP_CONFIG.apiUrl;

async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    credentials: "include", // Send & receive HTTP-only cookies
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMsg = data.message || `Request failed with status ${response.status}`;
    const error = new Error(errorMsg);
    (error as any).status = response.status;
    (error as any).errors = data.errors;
    throw error;
  }

  return data as T;
}

/**
 * Fetch expenses list with indexed pagination and filters (Rule 10).
 */
export async function getExpenses(params: {
  page?: number | undefined;
  limit?: number | undefined;
  search?: string | undefined;
  staffId?: string | undefined;
  type?: string | undefined;
  status?: string | undefined;
  from?: string | undefined;
  to?: string | undefined;
} = {}): Promise<ExpenseListResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  if (params.search) qs.set("search", params.search);
  if (params.staffId && params.staffId !== "all") qs.set("staffId", params.staffId);
  if (params.type && params.type !== "all" && params.type !== "All") qs.set("type", params.type);
  if (params.status && params.status !== "all" && params.status !== "All") qs.set("status", params.status);
  if (params.from) qs.set("from", params.from);
  if (params.to) qs.set("to", params.to);

  const queryStr = qs.toString();
  return apiFetch<ExpenseListResponse>(`/api/expenses${queryStr ? `?${queryStr}` : ""}`);
}

/**
 * Create a new expense record with Zod pre-validation (Rule 8).
 */
export async function createExpense(payload: ClientCreateExpenseInput): Promise<{
  success: boolean;
  message: string;
  data: ExpenseItem;
}> {
  const validated = clientCreateExpenseSchema.parse(payload);
  return apiFetch("/api/expenses", {
    method: "POST",
    body: JSON.stringify(validated),
  });
}

/**
 * Update expense approval status (Admin only).
 */
export async function updateExpenseStatus(
  id: string,
  payload: ClientUpdateExpenseStatusInput
): Promise<{
  success: boolean;
  message: string;
  data: ExpenseItem;
}> {
  const validated = clientUpdateExpenseStatusSchema.parse(payload);
  return apiFetch(`/api/expenses/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify(validated),
  });
}

/**
 * Delete an expense record.
 */
export async function deleteExpense(id: string): Promise<{
  success: boolean;
  message: string;
}> {
  return apiFetch(`/api/expenses/${id}`, {
    method: "DELETE",
  });
}
