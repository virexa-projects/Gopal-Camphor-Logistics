/**
 * Mock Offers & Coupons Dataset for Gopal Camphor Logistics (Rule 1, Rule 9)
 * Covers percentage and flat discounts with minOrder thresholds and expiry dates.
 */

export interface MockCoupon {
  code: string;
  title: string;
  minOrder: number;
  maxOrder?: number | null;
  type: "percent" | "flat";
  value: number;
  maxDiscount?: number | null;
  validFrom: string;
  validTill: string;
  agencies: string[];
  active: boolean;
}

export const MOCK_COUPONS: MockCoupon[] = [
  {
    code: "GOPAL10",
    title: "10% off for retail orders above ₹2,000",
    minOrder: 2000,
    maxOrder: 10000,
    type: "percent",
    value: 10,
    maxDiscount: 500,
    validFrom: "2026-01-01",
    validTill: "2026-12-31",
    agencies: [],
    active: true,
  },
  {
    code: "FESTIVE500",
    title: "Flat ₹500 discount for bulk orders above ₹5,000",
    minOrder: 5000,
    maxOrder: null,
    type: "flat",
    value: 500,
    maxDiscount: null,
    validFrom: "2026-01-01",
    validTill: "2026-12-31",
    agencies: [],
    active: true,
  },
  {
    code: "POOJA5",
    title: "5% off on temple pooja supplies above ₹1,000",
    minOrder: 1000,
    maxOrder: 5000,
    type: "percent",
    value: 5,
    maxDiscount: 200,
    validFrom: "2026-01-01",
    validTill: "2026-12-31",
    agencies: [],
    active: true,
  },
  {
    code: "WELCOME100",
    title: "Flat ₹100 welcome savings on initial orders above ₹800",
    minOrder: 800,
    maxOrder: null,
    type: "flat",
    value: 100,
    maxDiscount: null,
    validFrom: "2026-01-01",
    validTill: "2026-12-31",
    agencies: [],
    active: true,
  },
  {
    code: "BULK1000",
    title: "Flat ₹1,000 discount on wholesale orders above ₹15,000",
    minOrder: 15000,
    maxOrder: null,
    type: "flat",
    value: 1000,
    maxDiscount: null,
    validFrom: "2026-01-01",
    validTill: "2026-12-31",
    agencies: [],
    active: true,
  },
  {
    code: "MEGA2000",
    title: "Flat ₹2,000 festival bonus on bulk orders above ₹25,000",
    minOrder: 25000,
    maxOrder: null,
    type: "flat",
    value: 2000,
    maxDiscount: null,
    validFrom: "2026-01-01",
    validTill: "2026-12-31",
    agencies: [],
    active: true,
  },
];

