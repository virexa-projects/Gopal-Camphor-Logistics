import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductPricesPanel } from "@/components/product-prices-panel";
import { ALL_DISTRICTS, formatRupees, priceDistrict } from "@/lib/workspace-data";
import type { Product, RegionalPrice } from "@/lib/workspace-data";
import type { diffPriceRows } from "@/lib/price-rows";

/** Read-only summary of one product's prices inside the product editor, with one "Manage prices" entry point. */
export function ProductPriceList({ product, products, prices, states, districts, agencies, onSave }: {
  product: Product;
  products: Product[];
  prices: RegionalPrice[];
  states: string[];
  districts: string[];
  agencies: string[];
  onSave: (changes: ReturnType<typeof diffPriceRows>, productName: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const rows = prices.filter((price) => price.productId === product.id);

  return (
    <section className="rounded-md border border-border">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2.5 last:border-b-0">
        <div><h3 className="text-sm font-semibold">Prices</h3><p className="text-[11px] text-muted-foreground">{rows.length ? `${rows.length} price${rows.length === 1 ? "" : "s"} set` : "No price yet — staff will see \"Price not set\""}</p></div>
        <Button type="button" size="sm" variant="outline" className="gap-1.5" onClick={() => setOpen(true)}><Pencil className="size-3.5" />Manage prices</Button>
      </div>
      {rows.map((price) => (
        <div key={price.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-3 py-2.5 last:border-b-0">
          <span className="min-w-0">
            <span className="block truncate text-sm text-foreground">{price.state} · {priceDistrict(price) === ALL_DISTRICTS ? "All districts" : priceDistrict(price)}</span>
            <span className="block truncate text-xs text-muted-foreground">{price.agency}</span>
          </span>
          <span className="text-right text-sm font-semibold tabular-nums">{formatRupees(price.amount)}<span className="block text-[11px] font-normal text-muted-foreground">{price.gstRate}% GST</span></span>
        </div>
      ))}
      <ProductPricesPanel open={open} productId={product.id} products={products} prices={prices} states={states} districts={districts} agencies={agencies} onClose={() => setOpen(false)} onSave={onSave} />
    </section>
  );
}
