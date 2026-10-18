import { describe, expect, it } from "vitest";
import { findDuplicatePrice, resolveProductPrice, type RegionalPrice } from "@/lib/workspace-data";

const row = (id: string, district: string | undefined, agency: string, amount: number, state = "Tamil Nadu"): RegionalPrice => ({
  id, productId: "item-1", state, ...(district ? { district } : {}), agency, amount, gstRate: 5,
});

const priceRows: RegionalPrice[] = [
  row("state-all-old", undefined, "All agencies", 100),
  row("ka-all", "All districts", "All agencies", 200, "Karnataka"),
  row("state-agency", "All districts", "Coimbatore agency", 95),
  row("district-all", "Coimbatore", "All agencies", 92),
  row("district-agency", "Coimbatore", "Coimbatore agency", 90),
  row("state-all-latest", "All districts", "All agencies", 105),
];

describe("resolveProductPrice", () => {
  it("1. district + agency wins", () => {
    expect(resolveProductPrice(priceRows, "item-1", "Tamil Nadu", "Coimbatore", "Coimbatore agency")?.amount).toBe(90);
  });
  it("2. district with all agencies is next", () => {
    expect(resolveProductPrice(priceRows, "item-1", "Tamil Nadu", "Coimbatore", "Chennai agency")?.amount).toBe(92);
  });
  it("3. state-wide agency price when the district has none", () => {
    expect(resolveProductPrice(priceRows, "item-1", "Tamil Nadu", "Tiruppur", "Coimbatore agency")?.amount).toBe(95);
  });
  it("4. newest state-wide all-agencies price last", () => {
    expect(resolveProductPrice(priceRows, "item-1", "Tamil Nadu", "Tiruppur", "Chennai agency")?.amount).toBe(105);
  });
  it("never uses another state's price", () => {
    expect(resolveProductPrice(priceRows, "item-1", "Kerala", "Kochi", "Coimbatore agency")).toBeUndefined();
  });
  it("does not guess from another agency's price", () => {
    const only = [row("x", "All districts", "Chennai agency", 80)];
    expect(resolveProductPrice(only, "item-1", "Tamil Nadu", "Coimbatore", "Coimbatore agency")).toBeUndefined();
  });
});

describe("findDuplicatePrice", () => {
  it("flags the same product, state, district and agency", () => {
    const draft = { productId: "item-1", state: "tamil nadu", district: "coimbatore", agency: "Coimbatore agency", amount: 1, gstRate: 0 };
    expect(findDuplicatePrice(priceRows, draft)?.id).toBe("district-agency");
  });
  it("ignores the record being edited", () => {
    const { id, ...rest } = priceRows[4]!;
    expect(findDuplicatePrice(priceRows, { ...rest, id })).toBeUndefined();
  });
});
