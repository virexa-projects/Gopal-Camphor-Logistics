import {
  MapPin,
  Navigation,
  Plus,
  Send,
  ShoppingBasket,
  Store as StoreIcon,
  ExternalLink,
  Trash2,
  PlusCircle,
  CheckCircle2,
  Download,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SafeImage } from "@/components/ui/safe-image";
import { Textarea } from "@/components/ui/textarea";
import { formatRupees, type Store } from "@/lib/workspace-data";
import { resolveApiUrl } from "@/lib/config";
import { QuantityStepper } from "@/components/quantity-stepper";
import { OffersCard, PriceBreakdown } from "@/components/order-offers";
import type { Coupon } from "@/lib/coupons";
import type { AccurateLocation } from "@/lib/use-accurate-geolocation";

interface CartDetailItem {
  productId: string;
  quantity: number;
  product: { id: string; name: string; code?: string | undefined; unit: string; image: string };
  price: { amount: number; gstRate: number } | undefined;
  lineTotal: number;
}

interface OrderSendStepProps {
  selectedStore: Store | undefined;
  city: string;
  agency: string;
  location: AccurateLocation | null;
  visitLocation: string;
  cartDetails: CartDetailItem[];
  itemCount: number;
  offers: Coupon[];
  allCoupons?: Coupon[] | undefined;
  appliedCoupon: Coupon | null;
  appliedCode?: string | undefined;
  offerNote: string;
  subtotal: number;
  discount: number;
  camphorDiscount?: number | undefined;
  camphorDiscountRate?: number | undefined;
  otherDiscount?: number | undefined;
  otherDiscountRate?: number | undefined;
  couponDiscount?: number | undefined;
  gst?: number;
  gstAfterDiscount?: number;
  total: number;
  remark: string;
  shareNote: string;
  savedOrderNumber?: string | undefined;
  savedShareToken?: string | undefined;
  isSaved?: boolean | undefined;
  isSubmitting?: boolean | undefined;
  submitError?: string | null | undefined;
  onSetRemark: (remark: string) => void;
  onApplyCoupon: (code: string) => void;
  onSetOfferNote: (note: string) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onClearCart?: () => void;
  onStartNextOrder?: () => void;
  onBackToProducts: () => void;
  onBackToDetails: () => void;
  onSendWhatsapp: () => void;
  onViewAllCoupons?: () => void;
}

/**
 * Step 3 Review & WhatsApp Send Step (Rule 1 & Rule 3).
 * Code split to keep route files strictly below 600 lines (Rule 2).
 */
