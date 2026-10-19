import { TicketPercent } from "lucide-react";
import { Button } from "@/components/ui/button";
import { couponDiscount, describeDiscount, type Coupon } from "@/lib/coupons";
import { formatRupees } from "@/lib/workspace-data";

export interface OffersCardProps {
  offers: Coupon[];
  subtotal: number;
  appliedCode: string;
  note: string;
  onApply: (code: string) => void;
}

/**
 * Reusable Offers and Coupons Component (Rule 3).
 */
export function OffersCard({
  offers,
  subtotal,
  appliedCode,
  note,
  onApply,
}: OffersCardProps) {
  if (!offers.length && !note) return null;
  return (
    <div className="mb-5 space-y-2">
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        Offers for this order
      </p>
      {note && (
        <p role="status" className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
          {note}
        </p>
      )}
      {offers.map((offer, index) => {
        const applied = offer.code === appliedCode;
        return (
          <div
            key={offer.id}
            className={`flex items-center gap-3 rounded-md border border-dashed px-3 py-2.5 transition-colors ${
              applied ? "border-success bg-success/5" : "border-primary/40 bg-primary/5"
            }`}
          >
            <TicketPercent
              className={`size-5 shrink-0 ${applied ? "text-success" : "text-primary"}`}
            />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
                {offer.code}
                {index === 0 && offers.length > 1 && (
                  <span className="rounded-full bg-success/10 px-1.5 py-0.5 text-[10px] font-semibold text-success">
                    Best value
                  </span>
                )}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {offer.title} · {describeDiscount(offer)} · save{" "}
                {formatRupees(couponDiscount(offer, subtotal))}
              </p>
            </div>
            <Button
              size="sm"
              variant={applied ? "ghost" : "default"}
              onClick={() => onApply(applied ? "" : offer.code)}
              className="cursor-pointer text-xs"
            >
              {applied ? "Remove" : "Apply"}
            </Button>
          </div>
        );
      })}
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
        <span className="tabular-nums">{formatRupees(subtotal)}</span>
      </div>
      {discount > 0 && (
        <div className="flex items-center justify-between font-medium text-success">
          <span>Coupon {code}</span>
          <span className="tabular-nums">−{formatRupees(discount)}</span>
        </div>
      )}
      <div className="flex items-center justify-between text-muted-foreground">
        <span>GST, as configured</span>
        <span className="tabular-nums">{formatRupees(gst)}</span>
      </div>
      <div className="mt-3 flex items-end justify-between border-t border-border pt-3">
        <span className="text-sm font-semibold">Order total</span>
        <span className="font-display text-lg font-bold tabular-nums">
          {formatRupees(total)}
        </span>
      </div>
    </div>
  );
}
