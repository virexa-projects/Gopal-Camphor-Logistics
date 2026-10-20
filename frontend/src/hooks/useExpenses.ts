import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getExpenses,
  createExpense,
  updateExpenseStatus,
  deleteExpense,
  type ClientCreateExpenseInput,
  type ClientUpdateExpenseStatusInput,
} from "@/lib/expense-api";
import { toast } from "sonner";

export const EXPENSES_QUERY_KEY = ["expenses"] as const;

/**
 * Hook to fetch paginated & filtered expenses via TanStack Query (Rule 7 & Rule 10).
 */
export function useExpensesQuery(params: {
  page?: number | undefined;
  limit?: number | undefined;
  search?: string | undefined;
  staffId?: string | undefined;
  type?: string | undefined;
  status?: string | undefined;
  from?: string | undefined;
  to?: string | undefined;
} = {}) {
  return useQuery({
    queryKey: [...EXPENSES_QUERY_KEY, params],
    queryFn: () => getExpenses(params),
    staleTime: 1000 * 30, // 30 seconds fresh cache
  });
}

/**
 * Hook to submit a new expense.
 */
export function useCreateExpenseMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: ClientCreateExpenseInput) => createExpense(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: EXPENSES_QUERY_KEY });
      toast.success("Expense logged successfully!");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to log expense");
    },
  });
}

/**
 * Hook for Admin to approve or reject an expense (Rule 7 & Rule 8).
 */
export function useUpdateExpenseStatusMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ClientUpdateExpenseStatusInput }) =>
      updateExpenseStatus(id, payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: EXPENSES_QUERY_KEY });
      const status = res.data.status;
      if (status === "approved") {
        toast.success(`Expense approved (₹${res.data.amount})`);
      } else if (status === "rejected") {
        toast.error(`Expense rejected`);
      } else {
        toast.info(`Expense status updated to ${status}`);
      }
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to update expense status");
    },
  });
}

/**
 * Hook to delete an expense.
 */
export function useDeleteExpenseMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteExpense(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: EXPENSES_QUERY_KEY });
      toast.success("Expense deleted successfully");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to delete expense");
    },
  });
}
