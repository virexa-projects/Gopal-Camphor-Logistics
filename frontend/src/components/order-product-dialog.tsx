import { useState, useEffect } from "react";
import { Minus, Plus, ShoppingCart, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProductGallery } from "@/components/product-gallery";
import { productPhotos } from "@/lib/product-photos";
import { formatRupees, type Product, type RegionalPrice } from "@/lib/workspace-data";

interface OrderProductDialogProps {
  product: Product | null;
  price: RegionalPrice | undefined;
  quantity: number;
  inCart: boolean;
  onQuantityChange: (qty: number) => void;
  onConfirm: () => void;
  onClose: () => void;
}

/**
 * Order Product Detail Modal (Rule 1 & Rule 3).
 * Opens when a marketing user selects a product from the catalog in Step 2.
 */
export function OrderProductDialog({
  product,
  price,
  quantity,
  inCart,
  onQuantityChange,
  onConfirm,
  onClose,
}: OrderProductDialogProps) {
  const [localInput, setLocalInput] = useState<string>(String(quantity || 1));

  useEffect(() => {
    setLocalInput(String(quantity || 1));
  }, [quantity, product?.id]);

  if (!product) return null;

  const handleDecrement = () => {
    const current = parseInt(localInput, 10) || quantity || 1;
    const next = Math.max(1, current - 1);
    setLocalInput(String(next));
    onQuantityChange(next);
  };

  const handleIncrement = () => {
    const current = parseInt(localInput, 10) || quantity || 1;
    const next = current + 1;
    setLocalInput(String(next));
    onQuantityChange(next);
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const clean = event.target.value.replace(/\D/g, "");
    setLocalInput(clean);

    if (clean !== "") {
      const parsed = parseInt(clean, 10);
      if (!isNaN(parsed) && parsed >= 1) {
        onQuantityChange(parsed);
      }
    }
  };

  const handleBlur = () => {
    if (!localInput || parseInt(localInput, 10) < 1) {
      setLocalInput("1");
      onQuantityChange(1);
    } else {
      const parsed = parseInt(localInput, 10);
      setLocalInput(String(parsed));
      onQuantityChange(parsed);
    }
  };

  const handleConfirm = () => {
    if (!localInput || parseInt(localInput, 10) < 1) {
      onQuantityChange(1);
    } else {
      onQuantityChange(parseInt(localInput, 10));
    }
    onConfirm();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-sm"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${product.name} details`}
        className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] w-full max-w-xl flex-col overflow-y-auto rounded-t-2xl border border-border bg-background pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:inset-0 sm:m-auto sm:h-fit sm:max-h-[85vh] sm:max-w-3xl sm:flex-row sm:overflow-hidden sm:rounded-2xl sm:pb-0"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="relative sm:flex sm:w-[46%] sm:shrink-0 sm:flex-col sm:justify-center sm:border-r sm:border-border">
          <ProductGallery key={product.id} images={productPhotos(product)} name={product.name} />
          <Button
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
        </div>

        <div className="relative px-5 pt-4 sm:flex sm:min-w-0 sm:flex-1 sm:flex-col sm:justify-center sm:overflow-y-auto sm:px-8 sm:py-8">
          <Button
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
          </div>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold leading-tight sm:text-2xl">{product.name}</h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{product.description}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-lg font-bold tabular-nums sm:text-2xl">
                {price ? formatRupees(price.amount) : "Price not set"}
              </p>
              <p className="text-[10px] text-muted-foreground">per unit</p>
            </div>
          </div>
          {(price?.gstRate ?? 0) > 0 && (
            <p className="mt-2 text-[11px] text-muted-foreground">
              + {price?.gstRate}% GST applies
            </p>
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
                className="size-11 shrink-0 rounded-full"
                aria-label={`Remove one ${product.name}`}
                onClick={handleDecrement}
              >
                <Minus className="size-4" />
              </Button>
              <Input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={localInput}
                aria-label={`${product.name} quantity`}
                onChange={handleInputChange}
                onBlur={handleBlur}
                onFocus={(e) => e.target.select()}
                className="h-12 flex-1 rounded-md text-center text-lg font-bold tabular-nums"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-11 shrink-0 rounded-full"
                aria-label={`Add one ${product.name}`}
                onClick={handleIncrement}
              >
                <Plus className="size-4" />
              </Button>
            </div>
          </div>

          <Button
            className="mt-4 h-12 w-full justify-between text-sm font-semibold cursor-pointer"
            onClick={handleConfirm}
            disabled={!price}
          >
            <span className="flex items-center gap-2">
              <ShoppingCart className="size-4" />
              {inCart ? "Update cart" : "Add to cart"}
            </span>
            <span className="tabular-nums">
              {formatRupees((price?.amount ?? 0) * (parseInt(localInput, 10) || quantity || 1))}
            </span>
          </Button>
        </div>
      </div>
    </div>
  );
}
