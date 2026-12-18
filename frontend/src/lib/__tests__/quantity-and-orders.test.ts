import { describe, expect, it } from "vitest";
import { parseDecimalQty, roundQty, sanitizeDecimalInput, stepQty } from "../quantity";
import { orderTotals, type Order } from "../orders";
import { couponDiscount, eligibleCoupons, isCouponEligible, type Coupon } from "../coupons";
import { calculateStoreOrderDiscounts } from "../order-whatsapp";
import { clientOrderLineSchema } from "../order-api";
import { resolveApiUrl } from "../config";

describe("single-decimal quantity utilities", () => {
  it("rounds floating-point additions to 1 decimal place cleanly", () => {
    expect(roundQty(0.1 + 0.2)).toBe(0.3);
    expect(roundQty(1.9 + 0.1)).toBe(2);
    expect(roundQty(2.9 + 0.1)).toBe(3);
    expect(roundQty(Number.NaN)).toBe(0);
  });

  it("allows 0.1 increments and blocks more than 1 decimal digit", () => {
    expect(sanitizeDecimalInput("1")).toBe("1");
    expect(sanitizeDecimalInput("1.")).toBe("1.");
    expect(sanitizeDecimalInput("1.1")).toBe("1.1");
    expect(sanitizeDecimalInput("1.9")).toBe("1.9");
    expect(sanitizeDecimalInput("2.1")).toBe("2.1");
    expect(sanitizeDecimalInput("3.0")).toBe("3.0");
    expect(sanitizeDecimalInput("3.11")).toBe("3.1");
    expect(sanitizeDecimalInput("3.111")).toBe("3.1");
    expect(sanitizeDecimalInput("1.2.3")).toBe("1.2");
    expect(sanitizeDecimalInput(".5")).toBe("0.5");
    expect(sanitizeDecimalInput("1.4abc")).toBe("1.4");
  });

  it("parses valid decimal quantities and rejects empty or incomplete input", () => {
    expect(parseDecimalQty("")).toBeNull();
    expect(parseDecimalQty(".")).toBeNull();
    expect(parseDecimalQty("-1")).toBeNull();
    expect(parseDecimalQty("1.5")).toBe(1.5);
    expect(parseDecimalQty("2")).toBe(2);
  });

  it("steps quantities monotonically across integer boundaries within bounds", () => {
    expect(stepQty(1.8, 0.1, 0, 999)).toBe(1.9);
    expect(stepQty(1.9, 0.1, 0, 999)).toBe(2);
    expect(stepQty(2, 0.1, 0, 999)).toBe(2.1);
    expect(stepQty(2.9, 0.1, 0, 999)).toBe(3);
    expect(stepQty(0, -0.1, 0, 999)).toBe(0);
    expect(stepQty(999, 1, 0, 999)).toBe(999);
  });
});

describe("clientOrderLineSchema quantity validation", () => {
  const baseLine = {
    productId: "prod-1",
    name: "Pure Camphor",
    unit: "kg",
    unitPrice: 100,
    gstRate: 5,
  };

  it("accepts 0.1 and single-decimal quantities", () => {
    for (const q of [0.1, 1, 1.1, 1.9, 2, 2.1, 3.0]) {
      const parsed = clientOrderLineSchema.safeParse({ ...baseLine, quantity: q });
      expect(parsed.success).toBe(true);
    }
  });

  it("rejects zero, negative, and multi-decimal quantities", () => {
    for (const q of [0, -1, 0.05, 3.11, 3.111]) {
      const parsed = clientOrderLineSchema.safeParse({ ...baseLine, quantity: q });
      expect(parsed.success).toBe(false);
    }
  });
});

