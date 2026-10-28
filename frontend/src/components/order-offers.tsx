import { useMemo, useEffect, useRef } from "react";
import { ChevronRight, Percent } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  describeDiscount,
  couponDiscount,
  todayIso,
  type Coupon,
} from "@/lib/coupons";
import { formatRupees } from "@/lib/workspace-data";
import { toast } from "sonner";

export interface OffersCardProps {
  offers: Coupon[];
  allCoupons?: Coupon[] | undefined;
  subtotal: number;
  appliedCode: string;
  note: string;
  onApply: (code: string) => void;
  agency?: string | undefined;
  onViewAllCoupons?: (() => void) | undefined;
}

/**
 * Zomato-inspired Checkout Coupon Banner (Rule 1, Rule 2, Rule 3, Rule 4, Rule 6).
 * Matches Screenshot 2:
 * ( % ) Save ₹200 with 'GETOFF200ON829'            [ APPLY ]
 *       View all coupons ›
 */
export function OffersCard({
  offers,
  allCoupons,
  subtotal,
  appliedCode,
  note,
  onApply,
  agency,
  onViewAllCoupons,
}: OffersCardProps) {
  const couponsPool = allCoupons && allCoupons.length > 0 ? allCoupons : offers;
  const today = todayIso();

  // Valid coupons for current agency and active date window
  const validCoupons = useMemo(() => {
    return couponsPool.filter((c) => {
      if (!c.active) return false;
      if (c.validFrom && today < c.validFrom) return false;
      if (c.validTill && today > c.validTill) return false;
      if (agency && c.agencies && c.agencies.length > 0 && !c.agencies.includes(agency)) return false;
      return true;
    });
  }, [couponsPool, agency, today]);

  // Eligible coupons sorted by highest savings
  const eligibleCoupons = useMemo(() => {
    return validCoupons
      .filter((c) => subtotal >= c.minOrder && (c.maxOrder == null || subtotal <= c.maxOrder))
      .map((c) => ({
        coupon: c,
        savings: couponDiscount(c, subtotal),
      }))
      .sort((a, b) => b.savings - a.savings);
  }, [validCoupons, subtotal]);

  // Auto-apply best available coupon on initial mount if none applied
  const hasAutoAppliedRef = useRef(false);
  useEffect(() => {
    if (!appliedCode && eligibleCoupons.length > 0 && !hasAutoAppliedRef.current) {
      hasAutoAppliedRef.current = true;
      const firstEligible = eligibleCoupons[0];
      if (firstEligible) {
        onApply(firstEligible.coupon.code);
      }
    }
  }, [appliedCode, eligibleCoupons, onApply]);

  const appliedCouponItem = couponsPool.find(
    (c) => c.code.toUpperCase() === appliedCode.trim().toUpperCase()
  );
  const appliedDiscountAmount = appliedCouponItem ? couponDiscount(appliedCouponItem, subtotal) : 0;
  const featuredOffer = appliedCouponItem
    ? { coupon: appliedCouponItem, savings: appliedDiscountAmount }
    : eligibleCoupons[0] || null;

  if (!couponsPool.length && !note) return null;

  return (
    <div className="mb-5 space-y-3">
      {/* Optional Note Banner */}
      {note && (
        <p role="status" className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
          {note}
        </p>
      )}

      {/* Zomato Checkout Strip (Fully responsive across 320px xs to xl) */}
      <div
        className={`rounded-2xl border p-2.5 sm:p-3.5 shadow-2xs transition-all ${
          appliedCouponItem
            ? "border-emerald-500/40 bg-emerald-500/[0.04] dark:bg-emerald-500/[0.08]"
            : "border-border/80 bg-card hover:border-primary/40"
        }`}
      >
        <div className="flex items-center justify-between gap-2 sm:gap-3">
          {/* Left: Starburst / Percent Icon + Savings Text + "View all coupons >" link */}
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
            <span
              className={`grid size-7.5 sm:size-8.5 shrink-0 place-items-center rounded-full border ${
                appliedCouponItem
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                  : "border-blue-600/20 bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400"
              }`}
            >
              <Percent className="size-3.5 sm:size-4 stroke-[2.5]" />
            </span>

            <div className="min-w-0 flex-1 pr-1">
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-snug">
                <span className="text-xs sm:text-sm font-bold text-foreground whitespace-nowrap">
                  {featuredOffer && featuredOffer.savings > 0
                    ? `Save ${formatRupees(featuredOffer.savings)}`
                    : featuredOffer
                    ? describeDiscount(featuredOffer.coupon)
                    : "Available coupons"}
                </span>
                {featuredOffer && (
                  <span className="rounded bg-muted/80 px-1.5 py-0.5 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-muted-foreground border border-border/70 whitespace-nowrap">
                    {featuredOffer.coupon.code}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={onViewAllCoupons}
                className="mt-0.5 inline-flex items-center gap-0.5 text-[11px] sm:text-xs font-semibold text-primary hover:underline cursor-pointer whitespace-nowrap"
              >
                <span>View all coupons</span>
                <ChevronRight className="size-3 shrink-0" />
              </button>
            </div>
          </div>

          {/* Right Action Button: Compact & responsive across 320px to desktop */}
          <div className="shrink-0">
            {appliedCouponItem ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  onApply("");
                  toast.info("Coupon removed");
                }}
                className="h-7.5 sm:h-8 px-2.5 sm:px-3 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-destructive border-destructive/40 hover:bg-destructive/10 rounded-lg cursor-pointer whitespace-nowrap"
              >
                REMOVE
              </Button>
            ) : featuredOffer ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  onApply(featuredOffer.coupon.code);
                  toast.success(`Coupon "${featuredOffer.coupon.code}" applied!`);
                }}
                className="h-7.5 sm:h-8 px-2.5 sm:px-3 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-primary border-primary/40 hover:bg-primary/10 rounded-lg cursor-pointer whitespace-nowrap"
              >
                APPLY
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onViewAllCoupons}
                className="h-7.5 sm:h-8 px-2.5 sm:px-3 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-primary border-primary/40 hover:bg-primary/10 rounded-lg cursor-pointer whitespace-nowrap"
              >
                VIEW
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export interface PriceBreakdownProps {
  subtotal: number;
  gst: number;
  total: number;
  discount?: number;
  code?: string | undefined;
}

