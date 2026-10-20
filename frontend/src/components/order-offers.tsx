import React, { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { couponDiscount, describeDiscount, type Coupon } from "@/lib/coupons";
import { formatRupees } from "@/lib/workspace-data";

export interface OffersCardProps {
  offers: Coupon[];
  allCoupons?: Coupon[] | undefined;
  subtotal: number;
  appliedCode: string;
  note: string;
  onApply: (code: string) => void;
}

/**
 * Reusable Offers and Coupons Component (Rule 3).
 * Supports direct coupon code input, real-time discount preview, and order threshold progress.
 */
export function OffersCard({
  offers,
  allCoupons,
  subtotal,
  appliedCode,
  note,
  onApply,
}: OffersCardProps) {
  const [promoInput, setPromoInput] = useState("");
  const [promoError, setPromoError] = useState("");

  const couponsPool = (allCoupons && allCoupons.length > 0) ? allCoupons : offers;
  if (!couponsPool.length && !note) return null;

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
    setPromoError("");
    onApply(match.code);
    setPromoInput("");
  };

  const appliedCouponItem = couponsPool.find((c) => c.code.toUpperCase() === appliedCode.trim().toUpperCase());

  return (
    <div className="mb-5 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          Offers &amp; Coupons
        </p>
      </div>

      {/* Manual Promo Code Input Form */}
      <form onSubmit={handleManualApply} className="flex gap-2">
        <div className="relative flex-1">
          <Input
            value={promoInput}
            onChange={(e) => {
              setPromoInput(e.target.value.toUpperCase());
              setPromoError("");
            }}
            placeholder="Enter coupon (e.g. FEST634)"
            className="h-9 font-mono text-xs uppercase"
          />
        </div>
        <Button
          type="submit"
          size="sm"
          className="h-9 px-3 text-xs cursor-pointer font-semibold"
          disabled={!promoInput.trim()}
        >
          Apply
        </Button>
      </form>

      {promoError && (
        <p role="alert" className="text-[11px] text-destructive font-medium">
          {promoError}
        </p>
      )}

      {note && (
        <p role="status" className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
          {note}
        </p>
      )}

      {/* Applied Coupon Info Box (Only displayed when coupon is applied) */}
      {appliedCouponItem && (
        <div className="flex items-center justify-between rounded-md border border-dashed border-success bg-success/5 px-3 py-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Check className="size-3.5 text-success shrink-0" />
            <span className="font-mono font-bold text-success truncate">{appliedCouponItem.code}</span>
            <span className="text-muted-foreground text-[11px] truncate">
              ({describeDiscount(appliedCouponItem)})
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onApply("")}
            className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
          >
            Remove
          </Button>
        </div>
      )}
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
