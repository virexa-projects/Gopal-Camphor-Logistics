import { describe, expect, it } from "vitest";
import { filterOrders, ordersToCsv, nextOrderNumber, orderTotals, type Order } from "@/lib/orders";

const o = (n: string, date: string, storeName: string, city: string, product: string): Order => ({
  id: n, number: n, staffId: "s", staffName: "R", createdAt: date, date, storeId: "x", storeName, area: "A", city, agency: "All agencies",
  lines: [{ productId: "p", name: product, unit: "1 box", quantity: 2, unitPrice: 100, gstRate: 18 }], discount: 0,
});
const list = [o("GK-0001", "2026-10-01", "DMart", "Coimbatore", "Camphor tablets"), o("GK-0002", "2026-10-10", "Reliance", "Chennai", "Agarbatti")];

describe("orders", () => {
  it("numbers continue from the highest", () => {
    expect(nextOrderNumber([])).toBe("GK-0001");
    expect(nextOrderNumber(list)).toBe("GK-0003");
  });
  it("filters by inclusive date range", () => expect(filterOrders(list, { from: "2026-10-01", to: "2026-10-01" }).map((x) => x.number)).toEqual(["GK-0001"]));
  it("filters by store and city", () => {
    expect(filterOrders(list, { store: "Reliance" }).map((x) => x.number)).toEqual(["GK-0002"]);
    expect(filterOrders(list, { city: "Coimbatore" }).map((x) => x.number)).toEqual(["GK-0001"]);
  });
  it("searches product names", () => expect(filterOrders(list, { query: "camphor" }).map((x) => x.number)).toEqual(["GK-0001"]));
  it("discount comes off before GST", () => {
    const t = orderTotals({ lines: list[0]!.lines, discount: 50 });
    expect(t.subtotal).toBe(200);
    expect(t.gst).toBeCloseTo(27);
    expect(t.total).toBeCloseTo(177);
  });
  it("filters by staff", () => expect(filterOrders([{ ...list[0]!, staffId: "a" }, list[1]!], { staffId: "a" }).map((x) => x.number)).toEqual(["GK-0001"]));
  it("csv has one row per product line and escapes commas/quotes", () => {
    const two = { ...list[0]!, remark: 'Deliver "fast", please', lines: [...list[0]!.lines, { ...list[0]!.lines[0]!, name: "Dhoop" }] };
    const lines = ordersToCsv([two]).split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain('"Deliver ""fast"", please"');
  });
});