/**
 * Reusable Order Price Breakdown Component (Rule 3).
 */
export function PriceBreakdown({
  subtotal,
  gst,
  total,
  discount = 0,
  code,
}: PriceBreakdownProps) {
  return (
    <div className="space-y-2 text-xs">
      <div className="flex items-center justify-between text-muted-foreground">
        <span>Subtotal</span>
        <span className="tabular-nums font-medium">{formatRupees(subtotal)}</span>
      </div>
      {discount > 0 && (
        <div className="flex items-center justify-between font-semibold text-emerald-600 dark:text-emerald-400">
          <span>Coupon discount {code ? `(${code})` : ""}</span>
          <span className="tabular-nums">−{formatRupees(discount)}</span>
        </div>
      )}
      <div className="flex items-center justify-between text-muted-foreground">
        <span>GST tax {discount > 0 ? "(after discount)" : ""}</span>
        <span className="tabular-nums font-medium">{formatRupees(gst)}</span>
      </div>
      <div className="mt-3 flex items-end justify-between border-t border-border pt-3">
        <div>
          <span className="text-sm font-semibold">Order total</span>
          {discount > 0 && (
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
              Saved {formatRupees(discount)} with {code}
            </p>
          )}
        </div>
        <span className="font-display text-xl font-bold tabular-nums text-foreground">
          {formatRupees(total)}
        </span>
      </div>
    </div>
  );
}
