import { useState, useMemo, useEffect, useRef } from "react";
import { Check, CheckCircle2, ChevronDown, ChevronUp, Lock, Sparkles, Tag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  describeDiscount,
  describeRange,
  couponDiscount,
  todayIso,
  type Coupon,
} from "@/lib/coupons";
import { formatRupees } from "@/lib/workspace-data";

export interface OffersCardProps {
  offers: Coupon[];
  allCoupons?: Coupon[] | undefined;
  subtotal: number;
  appliedCode: string;
  note: string;
  onApply: (code: string) => void;
  agency?: string | undefined;
}

/**
 * Reusable Offers and Coupons Component (Rule 1, Rule 3).
 * Renders rule-based coupon suggestions ordered by savings, 1-click apply tokens,
 * auto-fill coupon code synchronization, order threshold unlock progress, and manual promo code input.
 */
export function OffersCard({
  offers,
  allCoupons,
  subtotal,
  appliedCode,
  note,
  onApply,
  agency,
}: OffersCardProps) {
  const [promoInput, setPromoInput] = useState(appliedCode || "");
  const [promoError, setPromoError] = useState("");
  const [showAll, setShowAll] = useState(false);

  // Keep manual promoInput in sync whenever appliedCode changes (Auto-fill coupon code)
  useEffect(() => {
    setPromoInput(appliedCode || "");
  }, [appliedCode]);

  const couponsPool = (allCoupons && allCoupons.length > 0) ? allCoupons : offers;
  const today = todayIso();

  // Valid coupons for current agency and active date window (Rule 1, Rule 3)
  const validCoupons = useMemo(() => {
    return couponsPool.filter((c) => {
      if (!c.active) return false;
      if (c.validFrom && today < c.validFrom) return false;
      if (c.validTill && today > c.validTill) return false;
      if (agency && c.agencies && c.agencies.length > 0 && !c.agencies.includes(agency)) return false;
      return true;
    });
  }, [couponsPool, agency, today]);

  // Eligible coupons: Current order subtotal meets minOrder and <= maxOrder (sorted by highest saving)
  const eligibleCoupons = useMemo(() => {
    return validCoupons
      .filter((c) => subtotal >= c.minOrder && (c.maxOrder == null || subtotal <= c.maxOrder))
      .map((c) => ({
        coupon: c,
        savings: couponDiscount(c, subtotal),
      }))
      .sort((a, b) => b.savings - a.savings);
  }, [validCoupons, subtotal]);

  // Auto-apply the best available coupon on initial mount if none is applied yet (Auto-fill best offer)
  const hasAutoAppliedRef = useRef(false);
  useEffect(() => {
    if (!appliedCode && eligibleCoupons.length > 0 && !hasAutoAppliedRef.current) {
      hasAutoAppliedRef.current = true;
      const firstEligible = eligibleCoupons[0];
      if (firstEligible) {
        onApply(firstEligible.coupon.code);
        setPromoInput(firstEligible.coupon.code);
      }
    }
  }, [appliedCode, eligibleCoupons, onApply]);

  // Locked coupons: Subtotal is below minOrder (sorted by smallest shortfall to unlock)
  const lockedCoupons = useMemo(() => {
    return validCoupons
      .filter((c) => subtotal < c.minOrder)
      .map((c) => ({
        coupon: c,
        shortfall: c.minOrder - subtotal,
      }))
      .sort((a, b) => a.shortfall - b.shortfall);
  }, [validCoupons, subtotal]);

  // Exceeded coupons: Order exceeds maxOrder limit
  const exceededCoupons = useMemo(() => {
    return validCoupons.filter((c) => c.maxOrder != null && subtotal > c.maxOrder);
  }, [validCoupons, subtotal]);

  const totalOffersCount = eligibleCoupons.length + lockedCoupons.length;
  const hasMoreOffers = totalOffersCount > 3;

  // Decide how many items to display
  const displayedEligible = showAll ? eligibleCoupons : eligibleCoupons.slice(0, 3);
  const remainingSlots = Math.max(0, 3 - displayedEligible.length);
  const displayedLocked = showAll ? lockedCoupons : lockedCoupons.slice(0, remainingSlots);

  // Handle clicking a coupon suggestion: auto-fills into input and applies/toggles
  const handleSelectCoupon = (code: string) => {
    if (appliedCode.toUpperCase() === code.toUpperCase()) {
      onApply("");
      setPromoInput("");
    } else {
      onApply(code);
      setPromoInput(code);
    }
    setPromoError("");
  };

  const handleManualApply = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = promoInput.trim().toUpperCase();
    if (!trimmed) return;
    const match = couponsPool.find((c) => c.code.toUpperCase() === trimmed);
    if (!match) {
      setPromoError(`Coupon "${trimmed}" not found or inactive`);
      return;
    }
    if (subtotal < match.minOrder) {
      setPromoError(
        `Code ${trimmed} requires min order of ${formatRupees(match.minOrder)} (Current: ${formatRupees(subtotal)}). Add ${formatRupees(match.minOrder - subtotal)} more.`
      );
      return;
    }
    if (match.maxOrder != null && subtotal > match.maxOrder) {
      setPromoError(
        `Code ${trimmed} is valid only for orders up to ${formatRupees(match.maxOrder)} (Current: ${formatRupees(subtotal)}).`
      );
      return;
    }
    setPromoError("");
    onApply(match.code);
    setPromoInput(match.code);
  };

  const appliedCouponItem = couponsPool.find(
    (c) => c.code.toUpperCase() === appliedCode.trim().toUpperCase()
  );
  const appliedDiscountAmount = appliedCouponItem ? couponDiscount(appliedCouponItem, subtotal) : 0;

  const isCurrentInputApplied =
    Boolean(appliedCode) &&
    promoInput.trim().toUpperCase() === appliedCode.trim().toUpperCase();

  if (!couponsPool.length && !note) return null;

  return (
    <div className="mb-5 space-y-3.5">
      {/* Header with Title and Active Badge */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Tag className="size-3.5 text-primary" />
          <span className="text-xs font-semibold uppercase tracking-[0.08em] text-foreground">
            Offers &amp; Coupons
          </span>
          {eligibleCoupons.length > 0 && (
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
              {eligibleCoupons.length} available
            </span>
          )}
        </div>
        {eligibleCoupons.length > 0 && (
          <span className="text-[11px] text-muted-foreground font-medium hidden sm:inline">
            Tap to apply
          </span>
        )}
      </div>

      {/* Applied Coupon Info Box */}
      {appliedCouponItem && (
        <div className="flex items-center justify-between rounded-lg border border-dashed border-emerald-500/50 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-foreground">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                Coupon <span className="font-mono font-bold">{appliedCouponItem.code}</span> applied!
              </p>
              <p className="text-[11px] text-muted-foreground">
                {appliedDiscountAmount > 0
                  ? `Saved ${formatRupees(appliedDiscountAmount)} on this order`
                  : describeDiscount(appliedCouponItem)}
              </p>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              onApply("");
              setPromoInput("");
            }}
            className="h-7 px-2 text-xs font-semibold text-muted-foreground hover:text-destructive cursor-pointer shrink-0"
          >
            Remove
          </Button>
        </div>
      )}

      {/* Note Banner if present */}
      {note && (
        <p role="status" className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
          {note}
        </p>
      )}

      {/* 1-by-1 Coupon Suggestions List (Rule 1 & Rule 3) */}
      {validCoupons.length > 0 && (
        <div className="space-y-2">
          {/* Eligible Coupons */}
          {displayedEligible.map(({ coupon, savings }) => {
            const isApplied = appliedCode.toUpperCase() === coupon.code.toUpperCase();
            return (
              <div
                key={coupon.id || coupon.code}
                onClick={() => handleSelectCoupon(coupon.code)}
                className={`group relative flex flex-col gap-2 rounded-lg border p-3 transition-all cursor-pointer ${
                  isApplied
                    ? "border-emerald-500/60 bg-emerald-500/10 shadow-xs"
                    : "border-border bg-card hover:border-primary/50 hover:bg-muted/40 shadow-xs"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span className="font-mono text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 shrink-0">
                      {coupon.code}
                    </span>
                    {savings > 0 && (
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        Save {formatRupees(savings)}
                      </span>
                    )}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={isApplied ? "outline" : "default"}
                    className={`h-7 px-3 text-xs font-semibold cursor-pointer shrink-0 ${
                      isApplied
                        ? "border-emerald-500 text-emerald-600 dark:text-emerald-400 hover:bg-destructive/10 hover:text-destructive hover:border-destructive"
                        : "bg-primary text-primary-foreground hover:bg-primary/90"
                    }`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectCoupon(coupon.code);
                    }}
                  >
                    {isApplied ? (
                      <span className="flex items-center gap-1">
                        <Check className="size-3" /> Applied
                      </span>
                    ) : (
                      "Apply"
                    )}
                  </Button>
                </div>

                <p className="text-xs font-medium text-foreground leading-snug">
                  {coupon.title}
                </p>

                <div className="flex items-center justify-between text-[11px] text-muted-foreground border-t border-border/50 pt-1.5">
                  <span>{describeDiscount(coupon)}</span>
                  <span>Min. order {formatRupees(coupon.minOrder)}</span>
                </div>
              </div>
            );
          })}

          {/* Locked / Goal Coupons (Add ₹X more to unlock) */}
          {displayedLocked.map(({ coupon, shortfall }) => {
            const progressPercent = Math.min(
              100,
              Math.max(5, Math.round((subtotal / coupon.minOrder) * 100))
            );
            return (
              <div
                key={coupon.id || coupon.code}
                onClick={() => {
                  setPromoInput(coupon.code);
                  setPromoError(
                    `Code ${coupon.code} requires min order of ${formatRupees(coupon.minOrder)} (Current: ${formatRupees(subtotal)}). Add ${formatRupees(shortfall)} more.`
                  );
                }}
                className="flex flex-col gap-2 rounded-lg border border-dashed border-border/80 bg-muted/20 p-3 opacity-90 cursor-pointer hover:bg-muted/40 transition-colors"
                title="Click to view requirements"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-muted-foreground px-2 py-0.5 rounded bg-muted flex items-center gap-1">
                    <Lock className="size-3" />
                    {coupon.code}
                  </span>
                  <span className="text-xs font-semibold text-foreground">
                    {describeDiscount(coupon)}
                  </span>
                </div>

                <p className="text-xs text-muted-foreground leading-snug">
                  {coupon.title}
                </p>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-amber-600 dark:text-amber-400">
                      Add {formatRupees(shortfall)} more to unlock
                    </span>
                    <span className="text-muted-foreground font-mono text-[10px]">
                      {progressPercent}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all duration-300"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}

          {/* Exceeded coupons info (shown when expanded) */}
          {showAll && exceededCoupons.length > 0 && (
            <div className="pt-1 space-y-1.5">
              <p className="text-[11px] text-muted-foreground font-medium">
                Not applicable for this order size:
              </p>
              {exceededCoupons.map((c) => (
                <div
                  key={c.code}
                  className="text-[11px] text-muted-foreground bg-muted/30 rounded p-2 flex justify-between"
                >
                  <span className="font-mono font-medium">{c.code}</span>
                  <span>Valid up to {formatRupees(c.maxOrder || 0)}</span>
                </div>
              ))}
            </div>
          )}

          {/* Expand / Collapse Button if multiple offers */}
          {hasMoreOffers && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowAll(!showAll)}
              className="w-full h-8 text-xs text-primary font-medium hover:bg-primary/10 flex items-center justify-center gap-1 cursor-pointer"
            >
              {showAll ? (
                <>
                  Show fewer offers <ChevronUp className="size-3.5" />
                </>
              ) : (
                <>
                  View all {totalOffersCount} offers <ChevronDown className="size-3.5" />
                </>
              )}
            </Button>
          )}
        </div>
      )}

      {/* Manual Promo Code Input Form with Auto-fill & Clear (Rule 1 & Rule 3) */}
      <div className="pt-2 border-t border-border">
        <div className="flex items-center justify-between mb-1.5">
          <p className="text-[11px] text-muted-foreground font-medium">
            Coupon code
          </p>
          {appliedCouponItem && (
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
              <CheckCircle2 className="size-3" /> Auto-filled
            </span>
          )}
        </div>
        <form onSubmit={handleManualApply} className="flex gap-2">
          <div className="relative flex-1">
            <Input
              value={promoInput}
              onChange={(e) => {
                setPromoInput(e.target.value.toUpperCase());
                setPromoError("");
              }}
              placeholder="Enter coupon code..."
              className="h-9 font-mono text-xs uppercase pr-8"
            />
            {promoInput && (
              <button
                type="button"
                onClick={() => {
                  setPromoInput("");
                  setPromoError("");
                  if (appliedCode) {
                    onApply("");
                  }
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                title="Clear coupon"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
          {isCurrentInputApplied ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setPromoInput("");
                setPromoError("");
                onApply("");
              }}
              className="h-9 px-3 text-xs cursor-pointer font-semibold border-destructive/40 text-destructive hover:bg-destructive/10 shrink-0"
            >
              Remove
            </Button>
          ) : (
            <Button
              type="submit"
              size="sm"
              className="h-9 px-3 text-xs cursor-pointer font-semibold shrink-0"
              disabled={!promoInput.trim()}
            >
              Apply
            </Button>
          )}
        </form>
        {promoError && (
          <p role="alert" className="mt-1.5 text-[11px] text-destructive font-medium">
            {promoError}
          </p>
        )}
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
        <div className="flex items-center justify-between font-semibold text-success">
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
            <p className="text-[11px] text-success font-medium">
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
