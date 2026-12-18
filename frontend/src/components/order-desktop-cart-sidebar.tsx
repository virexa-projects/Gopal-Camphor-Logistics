import { ArrowRight, Store as StoreIcon, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QuantityStepper } from "@/components/quantity-stepper";
import { PriceBreakdown } from "@/components/order-offers";
import { formatRupees, type Store } from "@/lib/workspace-data";
import { computeOrderGstSlabs } from "@/lib/orders";
import type { AccurateLocation } from "@/lib/use-accurate-geolocation";

import { ProductCodeBadges } from "@/components/product-no-badge";

interface CartLineItem {
  productId: string;
  quantity: number;
  specification?: string | undefined;
  product: { id: string; name: string; code?: string | undefined; productNo?: string | undefined; category?: string | undefined; unit: string };
  price: { amount: number; gstRate: number } | undefined;
  lineTotal: number;
}

interface OrderDesktopCartSidebarProps {
  step: "details" | "products" | "send";
  selectedStore: Store | undefined;
  city: string;
  accurateLocation: AccurateLocation | null;
  cartDetails: CartLineItem[];
  itemCount: number;
  subtotal: number;
  gst?: number;
  gstAfterDiscount?: number;
  roundOff?: number | undefined;
  total: number;
  discount: number;
  camphorDiscount?: number | undefined;
  camphorDiscountRate?: number | undefined;
  otherDiscount?: number | undefined;
  otherDiscountRate?: number | undefined;
  couponDiscount?: number | undefined;
  couponCode?: string | undefined;
  onUpdateQuantity: (productId: string, qty: number) => void;
  onClearCart?: () => void;
  onContinueToSend: () => void;
}

/**
 * Desktop Sticky Sidebar for Steps 1 & 2 (Rule 1 & Rule 3).
 * Extracted to ensure index.tsx remains strictly under 600 lines (Rule 2).
 */
export function OrderDesktopCartSidebar({
  step,
  selectedStore,
  city,
  accurateLocation,
  cartDetails,
  itemCount,
  subtotal,
  gst,
  gstAfterDiscount,
  roundOff,
  total,
  discount,
  camphorDiscount = 0,
  camphorDiscountRate = 0,
  otherDiscount = 0,
  otherDiscountRate = 0,
  couponDiscount = 0,
  couponCode,
  onUpdateQuantity,
  onClearCart,
  onContinueToSend,
}: OrderDesktopCartSidebarProps) {
  if (step === "send") return null;

  return (
    <aside
      aria-label={step === "details" ? "Selected outlet" : "Order cart"}
      className="hidden min-w-0 lg:sticky lg:top-24 lg:block"
    >
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold">
            {step === "details" ? "Selected Outlet" : "Your Order"}
          </h3>
          {step === "products" && (
            <div className="flex items-center gap-1.5">
              {itemCount > 0 && onClearCart && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 px-1.5 text-[11px] text-muted-foreground hover:text-destructive gap-1 cursor-pointer"
                  onClick={onClearCart}
                  title="Clear all items from cart"
                >
                  <Trash2 className="size-3" /> Clear
                </Button>
              )}
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                {itemCount} items
              </span>
            </div>
          )}
        </div>

        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <StoreIcon className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              {selectedStore?.name ?? "Select a store"}
            </p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {selectedStore
                ? [selectedStore.state, selectedStore.district, city, selectedStore.area]
                    .filter(Boolean)
                    .join(" · ")
                : "Choose state, district, city & store"}
            </p>
           
          </div>
        </div>

        {step === "details" ? (
          <dl className="mt-5 space-y-3.5 border-t border-border pt-4 text-xs">
            <div>
              <dt className="text-muted-foreground">Price territory</dt>
              <dd className="mt-0.5 font-medium">
                {selectedStore?.state ? `${selectedStore.state}${selectedStore.district ? ` · ${selectedStore.district}` : ""}` : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Address</dt>
              <dd className="mt-0.5 font-medium leading-5">
                {selectedStore?.address ?? "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">GPS Location</dt>
              <dd className="mt-0.5 text-foreground font-medium">
                {accurateLocation?.latitude && accurateLocation?.longitude
                  ? "Captured & Verified"
                  : "Not pinned"}
              </dd>
            </div>
          </dl>
        ) : (
          <>
            {cartDetails.length > 0 ? (
              <div className="mt-4 max-h-[35dvh] divide-y divide-border overflow-y-auto border-y border-border">
                {cartDetails.map((line) => (
                  <div key={line.productId} className="py-3 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="min-w-0">
                        {(line.product.code || line.product.productNo) && (
                          <ProductCodeBadges
                            code={line.product.code}
                            productNo={line.product.productNo}
                            size="xs"
                            className="mb-0.5"
                          />
                        )}
                        <p className="truncate text-xs font-semibold">{line.product.name}</p>
                      </div>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        {formatRupees(line.price?.amount ?? 0)} / {line.product.unit}
                      </p>
                      {line.specification?.trim() && (
                        <p className="mt-0.5 truncate text-[10px] text-primary font-medium" title={line.specification}>
                          Spec: {line.specification.trim()}
                        </p>
                      )}
                    </div>
                    <QuantityStepper
                      label={line.product.name}
                      value={line.quantity}
                      onChange={(next) => onUpdateQuantity(line.productId, next)}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="my-6 py-6 text-center text-xs text-muted-foreground">
                Order cart is empty
              </div>
            )}

            <div className="mt-4">
              <PriceBreakdown
                subtotal={subtotal}
                gst={gst ?? gstAfterDiscount ?? 0}
                gstSlabs={computeOrderGstSlabs(
                  cartDetails.map((line) => ({
                    name: line.product.name,
                    category: line.product.category,
                    lineTotal: line.lineTotal,
                    gstRate: line.price?.gstRate ?? 0,
                  })),
                  { camphorDiscount, otherDiscount, totalDiscount: discount }
                )}
                roundOff={roundOff}
                total={total}
                discount={discount}
                code={couponCode}
                camphorDiscount={camphorDiscount}
                camphorDiscountRate={camphorDiscountRate}
                otherDiscount={otherDiscount}
                otherDiscountRate={otherDiscountRate}
                couponDiscount={couponDiscount}
              />
            </div>

            <Button
              className="mt-5 h-11 w-full gap-2 text-xs font-semibold cursor-pointer"
              disabled={!itemCount}
              onClick={onContinueToSend}
            >
              Continue to Send <ArrowRight className="size-4" />
            </Button>
          </>
        )}
      </div>
    </aside>
  );
}
