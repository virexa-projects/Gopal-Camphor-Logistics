import { describe, expect, it } from "vitest";
import { filterExpenses, type Expense } from "@/lib/expenses";
import { ROLE_PERMISSIONS } from "@/lib/workspace-data";

const e = (id: string, type: Expense["type"], date: string, remark?: string, amount = 100): Expense => ({ id, staffId: "s", type, date, amount, ...(remark ? { remark } : {}), createdAt: date });
const list = [e("1", "Petrol", "2026-10-01", "Tiruppur"), e("2", "Tea / food", "2026-10-05"), e("3", "Other", "2026-10-10", "Parking", 40)];

describe("filterExpenses", () => {
  it("filters by type", () => expect(filterExpenses(list, { type: "Petrol" }).map((x) => x.id)).toEqual(["1"]));
  it("date range is inclusive", () => expect(filterExpenses(list, { from: "2026-10-05", to: "2026-10-10" }).map((x) => x.id)).toEqual(["2", "3"]));
  it("searches remark", () => expect(filterExpenses(list, { query: "park" }).map((x) => x.id)).toEqual(["3"]));
});

describe("Edit expenses permission", () => {
  it("marketing person lacks it, admin has it", () => {
    expect(ROLE_PERMISSIONS["Marketing person"]).not.toContain("Edit expenses");
    expect(ROLE_PERMISSIONS.Admin).toContain("Edit expenses");
  });
});