describe("orderTotals and store discount calculations", () => {
  it("computes fractional item totals, GST, and itemized discounts without float drift", () => {
    const order: Order = {
      id: "ord-1",
      number: "GK-0001",
      staffId: "stf-1",
      staffName: "Mohan",
      createdAt: "2026-12-01T10:00:00Z",
      date: "2026-12-01",
      storeId: "str-1",
      storeName: "Sri Stores",
      area: "RS Puram",
      city: "Coimbatore",
      agency: "Wholesale",
      lines: [
        { productId: "p1", name: "Pure Camphor", unit: "kg", quantity: 0.1, unitPrice: 1000, gstRate: 18 },
        { productId: "p2", name: "Dhoop Cones", unit: "box", quantity: 0.2, unitPrice: 500, gstRate: 12 },
      ],
      discount: 25,
      camphorDiscount: 10,
      otherDiscount: 5,
      couponDiscount: 10,
      couponCode: "SAVE10",
    };

    const totals = orderTotals(order);
    expect(totals.items).toBe(0.3);
    expect(totals.subtotal).toBe(200);
    expect(totals.gst).toBe(26.11);
    expect(totals.discount).toBe(25);
    expect(totals.couponDiscount).toBe(10);
    expect(totals.total).toBe(201.11);
  });

  it("calculates GST strictly on discounted subtotal for camphor and mixed category orders", () => {
    const camphorOnly = calculateStoreOrderDiscounts({
      cartDetails: [
        { lineTotal: 35, price: { gstRate: 18 }, product: { category: "Camphor", name: "GOPAL CAMPHOR G0" } },
        { lineTotal: 350, price: { gstRate: 18 }, product: { category: "Camphor", name: "GOPAL CAMPHOR G1" } },
        { lineTotal: 1248, price: { gstRate: 18 }, product: { category: "Camphor", name: "GOPAL CAMPHOR NO.60" } },
      ],
      store: {
        id: "s0",
        name: "AL AMEEN STORE",
        state: "Tamil Nadu",
        city: "Coimbatore",
        area: "RS Puram",
        address: "Main",
        camphorDiscount: 2,
        otherDiscount: 10,
      },
      subtotal: 1633,
      appliedCoupon: null,
      isCouponValid: false,
    });

    expect(camphorOnly.camphorDiscountAmount).toBe(32.66);
    expect(camphorOnly.netSubtotal).toBe(1600.34);
    expect(camphorOnly.gstAfterDiscount).toBe(288.06);
    expect(camphorOnly.finalTotal).toBe(1888.4);

    const mixedBreakdown = calculateStoreOrderDiscounts({
      cartDetails: [
        { lineTotal: 1000, price: { gstRate: 18 }, product: { category: "Camphor", name: "Bhimseni Slab" } },
        { lineTotal: 500, price: { gstRate: 12 }, product: { category: "Agarbatti", name: "Jasmine Sticks" } },
      ],
      store: {
        id: "s1",
        name: "Test Store",
        state: "TN",
        city: "Salem",
        area: "Main",
        address: "1 Main Rd",
        camphorDiscount: 10,
        otherDiscount: 5,
      },
      subtotal: 1500,
      appliedCoupon: { code: "FLAT50", type: "flat", value: 50 },
      isCouponValid: true,
    });

    expect(mixedBreakdown.camphorDiscountAmount).toBe(100);
    expect(mixedBreakdown.otherDiscountAmount).toBe(25);
    expect(mixedBreakdown.couponDiscountAmount).toBe(50);
    expect(mixedBreakdown.totalDiscount).toBe(175);
    expect(mixedBreakdown.netSubtotal).toBe(1325);
    // Remaining coupon discount (50) scales post-store-discount lines (900 + 475 = 1375 -> factor 1325/1375)
    expect(mixedBreakdown.gstAfterDiscount).toBe(211.04);
    expect(mixedBreakdown.finalTotal).toBe(1536.04);
  });
});

describe("coupon eligibility and caps", () => {
  const sampleCoupon: Coupon = {
    id: "c1",
    code: "FEST10",
    title: "10% off above 500",
    minOrder: 500,
    maxOrder: 5000,
    type: "percent",
    value: 10,
    maxDiscount: 250,
    validFrom: "2026-12-01",
    validTill: "2026-12-31",
    agencies: ["Wholesale"],
    active: true,
  };

  it("validates order bounds, date range, and agency match", () => {
    expect(isCouponEligible(sampleCoupon, 1000, "Wholesale", "2026-12-10")).toBe(true);
    expect(isCouponEligible(sampleCoupon, 499, "Wholesale", "2026-12-10")).toBe(false);
    expect(isCouponEligible(sampleCoupon, 5001, "Wholesale", "2026-12-10")).toBe(false);
    expect(isCouponEligible(sampleCoupon, 1000, "Retail", "2026-12-10")).toBe(false);
    expect(isCouponEligible(sampleCoupon, 1000, "Wholesale", "2026-11-30")).toBe(false);
    expect(isCouponEligible(sampleCoupon, 1000, "Wholesale", "2027-01-01")).toBe(false);
  });

  it("caps percentage discounts at maxDiscount and ranks best offers first", () => {
    expect(couponDiscount(sampleCoupon, 4000)).toBe(250);
    expect(couponDiscount(sampleCoupon, 1000)).toBe(100);

    const flatCoupon: Coupon = {
      ...sampleCoupon,
      id: "c2",
      code: "FLAT150",
      type: "flat",
      value: 150,
      maxDiscount: null,
    };
    const ranked = eligibleCoupons([sampleCoupon, flatCoupon], 1000, "Wholesale", "2026-12-10");
    expect(ranked.map((c) => c.code)).toEqual(["FLAT150", "FEST10"]);
  });
});

describe("resolveApiUrl /api base normalization", () => {
  it("prevents double /api/api when VITE_API_URL includes /api", () => {
    expect(resolveApiUrl("/api/orders", "https://marketing.gopalcamphor.in/api")).toBe(
      "https://marketing.gopalcamphor.in/api/orders"
    );
    expect(resolveApiUrl("/api/auth/login", "https://marketing.gopalcamphor.in/api/")).toBe(
      "https://marketing.gopalcamphor.in/api/auth/login"
    );
    expect(resolveApiUrl("/uploads/products/a.webp", "https://marketing.gopalcamphor.in/api")).toBe(
      "https://marketing.gopalcamphor.in/uploads/products/a.webp"
    );
  });

  it("handles domain-only and relative empty API base cleanly", () => {
    expect(resolveApiUrl("/api/orders", "https://marketing.gopalcamphor.in")).toBe(
      "https://marketing.gopalcamphor.in/api/orders"
    );
    expect(resolveApiUrl("/api/orders", "")).toBe("/api/orders");
  });
});

