import { describe, expect, it } from "vitest";
import { diffPriceRows, validatePriceRows, type PriceRow } from "@/lib/price-rows";
import type { RegionalPrice } from "@/lib/workspace-data";

const r = (key: string, over: Partial<PriceRow> = {}): PriceRow => ({ key, state: "Tamil Nadu", district: "All districts", agency: "All agencies", amount: "100", gstRate: "0", ...over });

describe("validatePriceRows", () => {
  it("flags rows with the same state, district and agency (any letter case)", () => {
    const res = validatePriceRows([r("a"), r("b", { state: "tamil nadu", district: "all districts" }), r("c", { state: "Kerala" })]);
    expect([...res.duplicates].sort()).toEqual(["a", "b"]);
    expect(res.valid).toBe(false);
  });
  it("treats empty district as All districts when checking duplicates", () => {
    expect(validatePriceRows([r("a"), r("b", { district: "" })]).duplicates.size).toBe(2);
  });
  it("flags a row with no price", () => {
    const res = validatePriceRows([r("a", { amount: "" })]);
    expect(res.incomplete.has("a")).toBe(true);
    expect(res.valid).toBe(false);
  });
});

describe("diffPriceRows", () => {
  const original: RegionalPrice[] = [
    { id: "p1", productId: "x", state: "Tamil Nadu", district: "All districts", agency: "All agencies", amount: 180, gstRate: 0 },
    { id: "p2", productId: "x", state: "Kerala", agency: "All agencies", amount: 200, gstRate: 0 },
  ];
  it("adds new rows, updates changed ones, deletes removed ones, skips unchanged", () => {
    const rows = [
      r("p1", { id: "p1", amount: "180" }),
      r("n1", { state: "Karnataka", amount: "190" }),
    ];
    const d = diffPriceRows("x", original, rows);
    expect(d.added).toEqual([{ productId: "x", state: "Karnataka", district: "All districts", agency: "All agencies", amount: 190, gstRate: 0 }]);
    expect(d.updated).toEqual([]);
    expect(d.deleted).toEqual(["p2"]);
  });
  it("updates a row whose price changed", () => {
    const d = diffPriceRows("x", original, [r("p1", { id: "p1", amount: "175" }), r("p2", { id: "p2", state: "Kerala", amount: "200" })]);
    expect(d.updated.map((p) => [p.id, p.amount])).toEqual([["p1", 175]]);
  });
});
