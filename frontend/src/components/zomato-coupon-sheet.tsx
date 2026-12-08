import { useState, useMemo, useEffect } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  X,
  Tag,
  Check,
  Lock,
  Sparkles,
  Info,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  describeDiscount,
  couponDiscount,
  todayIso,
  type Coupon,
} from "@/lib/coupons";
import { formatRupees } from "@/lib/workspace-data";
import { toast } from "sonner";

export interface ZomatoCouponSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  offers: Coupon[];
  allCoupons?: Coupon[] | undefined;
  subtotal: number;
  appliedCode: string;
  agency?: string | undefined;
  onApply: (code: string) => void;
}

/**
 * Zomato-inspired "Apply Coupon" Full Sheet / Modal (Rule 1, Rule 2, Rule 3, Rule 4, Rule 6).
 * Features:
 * - Direct promo code input with instant "APPLY" action.
 * - "AVAILABLE OFFERS" section with Zomato-style ticket cards & "APPLY" buttons.
 * - "MORE OFFERS" section with minimum-order unlock progress bars.
 * - Smooth mobile bottom drawer & desktop centered modal responsive behavior.
 */
export function ZomatoCouponSheet({
  open,
  onOpenChange,
  offers,
  allCoupons,
  subtotal,
  appliedCode,
  agency,
  onApply,
}: ZomatoCouponSheetProps) {
  const [promoInput, setPromoInput] = useState("");
  const [promoError, setPromoError] = useState("");
  const [expandedTerms, setExpandedTerms] = useState<Record<string, boolean>>({});

  // Reset or initialize input when sheet opens
  useEffect(() => {
    if (open) {
      setPromoInput(appliedCode || "");
      setPromoError("");
    }
  }, [open, appliedCode]);

  const couponsPool = allCoupons && allCoupons.length > 0 ? allCoupons : offers;
  const today = todayIso();

  // Active coupons filtered by agency and date window
  const validCoupons = useMemo(() => {
    return couponsPool.filter((c) => {
      if (!c.active) return false;
      if (c.validFrom && today < c.validFrom) return false;
      if (c.validTill && today > c.validTill) return false;
      if (agency && c.agencies && c.agencies.length > 0 && !c.agencies.includes(agency)) return false;
      return true;
    });
  }, [couponsPool, agency, today]);

  // Eligible coupons (subtotal meets minOrder and within maxOrder if set)
  const eligibleCoupons = useMemo(() => {
    return validCoupons
      .filter((c) => subtotal >= c.minOrder && (c.maxOrder == null || subtotal <= c.maxOrder))
      .map((c) => ({
        coupon: c,
        savings: couponDiscount(c, subtotal),
      }))
      .sort((a, b) => b.savings - a.savings);
  }, [validCoupons, subtotal]);

  // Locked coupons (subtotal < minOrder)
  const lockedCoupons = useMemo(() => {
    return validCoupons
      .filter((c) => subtotal < c.minOrder)
      .map((c) => ({
        coupon: c,
        shortfall: c.minOrder - subtotal,
      }))
      .sort((a, b) => a.shortfall - b.shortfall);
  }, [validCoupons, subtotal]);

  const toggleTerms = (code: string) => {
    setExpandedTerms((prev) => ({ ...prev, [code]: !prev[code] }));
  };

  // Handle applying a coupon from card or manual input
  const handleApply = (codeToApply: string) => {
    const trimmed = codeToApply.trim().toUpperCase();
    if (!trimmed) return;

    const matched = couponsPool.find((c) => c.code.toUpperCase() === trimmed);
    if (!matched || !matched.active) {
      setPromoError(`Coupon "${trimmed}" not found or inactive`);
      return;
    }
    if (matched.validFrom && today < matched.validFrom) {
      setPromoError(`Code ${trimmed} is only valid starting ${matched.validFrom}.`);
      return;
    }
    if (matched.validTill && today > matched.validTill) {
      setPromoError(`Code ${trimmed} expired on ${matched.validTill}.`);
      return;
    }
    if (matched.agencies?.length && (!agency || !matched.agencies.includes(agency))) {
      setPromoError(`Code ${trimmed} is not applicable for agency "${agency}".`);
      return;
    }
    if (subtotal < matched.minOrder) {
      setPromoError(
        `Code ${trimmed} requires min order of ${formatRupees(matched.minOrder)}. Add ${formatRupees(matched.minOrder - subtotal)} more to apply.`
      );
      return;
    }
    if (matched.maxOrder != null && subtotal > matched.maxOrder) {
      setPromoError(
        `Code ${trimmed} is valid only up to ${formatRupees(matched.maxOrder)}.`
      );
      return;
    }

    const savings = couponDiscount(matched, subtotal);
    onApply(matched.code);
    setPromoError("");
    onOpenChange(false);

    if (savings > 0) {
      toast.success(`Coupon "${matched.code}" applied! You saved ${formatRupees(savings)}.`);
    } else {
      toast.success(`Coupon "${matched.code}" applied successfully!`);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleApply(promoInput);
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs transition-opacity duration-200" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-3xl border-t border-border bg-background shadow-2xl outline-none transition-all duration-300 sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-h-[85vh] sm:w-full sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:border"
        >
          {/* Mobile Drag Indicator */}
          <div className="mx-auto mt-2.5 h-1.5 w-12 rounded-full bg-muted-foreground/25 sm:hidden" />

          {/* Sheet Header */}
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div className="flex items-center gap-2.5">
              <span className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary">
                <Tag className="size-4" />
              </span>
              <div>
                <DialogPrimitive.Title className="text-base font-bold text-foreground">
                  Apply Coupon
                </DialogPrimitive.Title>
                <p className="text-[11px] text-muted-foreground">
                  Subtotal: <span className="font-semibold text-foreground">{formatRupees(subtotal)}</span>
                  {agency ? ` · ${agency}` : ""}
                </p>
              </div>
            </div>
            <DialogPrimitive.Close className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer">
              <X className="size-4.5" />
              <span className="sr-only">Close</span>
            </DialogPrimitive.Close>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            {/* Promo Code Input Box (Zomato Style) */}
            <form onSubmit={handleManualSubmit} className="space-y-1.5">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    value={promoInput}
                    onChange={(e) => {
                      setPromoInput(e.target.value.toUpperCase());
                      setPromoError("");
                    }}
                    placeholder="Enter coupon code"
                    className="h-11 font-mono uppercase text-xs sm:text-sm tracking-wider font-semibold pr-8"
                  />
                  {promoInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setPromoInput("");
                        setPromoError("");
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
                <Button
                  type="submit"
                  disabled={!promoInput.trim()}
                  className="h-11 px-5 text-xs font-bold uppercase tracking-wider bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer shadow-xs"
                >
                  APPLY
                </Button>
              </div>

              {promoError && (
                <p role="alert" className="text-xs font-medium text-destructive mt-1">
                  {promoError}
                </p>
              )}
            </form>

            {/* Section: AVAILABLE OFFERS */}
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <Sparkles className="size-3.5 text-primary" />
                <span>Available Offers ({eligibleCoupons.length})</span>
              </div>

              {eligibleCoupons.length > 0 ? (
                <div className="space-y-3">
                  {eligibleCoupons.map(({ coupon, savings }) => {
                    const isApplied = appliedCode.toUpperCase() === coupon.code.toUpperCase();
                    const isExpanded = Boolean(expandedTerms[coupon.code]);

                    return (
                      <div
                        key={coupon.id || coupon.code}
                        className={`group relative overflow-hidden rounded-xl border transition-all ${
                          isApplied
                            ? "border-emerald-500/60 bg-emerald-500/[0.04] dark:bg-emerald-500/[0.08]"
                            : "border-border bg-card hover:border-primary/40 hover:bg-muted/30"
                        }`}
                      >
                        {/* Zomato Ticket Visual Border / Accent */}
                        <div
                          className={`absolute left-0 top-0 bottom-0 w-1 ${
                            isApplied ? "bg-emerald-500" : "bg-primary"
                          }`}
                        />

                        <div className="p-3.5 sm:p-4 pl-4 sm:pl-5">
                          {/* Card Top Row: Code Pill + Action Button */}
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-primary/10 text-primary border border-dashed border-primary/30">
                              {coupon.code}
                            </span>

                            {isApplied ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-8 px-3 text-xs font-bold border-emerald-500 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 gap-1 cursor-default"
                              >
                                <Check className="size-3.5" /> APPLIED
                              </Button>
                            ) : (
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => handleApply(coupon.code)}
                                className="h-8 px-4 text-xs font-bold uppercase tracking-wider bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer shadow-xs"
                              >
                                APPLY
                              </Button>
                            )}
                          </div>

                          {/* Card Middle: Savings Tag & Title */}
                          <div className="mt-2.5">
                            {savings > 0 && (
                              <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                                Save {formatRupees(savings)} on this order
                              </p>
                            )}
                            <p className="mt-0.5 text-xs font-semibold text-foreground">
                              {coupon.title}
                            </p>
                          </div>

                          {/* Card Bottom: Terms Summary */}
                          <div className="mt-2.5 flex items-center justify-between border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
                            <span>
                              {describeDiscount(coupon)} · Min. order {formatRupees(coupon.minOrder)}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleTerms(coupon.code)}
                              className="inline-flex items-center gap-0.5 font-medium text-primary hover:underline cursor-pointer"
                            >
                              <span>{isExpanded ? "Less" : "Terms"}</span>
                              {isExpanded ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
                            </button>
                          </div>

                          {/* Collapsible Details */}
                          {isExpanded && (
                            <div className="mt-2 rounded-lg bg-muted/40 p-2.5 text-[11px] leading-relaxed text-muted-foreground space-y-1">
                              <p>• Applicable on subtotal of {formatRupees(coupon.minOrder)} and above.</p>
                              {coupon.maxOrder && <p>• Valid only for orders up to {formatRupees(coupon.maxOrder)}.</p>}
                              {coupon.type === "percent" && coupon.maxDiscount && (
                                <p>• Maximum discount capped at {formatRupees(coupon.maxDiscount)}.</p>
                              )}
                              {coupon.validTill && <p>• Offer valid till {coupon.validTill}.</p>}
                              {coupon.agencies && coupon.agencies.length > 0 && (
                                <p>• Applicable agencies: {coupon.agencies.join(", ")}.</p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                  <Info className="size-4 mx-auto mb-1 text-muted-foreground/60" />
                  No coupons currently eligible for this order amount. Check locked offers below.
                </div>
              )}
            </div>

            {/* Section: MORE OFFERS (Subtotal below minOrder) */}
            {lockedCoupons.length > 0 && (
              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <Lock className="size-3.5" />
                  <span>Unlock More Offers ({lockedCoupons.length})</span>
                </div>

                <div className="space-y-3">
                  {lockedCoupons.map(({ coupon, shortfall }) => {
                    const progress = Math.min(100, Math.max(5, Math.round((subtotal / coupon.minOrder) * 100)));

                    return (
                      <div
                        key={coupon.id || coupon.code}
                        className="group relative overflow-hidden rounded-xl border border-dashed border-border/80 bg-muted/20 p-3.5 opacity-90 transition-all hover:bg-muted/40"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-muted text-muted-foreground flex items-center gap-1">
                            <Lock className="size-3" />
                            {coupon.code}
                          </span>

                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled
                            className="h-7 px-2.5 text-[11px] font-semibold text-muted-foreground"
                          >
                            Add {formatRupees(shortfall)}
                          </Button>
                        </div>

                        <div className="mt-2">
                          <p className="text-xs font-semibold text-foreground">
                            {coupon.title}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {describeDiscount(coupon)} on orders above {formatRupees(coupon.minOrder)}
                          </p>
                        </div>

                        {/* Progress Bar to Unlock */}
                        <div className="mt-3 space-y-1">
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="font-semibold text-amber-600 dark:text-amber-400">
                              Add {formatRupees(shortfall)} more items to unlock
                            </span>
                            <span className="font-mono text-muted-foreground">{progress}%</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                            <div
                              className="h-full rounded-full bg-amber-500 transition-all duration-300"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
