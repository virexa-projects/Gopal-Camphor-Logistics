import { useState, useMemo, useLayoutEffect, useEffect } from "react";
import {
  ArrowLeft,
  Info,
  Lock,
  X,
  PartyPopper,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  couponDiscount,
  isCouponEligible,
  todayIso,
  type Coupon,
} from "@/lib/coupons";
import { formatRupees } from "@/lib/workspace-data";
import { toast } from "sonner";

export interface OrderCouponsPageProps {
  allCoupons?: Coupon[] | undefined;
  offers: Coupon[];
  subtotal: number;
  appliedCode: string;
  agency?: string | undefined;
  onApplyCoupon: (code: string) => void;
  onBack: () => void;
}

/**
 * Authentic Zomato Scalloped Rosette Discount Badge.
 * 8-lobed smooth rosette seal with royal blue fill and crisp white percent symbol.
 */
function ZomatoRosetteBadge({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} text-primary`} fill="none" aria-hidden="true">
      <path
        d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"
        fill="currentColor"
      />
      <line x1="14.8" y1="9.2" x2="9.2" y2="14.8" stroke="var(--primary-foreground)" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="9.2" cy="9.2" r="1.15" fill="var(--primary-foreground)" />
      <circle cx="14.8" cy="14.8" r="1.15" fill="var(--primary-foreground)" />
    </svg>
  );
}

/**
 * Formats coupon title matching Zomato's exact typography: "Flat ₹200 OFF" or "5% OFF (max ₹200)"
 */
function formatZomatoTitle(coupon: Coupon) {
  if (coupon.type === "flat") {
    return `Flat ₹${coupon.value.toLocaleString("en-IN")} OFF`;
  }
  const maxPart = coupon.maxDiscount ? ` (max ₹${coupon.maxDiscount.toLocaleString("en-IN")})` : "";
  return `${coupon.value}% OFF${maxPart}`;
}

/**
 * Formats savings with two decimal places like Zomato: "Save ₹200.00 with this code"
 */
function formatSavingsDecimal(savings: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(savings);
}

/**
 * Zomato-Authentic Full "Coupons" Screen (Rule 1, Rule 2, Rule 3, Rule 4, Rule 6).
 * Pixel-perfect reproduction of Zomato's coupon selection interface:
 * 1. Pinned sticky header with back button and "Coupons" title.
 * 2. Rounded search pill with "Have a coupon code? Type here" and "APPLY".
 * 3. Amazon Pay-style white promotional card with rich circular illustration.
 * 4. "Store coupons" section header with red "Clear" button.
 * 5. Ultra-clean 3-line coupon cards:
 *    - Blue rosette % seal badge.
 *    - Bold "Flat ₹X OFF" title + (i) info icon.
 *    - Royal blue "Save ₹X.00 with this code".
 *    - Monospace light gray code pill [ WELCOME100 ].
 *    - Red ring radio selector (unselected: thin red ring; selected: red outer + solid red dot).
 * 6. Bottom floating sheet with "Coupon selected for you", ticket pill, and red "Tap to apply" button.
 */
export function OrderCouponsPage({
  allCoupons,
  offers,
  subtotal,
  appliedCode,
  agency,
  onApplyCoupon,
  onBack,
}: OrderCouponsPageProps) {
  // Guarantee view scrolls to the very top across desktop and mobile browsers
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    const frame = requestAnimationFrame(() => {
      window.scrollTo(0, 0);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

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

  // Eligible coupons: subtotal meets minOrder and <= maxOrder
  const eligibleCoupons = useMemo(() => {
    return validCoupons
      .filter((c) => subtotal >= c.minOrder && (c.maxOrder == null || subtotal <= c.maxOrder))
      .map((c) => ({
        coupon: c,
        savings: couponDiscount(c, subtotal),
      }))
      .sort((a, b) => b.savings - a.savings);
  }, [validCoupons, subtotal]);

  // Locked coupons: subtotal < minOrder
  const lockedCoupons = useMemo(() => {
    return validCoupons
      .filter((c) => subtotal < c.minOrder)
      .map((c) => ({
        coupon: c,
        shortfall: c.minOrder - subtotal,
      }))
      .sort((a, b) => a.shortfall - b.shortfall);
  }, [validCoupons, subtotal]);

  // Radio selection state: defaults to appliedCode or the best eligible coupon
  const [selectedCode, setSelectedCode] = useState<string>(
    appliedCode || (eligibleCoupons.length > 0 ? eligibleCoupons[0]?.coupon.code ?? "" : "")
  );

  // Sync default selection once async coupons finish loading
  useEffect(() => {
    if (!selectedCode && !appliedCode && eligibleCoupons.length > 0) {
      setSelectedCode(eligibleCoupons[0]?.coupon.code ?? "");
    }
  }, [eligibleCoupons, selectedCode, appliedCode]);

  const [typedCode, setTypedCode] = useState("");
  const [promoError, setPromoError] = useState("");
  const [expandedInfo, setExpandedInfo] = useState<Record<string, boolean>>({});

  // Active selected coupon item (strictly from eligibleCoupons)
  const selectedCouponItem = useMemo(() => {
    if (!selectedCode) return null;
    return eligibleCoupons.find((e) => e.coupon.code.toUpperCase() === selectedCode.toUpperCase()) || null;
  }, [selectedCode, eligibleCoupons]);

  const handleApplySelected = () => {
    if (!selectedCode) {
      onBack();
      return;
    }
    const match = eligibleCoupons.find((e) => e.coupon.code.toUpperCase() === selectedCode.toUpperCase());
    if (match) {
      onApplyCoupon(match.coupon.code);
      if (match.savings > 0) {
        toast.success(`Coupon "${match.coupon.code}" applied! Saved ${formatSavingsDecimal(match.savings)}.`);
      } else {
        toast.success(`Coupon "${match.coupon.code}" applied!`);
      }
    } else {
      setPromoError(`Coupon "${selectedCode}" is not currently eligible for this order.`);
    }
  };

  const handleManualApply = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = typedCode.trim().toUpperCase();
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
      setPromoError(`Code ${trimmed} is valid only up to ${formatRupees(matched.maxOrder)}.`);
      return;
    }
    if (!isCouponEligible(matched, subtotal, agency || "", today)) {
      setPromoError(`Code ${trimmed} is not eligible for this order.`);
      return;
    }

    const savings = couponDiscount(matched, subtotal);
    onApplyCoupon(matched.code);
    toast.success(`Coupon "${matched.code}" applied! Saved ${formatSavingsDecimal(savings)}.`);
  };

  const handleClearSelection = () => {
    setSelectedCode("");
    setPromoError("");
  };

  return (
    <div className="min-h-screen bg-muted/30 dark:bg-background pb-56 text-foreground">
      {/* 1. Header (Sticky Top, Back button + Centered Title) */}
      <header className="sticky top-0 z-50 border-b border-border/70 bg-card/95 backdrop-blur-md shadow-2xs">
        <div className="mx-auto flex h-13 sm:h-14 max-w-2xl items-center justify-between px-3 sm:px-4">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to order review"
            className="grid size-8 sm:size-9 place-items-center rounded-full bg-muted/80 text-foreground hover:bg-muted cursor-pointer transition-colors"
          >
            <ArrowLeft className="size-4.5 sm:size-5" />
          </button>
          <h1 className="text-base sm:text-[17px] font-bold tracking-tight text-foreground">
            Coupons
          </h1>
          <div className="size-8 sm:size-9" /> {/* Visual balance */}
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-2.5 sm:px-4 pt-3 sm:pt-4 space-y-3 sm:space-y-4">
        {/* 2. Top Search / Promo Input Pill (Zomato Style) */}
        <form
          onSubmit={handleManualApply}
          className="relative flex items-center rounded-full border border-border/80 bg-card pl-3.5 sm:pl-4 pr-1.5 py-1 shadow-2xs transition-colors focus-within:border-primary/60"
        >
          <input
            type="text"
            value={typedCode}
            onChange={(e) => {
              setTypedCode(e.target.value.toUpperCase());
              setPromoError("");
            }}
            placeholder="Have a coupon code? Type here"
            className="flex-1 min-w-0 bg-transparent py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-foreground outline-none placeholder:normal-case placeholder:font-normal placeholder:text-muted-foreground uppercase tracking-wide pr-2"
          />
          {typedCode && (
            <button
              type="button"
              onClick={() => {
                setTypedCode("");
                setPromoError("");
              }}
              className="mr-1.5 text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
            >
              <X className="size-3.5" />
            </button>
          )}
          <button
            type="submit"
            disabled={!typedCode.trim()}
            className={`text-xs font-bold uppercase tracking-wider px-3 sm:px-3.5 py-1.5 rounded-full transition-colors shrink-0 cursor-pointer ${
              typedCode.trim()
                ? "text-primary hover:bg-primary/10"
                : "text-muted-foreground/50 cursor-not-allowed"
            }`}
          >
            APPLY
          </button>
        </form>

        {promoError && (
          <p role="alert" className="px-2 text-xs font-semibold text-destructive">
            {promoError}
          </p>
        )}

        {/* Store coupons Section Header */}
        <div className="flex items-center justify-between pt-0.5 pb-0.5">
          <h2 className="text-base sm:text-[17px] font-extrabold text-foreground tracking-tight">
            Store coupons
          </h2>
          {selectedCode && (
            <button
              type="button"
              onClick={handleClearSelection}
              className="text-xs font-bold text-primary hover:underline cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        {/* 5. Eligible Coupons List with Radio Selector (Authentic Zomato UI) */}
        {eligibleCoupons.length > 0 ? (
          <div className="space-y-2.5 sm:space-y-3">
            {eligibleCoupons.map(({ coupon, savings }) => {
              const isSelected = selectedCode.toUpperCase() === coupon.code.toUpperCase();
              const isInfoOpen = Boolean(expandedInfo[coupon.code]);

              return (
                <div
                  key={coupon.id || coupon.code}
                  onClick={() => setSelectedCode(coupon.code)}
                  className={`group relative flex flex-col rounded-2xl border p-3 sm:p-4 transition-all cursor-pointer ${
                    isSelected
                      ? "border-primary/40 bg-card shadow-xs ring-1 ring-primary/15"
                      : "border-border/80 bg-card hover:border-border shadow-2xs"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5 sm:gap-3">
                    {/* Left: Royal Blue Scalloped Rosette Badge */}
                    <div className="shrink-0 pt-0.5">
                      <ZomatoRosetteBadge className="size-5.5 sm:size-6 shrink-0" />
                    </div>

                    {/* Middle: Content (Matching Zomato's 3-line clean layout) */}
                    <div className="min-w-0 flex-1">
                      {/* Row 1: Title + Info Icon */}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm sm:text-[15px] font-extrabold text-foreground tracking-tight">
                          {formatZomatoTitle(coupon)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedInfo((prev) => ({ ...prev, [coupon.code]: !prev[coupon.code] }));
                          }}
                          className="text-muted-foreground/60 hover:text-foreground cursor-pointer"
                          aria-label="Coupon details"
                        >
                          <Info className="size-3.5" />
                        </button>
                      </div>

                      {/* Row 2: Primary Savings Subtitle */}
                      {savings > 0 && (
                        <p className="mt-0.5 text-[11px] sm:text-[13px] font-semibold text-primary">
                          Save {formatSavingsDecimal(savings)} with this code
                        </p>
                      )}

                      {/* Row 3: Gray Monospace Code Pill */}
                      <div className="mt-1.5 sm:mt-2">
                        <span className="font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider rounded bg-muted/70 px-1.5 sm:px-2 py-0.5 text-muted-foreground border border-border/70 inline-block">
                          {coupon.code}
                        </span>
                      </div>

                      {/* Collapsible Terms Dropdown on (i) click */}
                      {isInfoOpen && (
                        <div className="mt-2.5 rounded-lg bg-muted/40 p-2.5 text-[11px] text-muted-foreground space-y-1">
                          <p className="font-semibold text-foreground">{coupon.title}</p>
                          <p>• Valid on orders above {formatRupees(coupon.minOrder)}.</p>
                          {coupon.maxOrder && <p>• Valid up to {formatRupees(coupon.maxOrder)}.</p>}
                          {coupon.type === "percent" && coupon.maxDiscount && (
                            <p>• Max discount: {formatRupees(coupon.maxDiscount)}.</p>
                          )}
                          {coupon.validTill && <p>• Expiry date: {coupon.validTill}.</p>}
                        </div>
                      )}
                    </div>

                    {/* Right: Red Radio Selector (Zomato Style) */}
                    <div className="shrink-0 pt-0.5">
                      <div
                        className={`grid size-5 sm:size-5.5 place-items-center rounded-full border-[1.5px] border-primary transition-all ${
                          isSelected ? "border-primary" : "border-primary/60 bg-transparent"
                        }`}
                      >
                        {isSelected && <div className="size-2 sm:size-2.5 rounded-full bg-primary" />}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-border/80 bg-card p-5 sm:p-6 text-center text-xs text-muted-foreground">
            No active coupons for this order amount. Add more items to unlock offers.
          </div>
        )}

        {/* 6. Locked Coupons (Subtotal below minOrder) */}
        {lockedCoupons.length > 0 && (
          <div className="space-y-2.5 sm:space-y-3 pt-2">
            <h3 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Unlock More Coupons
            </h3>
            <div className="space-y-2.5">
              {lockedCoupons.map(({ coupon, shortfall }) => {
                const progress = Math.min(100, Math.max(5, Math.round((subtotal / coupon.minOrder) * 100)));
                return (
                  <div
                    key={coupon.id || coupon.code}
                    className="flex flex-col gap-2 rounded-2xl border border-dashed border-border/80 bg-card p-3 sm:p-3.5 opacity-85"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Lock className="size-3.5 text-muted-foreground shrink-0" />
                        <span className="font-mono text-[11px] sm:text-xs font-bold text-muted-foreground uppercase shrink-0">
                          {coupon.code}
                        </span>
                        <span className="text-[11px] sm:text-xs font-semibold text-foreground">
                          · {formatZomatoTitle(coupon)}
                        </span>
                      </div>
                      <span className="text-[11px] sm:text-xs font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap ml-auto">
                        Add {formatRupees(shortfall)}
                      </span>
                    </div>

                    <p className="text-[11px] sm:text-xs text-muted-foreground leading-snug">{coupon.title}</p>

                    <div className="space-y-1 pt-0.5">
                      <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-full bg-amber-500 transition-all duration-300"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <p className="text-[10px] text-muted-foreground text-right">{progress}% to unlock</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* 7. Bottom Fixed Action Bar (Matching Zomato exactly) */}
      {selectedCouponItem && (
        <div className="fixed inset-x-0 bottom-0 z-40 bg-card/95 backdrop-blur-md border-t border-border/70 p-3 sm:p-4 pb-[max(0.75rem,env(safe-area-inset-bottom,12px))] shadow-xl">
          <div className="mx-auto max-w-2xl space-y-2 sm:space-y-2.5">
            {/* Top notification pill */}
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 text-foreground font-bold text-[11px] sm:text-xs">
                <PartyPopper className="size-3.5 sm:size-4 text-primary" />
                Coupon selected for you
              </span>
            </div>

            {/* Ticket pill */}
            <div className="flex items-center gap-2 rounded-xl bg-muted/50 border border-border/80 px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs shadow-2xs">
              <div className="shrink-0">
                <ZomatoRosetteBadge className="size-4.5 sm:size-5 shrink-0" />
              </div>
              <p className="truncate text-[11px] sm:text-xs font-bold text-foreground">
                Save {formatSavingsDecimal(selectedCouponItem.savings)} with '{selectedCouponItem.coupon.code}'
              </p>
            </div>

            {/* Red "Tap to apply" Action Button */}
            <Button
              type="button"
              onClick={handleApplySelected}
              className="h-11 sm:h-12 w-full text-sm sm:text-[15px] font-bold bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl shadow-md cursor-pointer active:scale-[0.99] transition-transform tracking-wide"
            >
              Tap to apply
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
