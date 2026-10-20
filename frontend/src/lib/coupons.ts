export type Coupon = {
  id: string;
  code: string;
  title: string;
  /** Order subtotal (before GST) must be at least this. */
  minOrder: number;
  /** Optional upper end of the range; above it this coupon is not shown. */
  maxOrder?: number | null | undefined;
  type: "percent" | "flat";
  value: number;
  /** Cap for percent discounts. */
  maxDiscount?: number | null | undefined;
  validFrom?: string | undefined; // YYYY-MM-DD
  validTill?: string | undefined;
  /** Empty means all agencies. */
  agencies: string[];
  active: boolean;
};

export function todayIso(date = new Date()) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function isCouponEligible(coupon: Coupon, subtotal: number, agency: string, today = todayIso()) {
  if (!coupon.active || subtotal <= 0) return false;
  if (subtotal < coupon.minOrder) return false;
  if (coupon.maxOrder != null && subtotal > coupon.maxOrder) return false;
  if (coupon.validFrom && today < coupon.validFrom) return false;
  if (coupon.validTill && today > coupon.validTill) return false;
  if (coupon.agencies.length && !coupon.agencies.includes(agency)) return false;
  return true;
}

export function couponDiscount(coupon: Coupon, subtotal: number) {
  const raw = coupon.type === "percent" ? (subtotal * coupon.value) / 100 : coupon.value;
  const capped = coupon.type === "percent" && coupon.maxDiscount ? Math.min(raw, coupon.maxDiscount) : raw;
  return Math.max(0, Math.min(capped, subtotal));
}

/** Only coupons whose range covers this order, best saving first. */
export function eligibleCoupons(coupons: Coupon[], subtotal: number, agency: string, today = todayIso()) {
  return coupons
    .filter((coupon) => isCouponEligible(coupon, subtotal, agency, today))
    .sort((a, b) => couponDiscount(b, subtotal) - couponDiscount(a, subtotal));
}

export function describeDiscount(coupon: Coupon) {
  if (coupon.type === "flat") return `₹${coupon.value.toLocaleString("en-IN")} off`;
  return `${coupon.value}% off${coupon.maxDiscount ? ` (max ₹${coupon.maxDiscount.toLocaleString("en-IN")})` : ""}`;
}

export function describeRange(coupon: Coupon) {
  const min = `₹${coupon.minOrder.toLocaleString("en-IN")}`;
  return coupon.maxOrder != null ? `${min} – ₹${coupon.maxOrder.toLocaleString("en-IN")}` : `${min} and above`;
}
