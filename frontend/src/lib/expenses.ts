export const EXPENSE_TYPES = ["Petrol", "Tea / food", "Other"] as const;
export type ExpenseType = (typeof EXPENSE_TYPES)[number];

export const EXPENSE_STATUSES = ["pending", "approved", "rejected"] as const;
export type ExpenseStatus = (typeof EXPENSE_STATUSES)[number];

export type Expense = {
  id: string;
  _id?: string | undefined;
  staffId: string;
  staffName?: string | undefined;
  type: ExpenseType;
  amount: number;
  date: string; // YYYY-MM-DD
  remark?: string | undefined;
  photo?: string | undefined;
  status?: ExpenseStatus | undefined;
  approvedBy?: string | undefined;
  approvedAt?: string | undefined;
  rejectionReason?: string | undefined;
  createdAt: string;
};

export type ExpenseDraft = { type: ExpenseType; amount: number; date: string; remark?: string };

/** Returns an error message, or null when the expense can be saved. */
export function validateExpense(draft: ExpenseDraft): string | null {
  if (!Number.isFinite(draft.amount) || draft.amount <= 0) return "Enter an amount above ₹0.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) return "Pick the date of the expense.";
  if (draft.type === "Other" && !draft.remark?.trim()) return "Add a remark saying what this expense was for.";
  return null;
}

/** Calculates total expense amount, automatically excluding rejected expenses. */
export function expenseTotal(expenses: (Pick<Expense, "amount"> & { status?: string | undefined })[]) {
  return (
    Math.round(
      expenses
        .filter((item) => item.status !== "rejected")
        .reduce((sum, item) => sum + item.amount, 0) * 100
    ) / 100
  );
}

/** Groups expenses by date, newest day first, newest entry first inside a day. */
export function groupExpensesByDay(expenses: Expense[]) {
  const map = new Map<string, Expense[]>();
  for (const item of expenses) map.set(item.date, [...(map.get(item.date) ?? []), item]);
  return [...map.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, items]) => ({
      date,
      items: items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      total: expenseTotal(items),
    }));
}

export function formatExpenseDate(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return date;
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

export type ExpenseFilters = { query?: string; type?: ExpenseType | "All"; from?: string; to?: string };

/** Filters expenses by search text (type, remark, amount), type and inclusive date range. */
export function filterExpenses(list: Expense[], f: ExpenseFilters) {
  const q = (f.query ?? "").trim().toLowerCase();
  return list.filter((e) => {
    if (f.type && f.type !== "All" && e.type !== f.type) return false;
    if (f.from && e.date < f.from) return false;
    if (f.to && e.date > f.to) return false;
    if (q && ![e.type, e.remark ?? "", String(e.amount)].some((v) => v.toLowerCase().includes(q))) return false;
    return true;
  });
}
