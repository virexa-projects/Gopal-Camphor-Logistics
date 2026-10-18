import { describe, expect, it } from "vitest";
import { couponDiscount, eligibleCoupons, isCouponEligible, type Coupon } from "@/lib/coupons";

const base: Coupon = { id: "a", code: "BULK60", title: "Bulk", minOrder: 60000, maxOrder: 99999, type: "percent", value: 5, maxDiscount: 4000, agencies: [], active: true };
const big: Coupon = { ...base, id: "b", code: "BIG100", minOrder: 100000, maxOrder: null, type: "flat", value: 6000, maxDiscount: null };

describe("coupons", () => {
  it("hidden below the minimum, shown at it", () => {
    expect(isCouponEligible(base, 59999, "X", "2026-10-17")).toBe(false);
    expect(isCouponEligible(base, 60000, "X", "2026-10-17")).toBe(true);
  });
  it("each range shows its own coupon", () => {
    expect(eligibleCoupons([base, big], 70000, "X", "2026-10-17").map((c) => c.code)).toEqual(["BULK60"]);
    expect(eligibleCoupons([base, big], 120000, "X", "2026-10-17").map((c) => c.code)).toEqual(["BIG100"]);
  });
  it("caps percent discounts and applies flat amounts", () => {
    expect(couponDiscount(base, 60000)).toBe(3000);
    expect(couponDiscount(base, 99000)).toBe(4000);
    expect(couponDiscount(big, 120000)).toBe(6000);
  });
  it("respects inactive, dates and agency", () => {
    expect(isCouponEligible({ ...base, active: false }, 70000, "X", "2026-10-17")).toBe(false);
    expect(isCouponEligible({ ...base, validTill: "2026-10-16" }, 70000, "X", "2026-10-17")).toBe(false);
    expect(isCouponEligible({ ...base, agencies: ["Chennai agency"] }, 70000, "Coimbatore agency", "2026-10-17")).toBe(false);
  });
});
