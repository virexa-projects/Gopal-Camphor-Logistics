import { ArrowRight, CheckCircle2, Loader2, PlusCircle, ShoppingCart, TicketPercent } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatRupees, type Store } from "@/lib/workspace-data";
import type { Coupon } from "@/lib/coupons";

interface OrderMobileBarsProps {
  step: "details" | "products" | "send";
  offers: Coupon[];
  itemCount: number;
  total: number;
  hasItems: boolean;
  selectedStore: Store | undefined;
  isSaved?: boolean;
  isSubmitting?: boolean | undefined;
  onContinueToSend: () => void;
  onSubmitOrder: () => void;
  onStartNextOrder?: () => void;
}

/**
 * Mobile Sticky Bottom Floating Action Bars for Step 2 and Step 3 (Rule 1 & Rule 3).
 * Extracted to ensure all route files stay strictly below 600 lines (Rule 2).
 */
export function OrderMobileBars({
  step,
  offers,
  itemCount,
  total,
  hasItems,
  selectedStore,
  isSaved,
  isSubmitting = false,
  onContinueToSend,
  onSubmitOrder,
  onStartNextOrder,
}: OrderMobileBarsProps) {
  if (step === "details") return null;

  return (
    <>
      {/* Mobile Sticky Bottom Floating Bar for Step 2 */}
      {step === "products" && itemCount > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 p-2.5 sm:p-3 pb-[max(0.75rem,env(safe-area-inset-bottom,12px))] backdrop-blur shadow-lg lg:hidden">
          <div className="mx-auto max-w-3xl">
            {offers.length > 0 && (
              <p className="mb-1.5 flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-semibold text-primary">
                <TicketPercent className="size-3.5" /> {offers.length} coupon(s) available
              </p>
            )}
            <Button
              className="h-11 sm:h-12 w-full justify-between text-xs sm:text-sm font-semibold cursor-pointer shadow-md"
              onClick={onContinueToSend}
            >
              <span className="flex items-center gap-2">
                <ShoppingCart className="size-4" /> {itemCount} {itemCount === 1 ? "item" : "items"}
              </span>
              <span className="flex items-center gap-2">
                Review · {formatRupees(total)} <ArrowRight className="size-4" />
              </span>
            </Button>
          </div>
        </div>
      )}

      {/* Mobile Sticky Bottom Floating Bar for Step 3 */}
      {step === "send" && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 p-2.5 sm:p-3 pb-[max(0.75rem,env(safe-area-inset-bottom,12px))] backdrop-blur shadow-lg lg:hidden">
          <div className="mx-auto max-w-3xl flex gap-2">
            {isSaved ? (
              onStartNextOrder && (
                <Button
                  className="h-11 sm:h-12 w-full gap-1.5 text-xs sm:text-sm font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-md"
                  onClick={onStartNextOrder}
                >
                  <PlusCircle className="size-4" /> Start Next Order
                </Button>
              )
            ) : (
              <Button
                className="h-11 sm:h-12 w-full gap-1.5 text-xs sm:text-sm font-semibold cursor-pointer shadow-md"
                disabled={isSubmitting || !hasItems || !selectedStore}
                onClick={onSubmitOrder}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Saving order...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="size-4" /> Submit Order
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
