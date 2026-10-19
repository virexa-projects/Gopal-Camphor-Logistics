import React from "react";
import { Search, ShoppingBasket, ShoppingCart, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QuantityStepper } from "@/components/quantity-stepper";
import { formatRupees, type Product, type RegionalPrice } from "@/lib/workspace-data";

interface OrderCatalogStepProps {
  filteredProducts: Product[];
  categories: string[];
  category: string;
  search: string;
  cart: { productId: string; quantity: number }[];
  onSetSearch: (query: string) => void;
  onSetCategory: (cat: string) => void;
  onBackToDetails: () => void;
  onOpenProductSheet: (productId: string) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  priceFor: (product: Product) => RegionalPrice | undefined;
}

/**
 * Step 2: Product Catalog & Visual Product Cards Grid (Rule 1 & Rule 3).
 * Restores the authentic previous 2-column e-commerce grid with aspect-[4/3] product cards.
 * Extracted into dedicated modular component to enforce Rule 2 (<600 lines).
 */
export function OrderCatalogStep({
  filteredProducts,
  categories,
  category,
  search,
  cart,
  onSetSearch,
  onSetCategory,
  onBackToDetails,
  onOpenProductSheet,
  onUpdateQuantity,
  priceFor,
}: OrderCatalogStepProps) {
  return (
    <section aria-label="Product catalog" className="min-w-0">
      {/* Step Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="mb-1.5 flex items-center gap-2 text-[10px] font-semibold text-primary sm:text-xs">
            <span className="size-1.5 rounded-full bg-primary" /> STEP 2 OF 3
          </div>
          <h1 className="font-display text-[23px] font-semibold leading-tight sm:text-[28px]">
            Add products
          </h1>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="text-xs cursor-pointer"
          onClick={onBackToDetails}
        >
          Change outlet
        </Button>
      </div>

      {/* Sticky Search & Horizontal Category Pills Bar */}
      <div className="sticky top-0 z-20 -mx-4 bg-background/95 px-4 py-3 backdrop-blur lg:mx-0 lg:px-0 lg:pt-2 lg:pb-4">
        <div
          role="search"
          className="grid h-11 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-lg bg-secondary px-3.5 focus-within:ring-2 focus-within:ring-primary/30"
        >
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            aria-label="Search products"
            placeholder="Search products"
            value={search}
            onChange={(event) => onSetSearch(event.target.value)}
            className="h-full min-w-0 rounded-none border-0 bg-transparent px-0 text-sm shadow-none focus:outline-none"
          />
          {search && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Clear product search"
              className="size-8 text-muted-foreground hover:text-foreground cursor-pointer"
              onClick={() => onSetSearch("")}
            >
              <X className="size-4" />
            </Button>
          )}
        </div>

        <div
          className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          aria-label="Filter by category"
        >
          {["All items", ...categories].map((item) => (
            <Button
              key={item}
              type="button"
              size="sm"
              variant="ghost"
              aria-pressed={category === item}
              className={`h-9 shrink-0 rounded-full border-0 px-3.5 text-xs shadow-none cursor-pointer ${
                category === item
                  ? "bg-accent font-semibold text-primary hover:bg-accent hover:text-primary"
                  : "bg-muted text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}
              onClick={() => onSetCategory(item)}
            >
              {item}
            </Button>
          ))}
        </div>
      </div>

      {/* Product Count Label */}
      <p className="mt-3 text-[11px] text-muted-foreground">
        {filteredProducts.length} {filteredProducts.length === 1 ? "product" : "products"} · Catalog
      </p>

      {/* Previous Visual E-commerce Product Cards Grid */}
      {filteredProducts.length > 0 ? (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:gap-4 lg:mt-4 2xl:grid-cols-3">
          {filteredProducts.map((product) => {
            const quantity = cart.find((line) => line.productId === product.id)?.quantity ?? 0;
            const price = priceFor(product);

            return (
              <article
                key={product.id}
                className="group flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-card transition-colors hover:border-ring/40"
              >
                {/* Product Image Tile with Category and Quantity Badges */}
                <button
                  type="button"
                  className="relative aspect-[4/3] h-auto w-full overflow-hidden rounded-none bg-muted p-0 hover:bg-muted cursor-pointer text-left"
                  onClick={() => onOpenProductSheet(product.id)}
                  aria-label={`View ${product.name} details`}
                >
                  <img
                    src={product.image}
                    alt={product.name}
                    loading="lazy"
                    width={1024}
                    height={1024}
                    className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <span className="absolute left-2 top-2 rounded-full bg-background/90 px-2 py-0.5 text-[10px] font-semibold text-muted-foreground backdrop-blur shadow-xs">
                    {product.category}
                  </span>
                  <div className="absolute right-2 top-2 flex items-center gap-1.5">
                    {product.code && (
                      <span className="rounded-full border border-border/60 bg-background/90 px-2 py-0.5 text-[10px] font-mono font-bold tracking-tight text-foreground backdrop-blur shadow-xs">
                        {product.code}
                      </span>
                    )}
                    {quantity > 0 && (
                      <span className="grid min-w-5 place-items-center rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground shadow-xs">
                        {quantity}
                      </span>
                    )}
                  </div>
                </button>

                {/* Card Content */}
                <div className="flex min-w-0 flex-1 flex-col p-2.5 sm:p-3 lg:p-4">
                  <h3 className="min-h-9 text-xs font-semibold leading-[18px] sm:text-sm line-clamp-2">
                    {product.name}
                  </h3>
                  <p className="mt-1 flex flex-wrap gap-x-1 text-[10px] leading-4 text-muted-foreground sm:text-xs">
                    <span className="whitespace-nowrap">Per unit</span>
                    <span aria-hidden="true">·</span>
                    <span className="whitespace-nowrap">{product.unit}</span>
                  </p>

                  <div className="mt-auto pt-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-xs text-muted-foreground">Price</span>
                      <span className="shrink-0 text-sm font-bold tabular-nums sm:text-base">
                        {price ? formatRupees(price.amount) : "Not set"}
                      </span>
                    </div>

                    <div className="mt-3">
                      {quantity > 0 ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-primary">In cart</span>
                          <QuantityStepper
                            label={product.name}
                            value={quantity}
                            onChange={(next) => onUpdateQuantity(product.id, next)}
                          />
                        </div>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 w-full gap-1.5 text-xs font-semibold cursor-pointer"
                          disabled={!price}
                          onClick={() => onUpdateQuantity(product.id, 1)}
                        >
                          <ShoppingCart className="size-3.5" />
                          <span>Add</span>
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="my-8 rounded-xl border border-dashed border-border py-10 text-center bg-card/30">
          <ShoppingBasket className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-3 text-sm font-semibold">No matching products found</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Try clearing your search or choosing another category
          </p>
        </div>
      )}
    </section>
  );
}
