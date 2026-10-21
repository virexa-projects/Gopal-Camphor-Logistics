import { ArrowRight, PlusCircle, Send, ShoppingCart, TicketPercent } from "lucide-react";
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
  onContinueToSend: () => void;
  onSendWhatsapp: () => void;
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
  onContinueToSend,
  onSendWhatsapp,
  onStartNextOrder,
}: OrderMobileBarsProps) {
  if (step === "details") return null;

  return (
    <>
      {/* Mobile Sticky Bottom Floating Bar for Step 2 */}
      {step === "products" && (
        <div className="fixed inset-x-0 bottom-[calc(74px+env(safe-area-inset-bottom,0px))] z-30 border-t border-border bg-background/95 p-3 backdrop-blur shadow-md lg:hidden">
          <div className="mx-auto max-w-3xl">
            {offers.length > 0 && (
              <p className="mb-2 flex items-center justify-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <TicketPercent className="size-3.5" /> {offers.length} coupon(s) available
              </p>
            )}
            {itemCount > 0 ? (
              <Button
                className="h-12 w-full justify-between text-sm font-semibold cursor-pointer"
                onClick={onContinueToSend}
              >
                <span className="flex items-center gap-2">
                  <ShoppingCart className="size-4" /> {itemCount} {itemCount === 1 ? "item" : "items"}
                </span>
                <span className="flex items-center gap-2">
                  Review · {formatRupees(total)} <ArrowRight className="size-4" />
                </span>
              </Button>
            ) : (
              <p className="flex h-11 items-center justify-center gap-2 rounded-lg border border-dashed border-border text-xs text-muted-foreground">
                Tap any product to add to cart
              </p>
            )}
          </div>
        </div>
      )}

      {/* Mobile Sticky Bottom Floating Bar for Step 3 */}
      {step === "send" && (
        <div className="fixed inset-x-0 bottom-[calc(74px+env(safe-area-inset-bottom,0px))] z-30 border-t border-border bg-background/95 p-3 backdrop-blur shadow-md lg:hidden">
          <div className="mx-auto max-w-3xl flex gap-2">
            {isSaved && onStartNextOrder && (
              <Button
                className="h-12 flex-1 gap-1.5 text-xs font-semibold cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={onStartNextOrder}
              >
                <PlusCircle className="size-4" /> Next Order
              </Button>
            )}
            <Button
              className={`h-12 gap-1.5 text-xs font-semibold cursor-pointer ${isSaved && onStartNextOrder ? "flex-1" : "w-full"}`}
              variant={isSaved ? "outline" : "default"}
              disabled={!hasItems || !selectedStore}
              onClick={onSendWhatsapp}
            >
              <Send className="size-4" /> {isSaved ? "WhatsApp Again" : "Send in WhatsApp"}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
