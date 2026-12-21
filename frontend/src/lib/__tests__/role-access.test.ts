import { describe, expect, it } from "vitest";
import { canViewOrderHistory } from "@/lib/role-access";

describe("canViewOrderHistory", () => {
  it("blocks marketing staff from the Order history module", () => {
    expect(canViewOrderHistory("marketing")).toBe(false);
    expect(canViewOrderHistory("Marketing")).toBe(false);
  });

  it("keeps access for other roles", () => {
    for (const role of ["admin", "shop", "agency", "account"]) {
      expect(canViewOrderHistory(role)).toBe(true);
    }
  });
});
