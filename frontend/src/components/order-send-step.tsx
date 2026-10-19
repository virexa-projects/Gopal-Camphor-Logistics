import React from "react";
import {
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Navigation,
  Plus,
  Send,
  ShoppingBasket,
  Store as StoreIcon,
  ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatRupees, type Store } from "@/lib/workspace-data";
import { QuantityStepper } from "@/components/quantity-stepper";
import { OffersCard, PriceBreakdown } from "@/components/order-offers";
import type { Coupon } from "@/lib/coupons";
import type { AccurateLocation } from "@/lib/use-accurate-geolocation";

interface CartDetailItem {
  productId: string;
  quantity: number;
  product: { id: string; name: string; unit: string; image: string };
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
  appliedCoupon: Coupon | null;
  offerNote: string;
  subtotal: number;
  discount: number;
  gstAfterDiscount: number;
  total: number;
  remark: string;
  shareNote: string;
  onSetRemark: (remark: string) => void;
  onApplyCoupon: (code: string) => void;
  onSetOfferNote: (note: string) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onBackToProducts: () => void;
  onBackToDetails: () => void;
  onSendWhatsapp: () => void;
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
  appliedCoupon,
  offerNote,
  subtotal,
  discount,
  gstAfterDiscount,
  total,
  remark,
  shareNote,
  onSetRemark,
  onApplyCoupon,
  onSetOfferNote,
  onUpdateQuantity,
  onBackToProducts,
  onBackToDetails,
  onSendWhatsapp,
}: OrderSendStepProps) {
  const hasCoordinates = Boolean(location?.latitude && location?.longitude);

  return (
    <section aria-label="Send order" className="lg:grid lg:grid-cols-[minmax(0,1fr)_256px] lg:items-start lg:gap-x-6 xl:grid-cols-[minmax(0,1fr)_288px] xl:gap-x-8">
      <div className="mb-5 lg:col-span-2 lg:mb-8">
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 mb-2 inline-flex h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
          onClick={onBackToProducts}
        >
          <ArrowLeft className="size-4" /> Back to products
        </Button>
        <div className="mb-1.5 flex items-center gap-2 text-[10px] font-semibold text-primary sm:text-xs">
          <span className="size-1.5 rounded-full bg-primary" /> STEP 3 OF 3
        </div>
        <h1 className="font-display text-[23px] font-semibold leading-tight sm:text-[28px]">
          Send the order
        </h1>
        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
          Check the items and GPS visit proof, then share with the sales team.
        </p>
      </div>

      <div className="min-w-0">
        {/* Outlet & Visit GPS Summary Card */}
        <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
              <StoreIcon className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">
                {selectedStore?.name ?? "Select a store"} · {selectedStore?.area ?? ""}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {[selectedStore?.state, selectedStore?.district, city].filter(Boolean).join(", ")} · {agency}
              </p>

              {/* High-accuracy GPS coords display */}
              {hasCoordinates && location ? (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 font-mono text-emerald-600 dark:text-emerald-400 font-semibold bg-emerald-500/10 px-2 py-0.5 rounded-md">
                    <Navigation className="size-3" />
                    {location.latitude.toFixed(6)}°, {location.longitude.toFixed(6)}° (±{location.accuracy}m)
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

        {/* Order Lines */}
        <div className="mt-4 rounded-lg border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold">
              {itemCount} {itemCount === 1 ? "item" : "items"}
            </h2>
            <Button variant="ghost" size="sm" className="text-xs text-primary" onClick={onBackToProducts}>
              Add more
            </Button>
          </div>

          {cartDetails.length ? (
            <div className="divide-y divide-border px-4">
              {cartDetails.map((line) => (
                <div key={line.product.id} className="flex items-center gap-3 py-3">
                  <img
                    src={line.product.image}
                    alt=""
                    width={1024}
                    height={1024}
                    className="size-11 shrink-0 rounded-md object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold sm:text-sm">{line.product.name}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                      {line.quantity} × {formatRupees(line.price?.amount ?? 0)}
                    </p>
                  </div>
                  <QuantityStepper
                    label={line.product.name}
                    value={line.quantity}
                    onChange={(next) => onUpdateQuantity(line.product.id, next)}
                  />
                  <span className="w-16 shrink-0 text-right text-xs font-semibold tabular-nums sm:text-sm">
                    {formatRupees(line.lineTotal)}
                  </span>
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

          {cartDetails.length > 0 && (
            <div className="border-t border-border px-4 py-4 lg:hidden">
              <OffersCard
                offers={offers}
                subtotal={subtotal}
                appliedCode={appliedCoupon?.code ?? ""}
                note={offerNote}
                onApply={(code) => {
                  onApplyCoupon(code);
                  onSetOfferNote("");
                }}
              />
              <PriceBreakdown
                subtotal={subtotal}
                gst={gstAfterDiscount}
                total={total}
                discount={discount}
                code={appliedCoupon?.code}
              />
            </div>
          )}

          <div className="border-t border-border px-4 py-4">
            <label htmlFor="order-remark" className="text-sm font-semibold">
              Remark for sales team <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <Textarea
              id="order-remark"
              value={remark}
              onChange={(e) => onSetRemark(e.target.value)}
              maxLength={300}
              rows={3}
              placeholder="e.g. Deliver before Monday, call the manager on arrival"
              className="mt-2 resize-y"
            />
            <p className="mt-1 text-right text-[11px] text-muted-foreground">{remark.length}/300</p>
          </div>
        </div>
      </div>

      {/* Desktop Sticky Total Sidebar */}
      <div className="lg:sticky lg:top-24 lg:border-l lg:border-border lg:pl-5 xl:pl-6">
        <div className="hidden lg:block">
          <OffersCard
            offers={offers}
            subtotal={subtotal}
            appliedCode={appliedCoupon?.code ?? ""}
            note={offerNote}
            onApply={(code) => {
              onApplyCoupon(code);
              onSetOfferNote("");
            }}
          />
          <h2 className="mb-5 text-lg font-semibold">Order total</h2>
          <PriceBreakdown
            subtotal={subtotal}
            gst={gstAfterDiscount}
            total={total}
            discount={discount}
            code={appliedCoupon?.code}
          />
        </div>

        <p className="mt-4 rounded-md border border-warning/20 bg-warning/5 px-3 py-2.5 text-xs leading-5 text-muted-foreground">
          Confirming saves the order with verified GPS coordinates and opens WhatsApp for instant sharing.
        </p>

        {shareNote && (
          <p role="status" className="mt-3 flex items-start gap-2 rounded-md bg-emerald-500/10 px-3 py-2.5 text-xs leading-5 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" /> {shareNote}
          </p>
        )}

        <div className="mt-5 space-y-2.5">
          <Button
            className="hidden h-12 w-full gap-2 text-sm font-semibold lg:flex cursor-pointer"
            disabled={!cartDetails.length || !selectedStore}
            onClick={onSendWhatsapp}
          >
            <Send className="size-4" /> Send order in WhatsApp
          </Button>
        </div>
      </div>
    </section>
  );
}