export function OrderSendStep({
  selectedStore,
  city,
  agency,
  location,
  visitLocation,
  cartDetails,
  itemCount,
  offers,
  allCoupons,
  appliedCoupon,
  appliedCode,
  offerNote,
  subtotal,
  discount,
  camphorDiscount = 0,
  camphorDiscountRate = 0,
  otherDiscount = 0,
  otherDiscountRate = 0,
  couponDiscount = 0,
  gst,
  gstAfterDiscount,
  total,
  remark,
  shareNote,
  savedOrderNumber,
  savedShareToken,
  isSaved,
  isSubmitting = false,
  submitError,
  onSetRemark,
  onApplyCoupon,
  onSetOfferNote,
  onUpdateQuantity,
  onClearCart,
  onStartNextOrder,
  onBackToProducts,
  onBackToDetails,
  onSendWhatsapp,
  onViewAllCoupons,
}: OrderSendStepProps) {
  const isOrderSaved = Boolean(isSaved || savedOrderNumber || shareNote);
  const hasCoordinates = Boolean(location?.latitude && location?.longitude);

  return (
    <section aria-label="Send order" className="w-full max-w-full overflow-x-hidden lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-x-6 xl:grid-cols-[minmax(0,1fr)_370px] xl:gap-x-8 2xl:grid-cols-[minmax(0,1fr)_390px]">
      <div className="mb-5 hidden sm:block lg:col-span-2 lg:mb-8">
        <div className="app-kicker mb-1.5 flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-primary" /> Step 3 of 3 · Review & Send
        </div>
        <h1 className="app-page-title">
          Send the order
        </h1>
        <p className="app-subtitle mt-1">
          Check the items and GPS visit proof, then share with the sales team.
        </p>
      </div>

      <div className="min-w-0 space-y-3.5 sm:space-y-4">
        {/* Database Save Failure Alert */}
        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div className="min-w-0 text-xs">
              <p className="font-semibold">Order not saved to database</p>
              <p className="mt-0.5 opacity-90">{submitError}</p>
            </div>
          </div>
        )}

        {/* Order Saved Success Banner with Start Next Order */}
        {isOrderSaved && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-foreground">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <p className="text-sm font-semibold">
                    Order {savedOrderNumber || "Saved"} Dispatched!
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Order recorded in system & WhatsApp opened.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {savedOrderNumber && (
                  <a
                    href={resolveApiUrl(`/api/orders/${savedOrderNumber}/excel${savedShareToken ? `?token=${encodeURIComponent(savedShareToken)}` : ""}`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-emerald-600/40 bg-white dark:bg-card px-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors shadow-xs"
                  >
                    <Download className="size-3.5" /> Download Excel (.xlsx)
                  </a>
                )}
                {onStartNextOrder && (
                  <Button
                    size="sm"
                    className="shrink-0 gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer font-semibold shadow-xs"
                    onClick={onStartNextOrder}
                  >
                    <PlusCircle className="size-4" /> Start Next Order
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Outlet & Visit GPS Summary Card */}
        <div className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-xs">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
              <StoreIcon className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">
                {selectedStore?.name ?? "Select a store"}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {[selectedStore?.state, selectedStore?.district, city].filter(Boolean).join(", ")} · {agency}
              </p>
              {selectedStore && (selectedStore.camphorDiscount || selectedStore.otherDiscount) ? (
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {selectedStore.camphorDiscount ? (
                    <span className="inline-flex items-center rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                      Camphor: {selectedStore.camphorDiscount}%
                    </span>
                  ) : null}
                  {selectedStore.otherDiscount ? (
                    <span className="inline-flex items-center rounded bg-blue-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                      Other: {selectedStore.otherDiscount}%
                    </span>
                  ) : null}
                </div>
              ) : null}

              {/* High-accuracy GPS coords display */}
              {hasCoordinates && location ? (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold bg-emerald-500/10 px-2 py-0.5 rounded-md">
                    <Navigation className="size-3" />
                    GPS Verified{location.accuracy > 0 ? ` (±${location.accuracy}m)` : ""}
                  </span>
                  {location.mapsUrl && (
                    <a
                      href={location.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline font-semibold"
                    >
                      <span>Map</span>
                      <ExternalLink className="size-3" />
                    </a>
                  )}
                </div>
              ) : (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <MapPin className="size-3.5 shrink-0" />
                  <span className="truncate">Entry from: {visitLocation || "Location not captured"}</span>
                </p>
              )}
            </div>
            <Button variant="ghost" size="sm" className="shrink-0 text-xs text-primary" onClick={onBackToDetails}>
              Edit
            </Button>
          </div>
        </div>

        {/* Section 1: Items Section Card */}
        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-4 py-3 bg-muted/20">
            <h2 className="text-sm font-semibold">
              {itemCount} {itemCount === 1 ? "item" : "items"}
            </h2>
            <div className="flex items-center gap-2">
              {cartDetails.length > 0 && onClearCart && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs text-muted-foreground hover:text-destructive gap-1 cursor-pointer"
                  onClick={onClearCart}
                  title="Clear all items from this order"
                >
                  <Trash2 className="size-3.5" /> Clear all
                </Button>
              )}
              <Button variant="ghost" size="sm" className="text-xs text-primary cursor-pointer font-medium" onClick={onBackToProducts}>
                Add more
              </Button>
            </div>
          </div>

          {cartDetails.length ? (
            <div className="divide-y divide-border px-4">
              {cartDetails.map((line) => (
                <div key={line.product.id} className="py-3 sm:py-3.5">
                  <div className="flex items-start gap-3">
                    <SafeImage
                      src={line.product.image}
                      alt={line.product.name}
                      width={1024}
                      height={1024}
                      className="size-12 sm:size-14 shrink-0 rounded-lg object-contain p-1 bg-muted/20 border border-border"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {line.product.code && (
                          <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-bold text-foreground">
                            {line.product.code}
                          </span>
                        )}
                        <span className="text-[10px] text-muted-foreground font-medium">
                          {line.product.unit}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-semibold sm:text-sm leading-snug break-words">
                        {line.product.name}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                        {line.quantity} × {formatRupees(line.price?.amount ?? 0)}
                        {(line.price?.gstRate ?? 0) > 0 && ` (+${line.price?.gstRate}% GST)`}
                      </p>
                    </div>

                    {/* Desktop Quantity Stepper & Total */}
                    <div className="hidden sm:flex items-center gap-3 shrink-0">
                      <QuantityStepper
                        label={line.product.name}
                        value={line.quantity}
                        onChange={(next) => onUpdateQuantity(line.product.id, next)}
                      />
                      <span className="w-16 shrink-0 text-right text-xs font-semibold tabular-nums sm:text-sm">
                        {formatRupees(line.lineTotal)}
                      </span>
                    </div>
                  </div>

                  {/* Mobile Quantity Stepper & Total Bar */}
                  <div className="mt-2.5 flex items-center justify-between border-t border-dashed border-border/60 pt-2 pl-0 xs:pl-10 sm:hidden">
                    <QuantityStepper
                      label={line.product.name}
                      value={line.quantity}
                      onChange={(next) => onUpdateQuantity(line.product.id, next)}
                    />
                    <div className="text-right">
                      <span className="text-xs font-bold tabular-nums text-foreground">
                        {formatRupees(line.lineTotal)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="px-5 py-10 text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-full bg-secondary text-muted-foreground">
                <ShoppingBasket className="size-5" />
              </span>
              <p className="mt-3 text-sm font-semibold">Your order is empty</p>
              <Button variant="outline" size="sm" className="mt-3 gap-1.5" onClick={onBackToProducts}>
                <Plus className="size-3.5" /> Add products
              </Button>
            </div>
          )}
        </div>

        {/* Section 2: Coupon Section Card (Mobile Only: lg:hidden) */}
        {cartDetails.length > 0 && (
          <div className="lg:hidden rounded-xl border border-border bg-card p-4 shadow-xs">
            <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Coupons & Offers
            </h3>
            <OffersCard
              offers={offers}
              allCoupons={allCoupons}
              subtotal={subtotal}
              appliedCode={appliedCode || appliedCoupon?.code || ""}
              note={offerNote}
              agency={agency}
              onApply={(code) => {
                onApplyCoupon(code);
                onSetOfferNote("");
              }}
              onViewAllCoupons={onViewAllCoupons}
            />
          </div>
        )}

        {/* Section 3: Summary (Bill Details) Section Card (Mobile Only: lg:hidden) */}
        {cartDetails.length > 0 && (
          <div className="lg:hidden rounded-xl border border-border bg-card p-4 sm:p-5 shadow-xs">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Bill Summary
            </h3>
            <PriceBreakdown
              subtotal={subtotal}
              gst={gst ?? gstAfterDiscount ?? 0}
              total={total}
              discount={discount}
              camphorDiscount={camphorDiscount}
              camphorDiscountRate={camphorDiscountRate}
              otherDiscount={otherDiscount}
              otherDiscountRate={otherDiscountRate}
              couponDiscount={couponDiscount}
              code={appliedCoupon?.code}
            />
          </div>
        )}

        {/* Section 4: Remarks Section Card */}
        <div className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-xs">
          <label htmlFor="order-remark" className="block text-sm font-semibold text-foreground">
            Remark for sales team <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <Textarea
            id="order-remark"
            value={remark}
            onChange={(e) => onSetRemark(e.target.value)}
            maxLength={300}
            rows={3}
            placeholder="e.g. Deliver before Monday, call the manager on arrival"
            className="mt-2.5 resize-y bg-background"
          />
          <p className="mt-1.5 text-right text-[11px] text-muted-foreground">{remark.length}/300</p>
        </div>
      </div>

      {/* Desktop Sticky Total Sidebar */}
      <aside
        aria-label="Order summary & offers"
        className="hidden lg:block lg:sticky lg:top-20 space-y-4 lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto lg:pr-1"
      >
        {/* 1. Order Total Summary & WhatsApp Action Card (Always visible at top) */}
        <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
          <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Order Total
          </h2>
          <PriceBreakdown
            subtotal={subtotal}
            gst={gst ?? gstAfterDiscount ?? 0}
            total={total}
            discount={discount}
            camphorDiscount={camphorDiscount}
            camphorDiscountRate={camphorDiscountRate}
            otherDiscount={otherDiscount}
            otherDiscountRate={otherDiscountRate}
            couponDiscount={couponDiscount}
            code={appliedCoupon?.code}
          />

          <div className="mt-5 space-y-2.5">
            {isOrderSaved && onStartNextOrder && (
              <Button
                className="h-11 sm:h-12 w-full gap-2 text-xs sm:text-sm font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs"
                onClick={onStartNextOrder}
              >
                <PlusCircle className="size-4" /> Start Next Order
              </Button>
            )}
            {isOrderSaved && savedOrderNumber && (
              <a
                href={resolveApiUrl(`/api/orders/${savedOrderNumber}/excel${savedShareToken ? `?token=${encodeURIComponent(savedShareToken)}` : ""}`)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 sm:h-12 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-700 transition-colors shadow-xs"
              >
                <Download className="size-4" /> Download Order Excel (.xlsx)
              </a>
            )}
            <Button
              variant={isOrderSaved ? "outline" : "default"}
              className="h-11 sm:h-12 w-full gap-2 text-xs sm:text-sm font-semibold cursor-pointer shadow-xs"
              disabled={isSubmitting || !cartDetails.length || !selectedStore}
              onClick={onSendWhatsapp}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Saving order...
                </>
              ) : (
                <>
                  <Send className="size-4" /> {isOrderSaved ? "Send again in WhatsApp" : "Send order in WhatsApp"}
                </>
              )}
            </Button>
          </div>
        </div>

        {/* 2. Offers & Coupons Card (Zomato-style trigger strip) */}
        <OffersCard
          offers={offers}
          allCoupons={allCoupons}
          subtotal={subtotal}
          appliedCode={appliedCode || appliedCoupon?.code || ""}
          note={offerNote}
          agency={agency}
          onApply={(code) => {
            onApplyCoupon(code);
            onSetOfferNote("");
          }}
          onViewAllCoupons={onViewAllCoupons}
        />
      </aside>
    </section>
  );
}
