import { describe, expect, it } from "vitest";
import { expenseTotal, groupExpensesByDay, validateExpense, type Expense } from "@/lib/expenses";
import { authenticateStaff } from "@/lib/preview-auth";
import type { StaffMember } from "@/lib/workspace-data";

const person = (over: Partial<StaffMember>): StaffMember =>
  ({ id: "1", name: "Ravi", email: "", phone: "98765 43210", password: "secret", role: "Marketing person", agency: "All agencies", status: "Active", permissions: [], ...over }) as StaffMember;

describe("preview sign-in", () => {
  it("accepts matching phone (any formatting) and password", () => {
    expect(authenticateStaff([person({})], "+91 9876543210", "secret").ok).toBe(true);
  });
  it("rejects a wrong password", () => {
    expect(authenticateStaff([person({})], "9876543210", "nope").ok).toBe(false);
  });
  it("rejects inactive staff", () => {
    const r = authenticateStaff([person({ status: "Inactive" })], "9876543210", "secret");
    expect(r.ok).toBe(false);
  });
  it("rejects staff without a password", () => {
    expect(authenticateStaff([person({ password: "" })], "9876543210", "").ok).toBe(false);
  });
});

describe("expenses", () => {
  it("requires a remark only for Other", () => {
    expect(validateExpense({ type: "Other", amount: 50, date: "2026-10-17" })).not.toBeNull();
    expect(validateExpense({ type: "Petrol", amount: 50, date: "2026-10-17" })).toBeNull();
  });
  it("requires an amount above zero", () => {
    expect(validateExpense({ type: "Petrol", amount: 0, date: "2026-10-17" })).not.toBeNull();
  });
  it("groups by day newest first with daily totals", () => {
    const e = (id: string, date: string, amount: number): Expense => ({ id, staffId: "1", type: "Petrol", amount, date, createdAt: id });
    const groups = groupExpensesByDay([e("a", "2026-10-16", 100), e("b", "2026-10-17", 20), e("c", "2026-10-17", 30.5)]);
    expect(groups.map((g) => g.date)).toEqual(["2026-10-17", "2026-10-16"]);
    expect(groups[0]?.total).toBe(50.5);
    expect(expenseTotal([{ amount: 10 }, { amount: 5 }])).toBe(15);
  });
});
