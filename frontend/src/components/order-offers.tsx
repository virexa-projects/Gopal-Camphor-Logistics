import { useMemo } from "react";
import { ChevronRight, Percent } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  describeDiscount,
  couponDiscount,
  todayIso,
  type Coupon,
} from "@/lib/coupons";
import { formatRupees } from "@/lib/workspace-data";
import { applyOrderRoundOff, formatSignedRupees, splitCgstSgst, type OrderGstSlab } from "@/lib/orders";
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
  title?: string | undefined;
  wrapperClassName?: string | undefined;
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
  title,
  wrapperClassName,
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


  const appliedCouponItem = validCoupons.find(
    (c) =>
      c.code.toUpperCase() === appliedCode.trim().toUpperCase() &&
      subtotal >= c.minOrder &&
      (c.maxOrder == null || subtotal <= c.maxOrder)
  );
  const appliedDiscountAmount = appliedCouponItem ? couponDiscount(appliedCouponItem, subtotal) : 0;
  const featuredOffer = appliedCouponItem
    ? { coupon: appliedCouponItem, savings: appliedDiscountAmount }
    : eligibleCoupons[0] || null;

  if (!validCoupons.length && !note) return null;

  const content = (
    <div className="space-y-3">
      {/* Optional Note Banner */}
      {note && (
        <p role="status" className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
          {note}
        </p>
      )}

      {/* Coupon Strip with sleek neutral grey background */}
      {validCoupons.length > 0 && (
      <div
        className={`rounded-xl border p-2.5 sm:p-3.5 shadow-2xs transition-all ${
          appliedCouponItem
            ? "border-border bg-muted/70 dark:bg-muted/40"
            : "border-border/80 bg-muted/40 dark:bg-muted/20 hover:border-border"
        }`}
      >
        <div className="flex items-center justify-between gap-2 sm:gap-3">
          {/* Left: Percent Icon + Savings Text + "View all coupons >" link */}
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
            <span
              className={`grid size-7.5 sm:size-8.5 shrink-0 place-items-center rounded-full border ${
                appliedCouponItem
                  ? "border-border bg-background text-foreground shadow-2xs"
                  : "border-border bg-muted text-muted-foreground"
              }`}
            >
              <Percent className="size-3.5 sm:size-4 stroke-[2.5]" />
            </span>

            <div className="min-w-0 flex-1 pr-1">
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-snug">
                <span className="text-xs sm:text-sm font-bold text-foreground">
                  {featuredOffer && featuredOffer.savings > 0
                    ? `Save ${formatRupees(featuredOffer.savings)}`
                    : featuredOffer
                    ? describeDiscount(featuredOffer.coupon)
                    : "Available coupons"}
                </span>
                {featuredOffer && (
                  <span className="rounded bg-background px-1.5 py-0.5 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-foreground border border-border/80 shadow-2xs">
                    {featuredOffer.coupon.code}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={onViewAllCoupons}
                className="mt-0.5 inline-flex items-center gap-0.5 text-[11px] sm:text-xs font-semibold text-primary hover:underline cursor-pointer"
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
      )}
    </div>
  );

  if (!wrapperClassName && !title) return content;

  return (
    <div className={wrapperClassName}>
      {title && (
        <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {title}
        </h3>
      )}
      {content}
    </div>
  );
}

export interface PriceBreakdownProps {
  subtotal: number;
  gst: number;
  gstSlabs?: OrderGstSlab[] | undefined;
  roundOff?: number | undefined;
  total: number;
  discount?: number;
  code?: string | undefined;
  camphorDiscount?: number | undefined;
  camphorDiscountRate?: number | undefined;
  otherDiscount?: number | undefined;
  otherDiscountRate?: number | undefined;
  couponDiscount?: number | undefined;
}

/**
 * Reusable Order Price Breakdown Component (Rule 3).
 * Renders an itemized summary of subtotal, camphor discount, other product discount, coupon discount, GST, and grand total.
 */
export function PriceBreakdown({
  subtotal,
  gst,
  gstSlabs,
  roundOff,
  total,
  discount = 0,
  code,
  camphorDiscount = 0,
  camphorDiscountRate = 0,
  otherDiscount = 0,
  otherDiscountRate = 0,
  couponDiscount = 0,
}: PriceBreakdownProps) {
  const hasStoreDiscounts =
    camphorDiscountRate > 0 || otherDiscountRate > 0 || camphorDiscount > 0 || otherDiscount > 0;
  const effectiveCouponDiscount =
    couponDiscount > 0
      ? couponDiscount
      : !hasStoreDiscounts && Boolean(code)
      ? discount
      : 0;
  const totalSavings =
    discount > 0 ? discount : camphorDiscount + otherDiscount + effectiveCouponDiscount;
  const { cgst, sgst } = splitCgstSgst(gst);
  const taxableSubtotal = Math.max(0, subtotal - totalSavings);
  const resolvedRoundOff = roundOff ?? applyOrderRoundOff(taxableSubtotal + gst).roundOff;

  return (
    <div className="space-y-2 text-xs">
      <div className="flex items-center justify-between text-muted-foreground">
        <span>Subtotal</span>
        <span className="tabular-nums font-medium">{formatRupees(subtotal)}</span>
      </div>

      <div className="flex items-center justify-between font-semibold text-emerald-600 dark:text-emerald-400">
        <span>Camphor discount {camphorDiscountRate > 0 ? `(${camphorDiscountRate}%)` : ""}</span>
        <span className="tabular-nums">
          {camphorDiscount > 0 ? `−${formatRupees(camphorDiscount)}` : "₹0.00"}
        </span>
      </div>

      <div className="flex items-center justify-between font-semibold text-emerald-600 dark:text-emerald-400">
        <span>Other product discount {otherDiscountRate > 0 ? `(${otherDiscountRate}%)` : ""}</span>
        <span className="tabular-nums">
          {otherDiscount > 0 ? `−${formatRupees(otherDiscount)}` : "₹0.00"}
        </span>
      </div>

      <div className="flex items-center justify-between font-semibold text-emerald-600 dark:text-emerald-400">
        <span>Coupon discount {code ? `(${code})` : ""}</span>
        <span className="tabular-nums">
          {effectiveCouponDiscount > 0 ? `−${formatRupees(effectiveCouponDiscount)}` : "₹0.00"}
        </span>
      </div>

      {totalSavings > 0 && (
        <div className="flex items-center justify-between text-muted-foreground border-t border-dashed border-border/70 pt-1.5">
          <span>Taxable subtotal</span>
          <span className="tabular-nums font-medium">
            {formatRupees(Math.max(0, subtotal - totalSavings))}
          </span>
        </div>
      )}

      {gstSlabs && gstSlabs.length > 0 ? (
        gstSlabs.map((slab) => (
          <div key={slab.gstRate} className="space-y-2">
            <div className="flex items-center justify-between text-muted-foreground">
              <span>{slab.gstRate}% CGST ({slab.cgstRate}%)</span>
              <span className="tabular-nums font-medium">{formatRupees(slab.cgstAmount)}</span>
            </div>
            <div className="flex items-center justify-between text-muted-foreground">
              <span>{slab.gstRate}% SGST ({slab.sgstRate}%)</span>
              <span className="tabular-nums font-medium">{formatRupees(slab.sgstAmount)}</span>
            </div>
          </div>
        ))
      ) : (
        <>
          <div className="flex items-center justify-between text-muted-foreground">
            <span>CGST</span>
            <span className="tabular-nums font-medium">{formatRupees(cgst)}</span>
          </div>

          <div className="flex items-center justify-between text-muted-foreground">
            <span>SGST</span>
            <span className="tabular-nums font-medium">{formatRupees(sgst)}</span>
          </div>
        </>
      )}

      <div className="flex items-center justify-between text-muted-foreground">
        <span>Round off</span>
        <span className="tabular-nums font-medium">{formatSignedRupees(resolvedRoundOff)}</span>
      </div>

      <div className="mt-3 flex items-end justify-between border-t border-border pt-3">
        <div>
          <span className="text-sm font-semibold">Order total</span>
          {totalSavings > 0 && (
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
              Total savings: {formatRupees(totalSavings)}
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
