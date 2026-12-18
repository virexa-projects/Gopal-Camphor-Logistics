import { describe, expect, it } from "vitest";
import { parseDecimalQty, roundQty, sanitizeDecimalInput, stepQty } from "../quantity";
import { applyOrderRoundOff, computeOrderGstSlabs, computeOrderLineBreakdowns, formatSignedRupees, orderTotals, orderWhatsappText, resolveOrderDiscountRates, splitCgstSgst, type Order } from "../orders";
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
    // Tally-style: CGST and SGST are each computed at half the slab rate and are always equal.
    // 18% slab: 85.1351 × 9% = 7.66 each; 12% slab: 89.8649 × 6% = 5.39 each → GST 26.10
    expect(totals.gst).toBe(26.1);
    expect(totals.cgst).toBe(13.05);
    expect(totals.sgst).toBe(13.05);
    expect(totals.discount).toBe(25);
    expect(totals.couponDiscount).toBe(10);
    expect(totals.roundOff).toBe(-0.1);
    expect(totals.total).toBe(201);

    const breakdowns = computeOrderLineBreakdowns(order.lines, {
      camphorDiscount: order.camphorDiscount,
      otherDiscount: order.otherDiscount,
      totalDiscount: totals.discount,
    });
    expect(breakdowns).toHaveLength(2);
    expect(breakdowns[0]?.discount).toBeGreaterThan(0);
    expect(breakdowns[0]?.discountRate).toBeGreaterThan(0);
    expect(splitCgstSgst(totals.gst)).toEqual({ cgst: 13.05, sgst: 13.05 });

    const waText = orderWhatsappText(order);
    expect(waText).toContain("12% CGST (6%):");
    expect(waText).toContain("12% SGST (6%):");
    expect(waText).toContain("18% CGST (9%):");
    expect(waText).toContain("18% SGST (9%):");
    expect(waText).not.toContain("\nGST Tax:");

    // Mixed 5% + 12% + 18% dynamic slab reconciliation
    const multiSlabs = computeOrderGstSlabs(
      [
        { name: "Sarvaa Pooja Powder", category: "Pooja", lineTotal: 343, gstRate: 5 },
        { name: "Special Dhoop", category: "Agarbatti", lineTotal: 100, gstRate: 12 },
        { name: "GOPAL CAMPHOR", category: "Camphor", lineTotal: 160.44, gstRate: 18 },
      ],
      { camphorDiscount: 3.21, otherDiscount: 44.3, totalDiscount: 47.51 }
    );
    expect(multiSlabs.map((s) => s.gstRate)).toEqual([5, 12, 18]);
    expect(multiSlabs[0]).toMatchObject({ cgstRate: 2.5, sgstRate: 2.5 });
    expect(multiSlabs[1]).toMatchObject({ cgstRate: 6, sgstRate: 6 });
    expect(multiSlabs[2]).toMatchObject({ cgstRate: 9, sgstRate: 9 });
    // CGST and SGST amounts must always be equal (no 1-paisa split mismatch)
    for (const slab of multiSlabs) {
      expect(slab.cgstAmount).toBe(slab.sgstAmount);
      expect(slab.totalGst).toBe(Math.round(slab.cgstAmount * 2 * 100) / 100);
    }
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
    expect(camphorOnly.cgstAfterDiscount).toBe(144.03);
    expect(camphorOnly.sgstAfterDiscount).toBe(144.03);
    expect(camphorOnly.roundOff).toBe(-0.4);
    expect(camphorOnly.finalTotal).toBe(1888);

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
    // 18%: 867.2727 × 9% = 78.05 ×2 = 156.10; 12%: 457.7273 × 6% = 27.46 ×2 = 54.92 → 211.02
    expect(mixedBreakdown.gstAfterDiscount).toBe(211.02);
    expect(mixedBreakdown.roundOff).toBe(-0.02);
    expect(mixedBreakdown.finalTotal).toBe(1536);
  });

  it("rounds final order total to nearest rupee with signed round-off adjustment (509.67 -> 510, +0.33)", () => {
    expect(applyOrderRoundOff(509.67)).toEqual({ exactTotal: 509.67, roundOff: 0.33, total: 510 });
    expect(applyOrderRoundOff(509.25)).toEqual({ exactTotal: 509.25, roundOff: -0.25, total: 509 });
    expect(applyOrderRoundOff(509.5)).toEqual({ exactTotal: 509.5, roundOff: 0.5, total: 510 });
    expect(applyOrderRoundOff(510)).toEqual({ exactTotal: 510, roundOff: 0, total: 510 });
    expect(formatSignedRupees(0.33)).toBe("+₹0.33");
    expect(formatSignedRupees(-0.25)).toBe("−₹0.25");
    expect(formatSignedRupees(-0.25, true)).toBe("-₹0.25");

    const mixedOrder: Order = {
      id: "ord-510",
      number: "GK-0010",
      staffId: "staff-1",
      staffName: "Field Marketing",
      createdAt: "2026-12-18T11:29:00.000Z",
      date: "2026-12-18",
      storeId: "s-1",
      storeName: "Sample Store",
      area: "RS Puram",
      city: "Coimbatore",
      agency: "Store",
      discount: 37.51,
      camphorDiscount: 3.21,
      otherDiscount: 34.3,
      lines: [
        { productId: "p1", name: "Sarvaa Pooja Powder 10 Gr", unit: "Pouch", quantity: 1, unitPrice: 60, gstRate: 5 },
        { productId: "p2", name: "Sarvaa Pooja Powder 50 Gr", unit: "Pouch", quantity: 1, unitPrice: 283, gstRate: 5 },
        { productId: "p3", name: "GOPAL CAMPHOR G0", unit: "Box", quantity: 1, unitPrice: 35, gstRate: 18 },
        { productId: "p4", name: "GOPAL CAMPHOR G1", unit: "Box", quantity: 2, unitPrice: 62.72, gstRate: 18 },
      ],
    };

    const t = orderTotals(mixedOrder);
    expect(t.subtotal).toBe(503.44);
    expect(t.gst).toBe(43.74);
    expect(t.roundOff).toBe(0.33);
    expect(t.total).toBe(510);

    const waText = orderWhatsappText(mixedOrder);
    expect(waText).toContain("Round Off: +₹0.33");
    expect(waText).toContain("*TOTAL AMOUNT: ₹510.00*");
  });

  it("updates store discounts dynamically for 9%, 7%, and 6% rates while preserving historical order rate labels", () => {
    for (const rate of [9, 7, 6]) {
      const updated = calculateStoreOrderDiscounts({
        cartDetails: [
          { lineTotal: 1000, price: { gstRate: 5 }, product: { category: "Pooja Powder", name: "Sarvaa Pooja Powder" } },
        ],
        store: {
          id: "s-custom",
          name: "Custom Rate Store",
          state: "Tamil Nadu",
          city: "Coimbatore",
          area: "RS Puram",
          address: "Main",
          camphorDiscount: 2,
          otherDiscount: rate,
        },
        subtotal: 1000,
        appliedCoupon: null,
        isCouponValid: false,
      });

      expect(updated.otherDiscountRate).toBe(rate);
      expect(updated.otherDiscountAmount).toBe(rate * 10);
      expect(updated.netSubtotal).toBe(1000 - rate * 10);
    }

    const olderOrder: Order = {
      id: "ord-hist",
      number: "GK-0050",
      staffId: "staff-1",
      staffName: "Murugan",
      createdAt: "2026-12-18T10:00:00.000Z",
      date: "2026-12-18",
      storeId: "s-custom",
      storeName: "Custom Rate Store",
      area: "RS Puram",
      city: "Coimbatore",
      agency: "Store",
      discount: 100,
      camphorDiscount: 0,
      otherDiscount: 100,
      lines: [
        {
          productId: "p-powder",
          name: "Sarvaa Pooja Powder",
          unit: "Jar",
          quantity: 1,
          unitPrice: 1000,
          gstRate: 5,
        },
      ],
    };

    const editedStoreNowAt6 = { camphorDiscount: 2, otherDiscount: 6 };
    expect(resolveOrderDiscountRates(olderOrder, editedStoreNowAt6)).toEqual({
      camphorDiscountRate: 2,
      otherDiscountRate: 10,
    });
    const waText = orderWhatsappText(olderOrder, editedStoreNowAt6);
    expect(waText).toContain("Other Product Discount (10%): -₹100.00");
    expect(waText).not.toContain("Other Product Discount (6%)");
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

