import { Plus, Search, ShoppingBasket, Store as StoreIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductNoBadge } from "@/components/product-no-badge";
import { SafeImage } from "@/components/ui/safe-image";
import { QuantityStepper } from "@/components/quantity-stepper";
import { formatRupees, type Product, type RegionalPrice, type Store } from "@/lib/workspace-data";

interface OrderCatalogStepProps {
  filteredProducts: Product[];
  categories: string[];
  category: string;
  search: string;
  cart: { productId: string; quantity: number; specification?: string | undefined }[];
  selectedStore?: Store | null | undefined;
  onSetSearch: (query: string) => void;
  onSetCategory: (cat: string) => void;
  onBackToDetails?: () => void;
  onOpenProductSheet: (productId: string) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onClearCart?: () => void;
  priceFor: (product: Product) => RegionalPrice | undefined;
  controlsVisible?: boolean;
  onSearchFocusChange?: (focused: boolean) => void;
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
  selectedStore,
  onSetSearch,
  onSetCategory,
  onBackToDetails,
  onOpenProductSheet,
  onUpdateQuantity,
  onClearCart,
  priceFor,
  controlsVisible = true,
  onSearchFocusChange,
}: OrderCatalogStepProps) {
  function scrollCatalogToTop() {
    if (typeof window === "undefined") return;
    const currentY = window.scrollY || window.pageYOffset || document.documentElement?.scrollTop || 0;
    if (currentY <= 0) return;
    try {
      window.scrollTo({ top: 0, behavior: "auto" });
    } catch {
      // Ignore jsdom unimplemented scrollTo error
    }
  }

  function handleSearchChange(nextQuery: string) {
    onSetSearch(nextQuery);
    scrollCatalogToTop();
  }

  function handleCategoryChange(nextCategory: string) {
    onSetCategory(nextCategory);
    scrollCatalogToTop();
  }

  return (
    <section aria-label="Product catalog" className="min-w-0">
      {/* Step Header (Shown on desktop; mobile uses sticky OrderInnerHeader with back button) */}
      <div className="mb-4 hidden sm:flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="app-kicker mb-1.5 flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-primary" /> Step 2 of 3 · Catalog
          </div>
          <h1 className="app-page-title">
            Add products
          </h1>
        </div>

        {/* Selected Store Name Display */}
        {selectedStore && (
          <div className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-card px-3.5 py-1.5 shadow-2xs">
            <StoreIcon className="size-3.5 text-primary shrink-0" />
            <span className="text-xs font-bold text-foreground truncate max-w-[180px] sm:max-w-xs">
              {selectedStore.name}
            </span>
          </div>
        )}
      </div>

      {/* Sticky Search & Horizontal Category Pills Bar (Auto-hides on scroll down, returns on scroll up) */}
      <div
        data-scroll-visible={controlsVisible ? "true" : "false"}
        className={`sticky top-14 z-30 -mx-2 bg-background/95 px-2 py-3 backdrop-blur-md border-b border-border/40 shadow-2xs transition-transform duration-200 ease-out sm:-mx-4 sm:px-4 lg:top-[66px] lg:mx-0 lg:px-0 lg:pt-2 lg:pb-4 ${
          controlsVisible ? "translate-y-0" : "-translate-y-[calc(100%+4.5rem)] pointer-events-none"
        }`}
      >
        <div
          role="search"
          className="grid h-11 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-lg bg-secondary px-3.5 focus-within:ring-2 focus-within:ring-primary/30"
        >
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            aria-label="Search products"
            placeholder="Search name, code, or product no..."
            value={search}
            onFocus={() => onSearchFocusChange?.(true)}
            onBlur={() => onSearchFocusChange?.(false)}
            onChange={(event) => handleSearchChange(event.target.value)}
            className="h-full min-w-0 rounded-none border-0 bg-transparent px-0 text-base shadow-none focus:outline-none sm:text-sm"
          />
          {search && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Clear product search"
              className="size-8 text-muted-foreground hover:text-foreground cursor-pointer"
              onClick={() => handleSearchChange("")}
            >
              <X className="size-4" />
            </Button>
          )}
        </div>

        <div
          className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          aria-label="Filter by category"
        >
          {["All items", ...categories.filter((c) => c && !["all", "all items", "all categories"].includes(c.trim().toLowerCase()))].map((item) => {
            const selectedCat = (category || "").trim().toLowerCase();
            const isAll = item === "All items";
            const isActive = isAll
              ? !selectedCat || ["all", "all items", "all categories"].includes(selectedCat)
              : selectedCat === item.trim().toLowerCase();

            return (
              <Button
                key={item}
                type="button"
                size="sm"
                variant="ghost"
                aria-pressed={isActive}
                className={`h-9 shrink-0 rounded-full border-0 px-3.5 text-xs shadow-none cursor-pointer ${
                  isActive
                    ? "bg-accent font-semibold text-primary hover:bg-accent hover:text-primary"
                    : "bg-muted text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                onClick={() => handleCategoryChange(item)}
              >
                {item}
              </Button>
            );
          })}
        </div>
      </div>

      {/* Product Count Label */}
      <p className="mt-2.5 text-[11px] sm:text-xs text-muted-foreground">
        {filteredProducts.length} {filteredProducts.length === 1 ? "product" : "products"} · Catalog
      </p>

      {/* Visual E-commerce Product Cards Grid (Fully Responsive: xs 2-col, sm 2-col, md 3-col, lg 2-col, xl 3-col, 2xl 4-col) */}
      {filteredProducts.length > 0 ? (
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:gap-3.5 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filteredProducts.map((product) => {
            const cartLine = cart.find((line) => line.productId === product.id);
            const quantity = cartLine?.quantity ?? 0;
            const specification = cartLine?.specification?.trim();
            const price = priceFor(product);

            return (
              <article
                key={product.id}
                onClick={() => onOpenProductSheet(product.id)}
                className="group flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xs transition-all duration-200 hover:border-primary/40 hover:shadow-sm"
              >
                {/* Product Image Tile — full-bleed on mobile (no padding), framed padding on sm+ */}
                <button
                  type="button"
                  className="relative aspect-square h-auto w-full overflow-hidden bg-muted/20 p-0 sm:p-3 hover:bg-muted/40 cursor-pointer text-left flex items-center justify-center border-b border-border/40"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenProductSheet(product.id);
                  }}
                  aria-label={`View ${product.name} details`}
                >
                  {product.productNo && (
                    <ProductNoBadge
                      value={product.productNo}
                      className="pointer-events-none absolute right-1.5 top-1.5 z-10 max-w-[calc(100%-0.75rem)] sm:right-2 sm:top-2 sm:max-w-[calc(100%-1rem)]"
                    />
                  )}
                  <SafeImage
                    src={product.image}
                    alt={product.name}
                    loading="lazy"
                    width={1024}
                    height={1024}
                    fallbackText="No image"
                    className="size-full object-cover sm:object-contain transition-transform duration-300 group-hover:scale-105"
                  />
                </button>

                {/* Card Content with Clear Product Code & Full Name */}
                <div className="flex min-w-0 flex-1 flex-col p-2.5 sm:p-3 md:p-3.5 lg:p-4">
                  <div className="mb-1 flex items-center justify-between gap-1">
                    {product.code ? (
                      <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[9px] sm:text-[10px] font-bold text-foreground shrink-0">
                        {product.code}
                      </span>
                    ) : (
                      <span />
                    )}
                    <span className="truncate text-[9px] sm:text-[10px] text-muted-foreground font-medium">
                      {product.category}
                    </span>
                  </div>
                  <h3
                    className="min-h-8 sm:min-h-9 text-xs sm:text-sm font-semibold leading-snug line-clamp-2 group-hover:text-primary transition-colors"
                    title={product.name}
                  >
                    {product.name}
                  </h3>
                  <p className="mt-1 flex flex-wrap gap-x-1 text-[10px] sm:text-xs leading-4 text-muted-foreground">
                    <span className="whitespace-nowrap">Per unit</span>
                    <span aria-hidden="true">·</span>
                    <span className="whitespace-nowrap">{product.unit}</span>
                  </p>
                  {specification && (
                    <p
                      className="mt-1.5 truncate rounded bg-primary/5 px-1.5 py-0.5 text-[10px] font-medium text-primary"
                      title={specification}
                    >
                      Spec: {specification}
                    </p>
                  )}

                  <div className="mt-auto pt-2 sm:pt-2.5">
                    <div className="flex items-baseline justify-between gap-1.5">
                      <span className="truncate text-[11px] sm:text-xs text-muted-foreground">Price</span>
                      <div className="min-w-0 text-right">
                        <span className="text-xs sm:text-sm md:text-base font-bold tabular-nums text-foreground">
                          {price ? formatRupees(price.amount) : "Not set"}
                        </span>
                        {price && (price.gstRate ?? 0) > 0 && (
                          <span className="block text-[9px] sm:text-[10px] leading-tight text-muted-foreground font-medium">
                            +{price.gstRate / 2}% CGST + {price.gstRate / 2}% SGST ({formatRupees(price.amount * (1 + price.gstRate / 100))})
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Prevent clicks on + Add / stepper from opening product modal */}
                    <div className="mt-2.5 sm:mt-3" onClick={(e) => e.stopPropagation()}>
                      {quantity > 0 ? (
                        <QuantityStepper
                          variant="card"
                          label={product.name}
                          value={quantity}
                          onChange={(next) => onUpdateQuantity(product.id, next)}
                        />
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 sm:h-9 w-full gap-1.5 text-xs sm:text-sm font-semibold cursor-pointer border-primary/40 text-primary hover:border-primary hover:bg-primary/10 transition-colors"
                          disabled={!price}
                          onClick={() => onUpdateQuantity(product.id, 1)}
                        >
                          <Plus className="size-3.5 sm:size-4 stroke-[2.25]" />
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
          <p className="mt-3 text-sm font-semibold">
            {search || category !== "All items"
              ? "No matching products found"
              : "No priced products available for this outlet"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {search || category !== "All items"
              ? "Try clearing your search or choosing another category"
              : "Prices have not been configured for this outlet or region yet."}
          </p>
        </div>
      )}
    </section>
  );
}
