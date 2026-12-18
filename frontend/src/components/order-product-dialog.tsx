import { useState, useEffect, useRef } from "react";
import { Minus, Plus, ShoppingCart, X } from "lucide-react";
import { parseDecimalQty, roundQty, sanitizeDecimalInput, stepQty } from "@/lib/quantity";
import { splitCgstSgst } from "@/lib/orders";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ProductNoBadge } from "@/components/product-no-badge";
import { ProductGallery } from "@/components/product-gallery";
import { productPhotos } from "@/lib/product-photos";
import { formatRupees, type Product, type RegionalPrice } from "@/lib/workspace-data";

interface OrderProductDialogProps {
  product: Product | null;
  price: RegionalPrice | undefined;
  quantity: number;
  specification?: string | undefined;
  inCart: boolean;
  onQuantityChange: (qty: number) => void;
  onSpecificationChange?: ((spec: string) => void) | undefined;
  onConfirm: (quantity?: number, specification?: string) => void;
  onClose: () => void;
}

/**
 * Order Product Detail Modal (Rule 1 & Rule 3).
 * Opens when a marketing user selects a product card area outside the Add stepper in Step 2.
 */
export function OrderProductDialog({
  product,
  price,
  quantity,
  specification = "",
  inCart,
  onQuantityChange,
  onSpecificationChange,
  onConfirm,
  onClose,
}: OrderProductDialogProps) {
  const [localInput, setLocalInput] = useState<string>(String(quantity || 1));
  const [localSpec, setLocalSpec] = useState<string>(specification);
  const localInputRef = useRef(localInput);
  localInputRef.current = localInput;
  const lastProductIdRef = useRef<string | undefined>(product?.id);

  useEffect(() => {
    const productChanged = lastProductIdRef.current !== product?.id;
    lastProductIdRef.current = product?.id;
    if (productChanged) {
      setLocalInput(String(quantity || 1));
      setLocalSpec(specification);
      return;
    }
    const cur = localInputRef.current;
    if (cur.endsWith(".") || cur === "") return;
    if (parseDecimalQty(cur) !== (quantity || 1)) {
      setLocalInput(String(quantity || 1));
    }
  }, [quantity, specification, product?.id]);

  // Bulletproof background scroll lock for mobile & desktop viewports (Rule 1 & Rule 6)
  useEffect(() => {
    if (!product) return;
    const scrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
    const originalBodyOverflow = document.body.style.overflow;
    const originalBodyPosition = document.body.style.position;
    const originalBodyTop = document.body.style.top;
    const originalBodyWidth = document.body.style.width;
    const originalHtmlOverflow = document.documentElement.style.overflow;
    const originalHtmlOverscroll = document.documentElement.style.overscrollBehavior;

    document.documentElement.style.overflow = "hidden";
    document.documentElement.style.overscrollBehavior = "none";
    document.body.style.overflow = "hidden";
    document.body.style.position = "fixed";
    document.body.style.top = `-${scrollY}px`;
    document.body.style.left = "0";
    document.body.style.right = "0";
    document.body.style.width = "100%";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.documentElement.style.overflow = originalHtmlOverflow;
      document.documentElement.style.overscrollBehavior = originalHtmlOverscroll;
      document.body.style.overflow = originalBodyOverflow;
      document.body.style.position = originalBodyPosition;
      document.body.style.top = originalBodyTop;
      document.body.style.left = "";
      document.body.style.right = "";
      document.body.style.width = originalBodyWidth;
      window.scrollTo(0, scrollY);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [product, onClose]);

  if (!product) return null;

  const handleDecrement = () => {
    const current = parseDecimalQty(localInput) ?? (quantity || 1);
    const next = current > 1 ? Math.max(0.1, roundQty(current - 1)) : stepQty(current, -0.1, 0.1, 99999);
    setLocalInput(String(next));
    onQuantityChange(next);
  };

  const handleIncrement = () => {
    const current = parseDecimalQty(localInput) ?? (quantity || 1);
    const next = stepQty(current, 1, 0.1, 99999);
    setLocalInput(String(next));
    onQuantityChange(next);
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const clean = sanitizeDecimalInput(event.target.value);
    setLocalInput(clean);

    if (clean !== "" && !clean.endsWith(".")) {
      const parsed = parseDecimalQty(clean);
      if (parsed !== null && parsed > 0) {
        onQuantityChange(parsed);
      }
    }
  };

  const handleBlur = () => {
    const parsed = parseDecimalQty(localInput);
    if (parsed === null || parsed <= 0) {
      setLocalInput("1");
      onQuantityChange(1);
    } else {
      setLocalInput(String(parsed));
      onQuantityChange(parsed);
    }
  };

  const handleConfirm = () => {
    const parsed = parseDecimalQty(localInput);
    const finalQty = parsed !== null && parsed > 0 ? parsed : 1;
    setLocalInput(String(finalQty));
    onQuantityChange(finalQty);

    // Dismiss virtual keyboard on mobile by blurring focused element
    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    onConfirm(finalQty, localSpec.trim());
  };

  const unitPrice = price?.amount ?? 0;
  const gstRate = price?.gstRate ?? 0;
  const parsedQuantity = parseDecimalQty(localInput) ?? (quantity || 1);
  const unitGst = unitPrice * (gstRate / 100);
  const unitPriceWithGst = unitPrice + unitGst;
  const totalAmountWithGst = unitPriceWithGst * parsedQuantity;
  const totalGstAmount = unitGst * parsedQuantity;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40 backdrop-blur-sm p-0 overscroll-none sm:items-center sm:p-4 touch-none"
      role="presentation"
      onClick={onClose}
      onTouchMove={(e) => {
        if (e.target === e.currentTarget) {
          e.preventDefault();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${product.name} details`}
        className="relative flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-border bg-background shadow-2xl sm:max-h-[85vh] sm:max-w-3xl sm:flex-row sm:rounded-2xl overscroll-contain touch-auto"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Scrollable Container (Mobile: gallery + content scroll together; Desktop: side-by-side) */}
        <div className="flex flex-1 flex-col overflow-y-auto overscroll-contain sm:flex-row sm:overflow-hidden">
          {/* Left Column / Image Gallery */}
          <div className="relative sm:flex sm:w-[46%] sm:shrink-0 sm:flex-col sm:justify-center sm:border-r sm:border-border">
            <ProductGallery key={product.id} images={productPhotos(product)} name={product.name} />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close product details"
              className="absolute right-3 top-3 size-9 rounded-full bg-background/90 backdrop-blur sm:hidden cursor-pointer"
              onClick={onClose}
            >
              <X className="size-4" />
            </Button>
            <div className="absolute left-3 top-3 flex items-center gap-1.5 sm:hidden">
              <span className="rounded-full bg-background/90 px-2.5 py-1 text-[10px] font-semibold text-muted-foreground backdrop-blur">
                {product.category}
              </span>
              {product.code && (
                <span className="rounded-full border border-border/60 bg-background/90 px-2 py-0.5 text-[10px] font-mono font-bold text-foreground backdrop-blur">
                  {product.code}
                </span>
              )}
            </div>
            {product.productNo && (
              <ProductNoBadge
                value={product.productNo}
                className="pointer-events-none absolute right-14 top-3 z-10 max-w-[42%] sm:right-3 sm:top-3 sm:max-w-[calc(100%-1.5rem)]"
              />
            )}
          </div>

          {/* Right Column / Product Information & Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleConfirm();
            }}
            className="relative flex flex-1 flex-col px-5 pt-4 pb-4 sm:justify-between sm:overflow-y-auto sm:px-8 sm:py-8"
          >
            <div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close product details"
                className="absolute right-4 top-4 hidden size-9 rounded-full sm:inline-flex cursor-pointer hover:bg-muted"
                onClick={onClose}
              >
                <X className="size-4" />
              </Button>
              <div className="mb-3 hidden w-fit items-center gap-2 sm:flex">
                <span className="rounded-full bg-secondary px-2.5 py-1 text-[10px] font-semibold text-muted-foreground">
                  {product.category}
                </span>
                {product.code && (
                  <span className="rounded-full border border-border/60 bg-muted/60 px-2.5 py-0.5 text-[10px] font-mono font-bold text-foreground">
                    {product.code}
                  </span>
                )}
                {product.productNo && (
                  <ProductNoBadge value={product.productNo} />
                )}
              </div>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-semibold leading-tight sm:text-2xl">{product.name}</h2>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">{product.description}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-lg font-bold tabular-nums sm:text-2xl text-foreground">
                    {price ? formatRupees(price.amount) : "Price not set"}
                  </p>
                  <p className="text-[10px] text-muted-foreground font-medium">per unit (excl. GST)</p>
                </div>
              </div>
              {price && gstRate > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/60 px-3 py-1.5 text-xs">
                  <span className="text-muted-foreground">
                    + {gstRate / 2}% CGST ({formatRupees(splitCgstSgst(unitGst).cgst)}) + {gstRate / 2}% SGST ({formatRupees(splitCgstSgst(unitGst).sgst)})
                  </span>
                  <span className="font-semibold text-foreground">
                    = {formatRupees(unitPriceWithGst)} / unit (incl. GST)
                  </span>
                </div>
              )}

              <div className="mt-4 border-t border-border pt-4">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                  <p className="text-xs font-semibold">
                    Quantity <span className="font-normal text-muted-foreground">(units)</span>
                  </p>
                  <p className="text-[11px] text-muted-foreground">1 unit · {product.unit}</p>
                </div>
                <div className="mt-2.5 flex items-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-11 shrink-0 rounded-full cursor-pointer"
                    aria-label={`Remove one ${product.name}`}
                    onClick={handleDecrement}
                  >
                    <Minus className="size-4" />
                  </Button>
                  <Input
                    type="text"
                    inputMode="decimal"
                    enterKeyHint="done"
                    value={localInput}
                    aria-label={`${product.name} quantity`}
                    onChange={handleInputChange}
                    onBlur={handleBlur}
                    onFocus={(e) => {
                      const input = e.target;
                      const len = input.value.length;
                      input.setSelectionRange(len, len);
                      setTimeout(() => {
                        input.scrollIntoView({ behavior: "smooth", block: "center" });
                      }, 200);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        (e.target as HTMLInputElement).blur();
                        handleConfirm();
                      }
                    }}
                    className="h-12 flex-1 rounded-md text-center text-lg font-bold tabular-nums"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-11 shrink-0 rounded-full cursor-pointer"
                    aria-label={`Add one ${product.name}`}
                    onClick={handleIncrement}
                  >
                    <Plus className="size-4" />
                  </Button>
                </div>
              </div>

              {price && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground px-1">
                  <span>
                    {parsedQuantity} × {formatRupees(unitPrice)} (+{formatRupees(splitCgstSgst(totalGstAmount).cgst)} CGST + {formatRupees(splitCgstSgst(totalGstAmount).sgst)} SGST)
                  </span>
                  <span className="font-bold text-foreground tabular-nums">
                    Total: {formatRupees(totalAmountWithGst)}
                  </span>
                </div>
              )}

              {/* Per-Product Specification Textarea */}
              <div className="mt-4 border-t border-border pt-3.5">
                <label
                  htmlFor="product-line-specification"
                  className="mb-1.5 flex items-center justify-between text-xs font-semibold text-foreground"
                >
                  <span>
                    Specification <span className="font-normal text-muted-foreground">(optional)</span>
                  </span>
                  <span className="text-[10px] font-normal text-muted-foreground tabular-nums">
                    {localSpec.length}/500
                  </span>
                </label>
                <Textarea
                  id="product-line-specification"
                  rows={2}
                  maxLength={500}
                  value={localSpec}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setLocalSpec(nextVal);
                    onSpecificationChange?.(nextVal);
                  }}
                  placeholder={`Add packing, weight, or delivery specification for ${product.name}...`}
                  className="min-h-[64px] resize-y text-xs sm:text-sm"
                />
              </div>
            </div>

            {/* Desktop CTA Button */}
            <div className="hidden sm:block mt-4">
              <Button
                type="submit"
                className="h-12 w-full justify-between text-sm font-semibold cursor-pointer shadow-sm"
                disabled={!price}
              >
                <span className="flex items-center gap-2">
                  <ShoppingCart className="size-4" />
                  {inCart ? "Update cart" : "Add to cart"}
                </span>
                <span className="tabular-nums font-bold">
                  {formatRupees(totalAmountWithGst)}
                </span>
              </Button>
            </div>
          </form>
        </div>

        {/* Mobile Sticky Bottom CTA Bar (Rule 1 & Rule 6) */}
        <div className="shrink-0 sticky bottom-0 z-20 border-t border-border bg-background/98 backdrop-blur-md px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:hidden shadow-[0_-4px_16px_rgba(0,0,0,0.06)]">
          <Button
            type="button"
            className="h-12 w-full justify-between text-sm font-semibold cursor-pointer shadow-md"
            onClick={handleConfirm}
            disabled={!price}
          >
            <span className="flex items-center gap-2">
              <ShoppingCart className="size-4" />
              {inCart ? "Update cart" : "Add to cart"}
            </span>
            <span className="tabular-nums font-bold">
              {formatRupees(totalAmountWithGst)}
            </span>
          </Button>
        </div>
      </div>
    </div>
  );
}
