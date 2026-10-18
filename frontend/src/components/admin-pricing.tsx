import * as React from "react";
import { Plus, Settings2, Pencil, Check } from "lucide-react";
import {
  MONEY,
  ROW_CLASS,
  ROW_INTERACTIVE,
  TableEmpty,
  TableFilter,
  TableHead,
  TablePager,
  TableScroll,
  TableSearch,
  TableShell,
  TableSummary,
  TableToolbar,
} from "@/components/admin-table";
import { Button } from "@/components/ui/button";
import { ProductPricesPanel } from "@/components/product-prices-panel";
import type { diffPriceRows } from "@/lib/price-rows";
import {
  ALL_AGENCIES,
  ALL_DISTRICTS,
  formatRupees,
  priceDistrict,
  sampleAgencies,
  sampleStates,
  useWorkspaceData,
} from "@/lib/workspace-data";

const PRICE_COLS = "minmax(0,1.5fr) 0.9fr 0.9fr 1fr 0.8fr 40px";
const PRICE_PAGE_SIZE = 12;

/**
 * Reusable AdminPricing component for /admin/pricing route.
 * Provides filtered regional price tables and the price rule editor modal.
 */
export function AdminPricing() {
  const { products, stores, prices, addPrice, updatePrice, deletePrice } = useWorkspaceData();

  const [notice, setNotice] = React.useState("");
  const [priceEditorOpen, setPriceEditorOpen] = React.useState(false);
  const [pricesProductId, setPricesProductId] = React.useState<string | null>(null);
  const [priceSearch, setPriceSearch] = React.useState("");
  const [priceStateFilter, setPriceStateFilter] = React.useState("All states");
  const [priceDistrictFilter, setPriceDistrictFilter] = React.useState("All");
  const [priceAgencyFilter, setPriceAgencyFilter] = React.useState("All");
  const [pricePage, setPricePage] = React.useState(0);

  const priceStates = React.useMemo(() => {
    const outletCount = (state: string) => stores.filter((store) => store.state === state).length;
    return Array.from(new Set([...stores.map((store) => store.state), ...prices.map((price) => price.state), ...sampleStates]))
      .filter(Boolean)
      .sort((a, b) => outletCount(b) - outletCount(a) || a.localeCompare(b));
  }, [stores, prices]);

  const priceDistricts = React.useMemo(
    () =>
      Array.from(new Set([...stores.map((store) => store.district ?? ""), ...prices.map(priceDistrict)]))
        .filter((item) => item && item !== ALL_DISTRICTS)
        .sort(),
    [stores, prices],
  );

  const priceAgencies = React.useMemo(
    () => Array.from(new Set([...sampleAgencies, ...prices.map((price) => price.agency)])).filter((item) => item && item !== ALL_AGENCIES).sort(),
    [prices],
  );

  const filteredPrices = React.useMemo(() => {
    const query = priceSearch.trim().toLowerCase();
    return prices
      .filter((price) => {
        const product = products.find((item) => item.id === price.productId);
        if (!product) return false;
        if (priceStateFilter !== "All states" && price.state !== priceStateFilter) return false;
        if (priceDistrictFilter !== "All" && priceDistrict(price) !== priceDistrictFilter) return false;
        if (priceAgencyFilter !== "All" && price.agency !== priceAgencyFilter) return false;
        return !query || `${product.name} ${product.unit}`.toLowerCase().includes(query);
      })
      .sort((a, b) => {
        const nameA = products.find((item) => item.id === a.productId)?.name ?? "";
        const nameB = products.find((item) => item.id === b.productId)?.name ?? "";
        return (
          nameA.localeCompare(nameB) ||
          a.state.localeCompare(b.state) ||
          priceDistrict(a).localeCompare(priceDistrict(b)) ||
          a.agency.localeCompare(b.agency)
        );
      });
  }, [prices, products, priceSearch, priceStateFilter, priceDistrictFilter, priceAgencyFilter]);

  const pricePageCount = Math.max(1, Math.ceil(filteredPrices.length / PRICE_PAGE_SIZE));
  const safePricePage = Math.min(pricePage, pricePageCount - 1);
  const pagedPrices = filteredPrices.slice(safePricePage * PRICE_PAGE_SIZE, safePricePage * PRICE_PAGE_SIZE + PRICE_PAGE_SIZE);

  function applyPriceChanges(changes: ReturnType<typeof diffPriceRows>, productName: string) {
    changes.added.forEach(addPrice);
    changes.updated.forEach(updatePrice);
    changes.deleted.forEach(deletePrice);
    setNotice(`Prices saved for ${productName}.`);
  }

  return (
    <section>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 text-xs font-semibold text-primary">CATALOG CONTROL</p>
          <h1 className="font-display text-[27px] font-semibold leading-tight md:text-[31px]">Pricing</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            Set prices by state, district and agency. Each outlet gets the most specific match.
          </p>
        </div>
        <Button
          className="gap-2"
          onClick={() => {
            setPricesProductId(null);
            setPriceEditorOpen(true);
          }}
        >
          <Plus className="size-4" /> Add price
        </Button>
      </div>

      {notice && (
        <div role="status" className="mb-4 flex items-start gap-2 rounded-md border border-success/20 bg-success/5 px-3 py-2.5 text-xs leading-5 text-success">
          <Check className="mt-0.5 size-3.5 shrink-0" />
          {notice}
        </div>
      )}

      <TableShell>
        <TableToolbar>
          <TableSearch
            label="Search prices by product"
            placeholder="Search product"
            value={priceSearch}
            onChange={(v) => {
              setPriceSearch(v);
              setPricePage(0);
            }}
          />
          <TableFilter
            label="Filter by state"
            value={priceStateFilter}
            onChange={(v) => {
              setPriceStateFilter(v);
              setPricePage(0);
            }}
          >
            <option>All states</option>
            {priceStates.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </TableFilter>
          <TableFilter
            label="Filter by district"
            value={priceDistrictFilter}
            onChange={(v) => {
              setPriceDistrictFilter(v);
              setPricePage(0);
            }}
          >
            <option value="All">Any district</option>
            <option value={ALL_DISTRICTS}>All districts (state-wide)</option>
            {priceDistricts.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </TableFilter>
          <TableFilter
            label="Filter by agency"
            value={priceAgencyFilter}
            onChange={(v) => {
              setPriceAgencyFilter(v);
              setPricePage(0);
            }}
          >
            <option value="All">Any agency</option>
            <option value={ALL_AGENCIES}>All agencies</option>
            {priceAgencies.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </TableFilter>
        </TableToolbar>
        <TableSummary shown={filteredPrices.length} total={prices.length} noun="prices" />
        <TableScroll>
          <TableHead cols={PRICE_COLS} minWidth="760px">
            <span>Product</span>
            <span>State</span>
            <span>District</span>
            <span>Agency</span>
            <span className="text-right">Price</span>
            <span className="sr-only">Edit</span>
          </TableHead>
          {pagedPrices.length ? (
            pagedPrices.map((price) => {
              const product = products.find((item) => item.id === price.productId);
              const district = priceDistrict(price);
              return (
                <button
                  key={price.id}
                  type="button"
                  onClick={() => {
                    setPricesProductId(price.productId);
                    setPriceEditorOpen(true);
                  }}
                  className={`${ROW_CLASS} ${ROW_INTERACTIVE}`}
                  style={{ gridTemplateColumns: PRICE_COLS, minWidth: "760px" }}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    {product && <img src={product.image} alt="" loading="lazy" className="size-9 shrink-0 rounded-sm object-cover" />}
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-foreground">{product?.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">{product?.unit}</span>
                    </span>
                  </span>
                  <span className="truncate text-sm text-foreground/80">{price.state}</span>
                  <span className={`truncate text-sm ${district === ALL_DISTRICTS ? "text-muted-foreground" : "text-foreground/80"}`}>{district}</span>
                  <span className={`truncate text-sm ${price.agency === ALL_AGENCIES ? "text-muted-foreground" : "text-foreground/80"}`}>{price.agency}</span>
                  <span className={MONEY}>
                    {formatRupees(price.amount)}
                    <span className="block text-xs font-normal text-muted-foreground">{price.gstRate}% GST</span>
                  </span>
                  <Pencil className="size-4 justify-self-end text-muted-foreground" />
                </button>
              );
            })
          ) : (
            <TableEmpty icon={Settings2} title={prices.length ? "No prices match" : "No prices yet"} hint={prices.length ? "Try different filters." : 'Tap "Add price" to set the first one.'} />
          )}
        </TableScroll>
        <TablePager page={safePricePage} pageCount={pricePageCount} onPage={setPricePage} />
      </TableShell>
      <p className="mt-4 rounded-md border border-warning/20 bg-warning/5 p-3 text-xs leading-5 text-muted-foreground">
        Sample prices are illustrative and GST defaults to 0%. Confirm the client&apos;s approved price lists and tax treatment before live use.
      </p>
      <ProductPricesPanel
        open={priceEditorOpen}
        productId={pricesProductId}
        products={products}
        prices={prices}
        states={priceStates}
        districts={priceDistricts}
        agencies={priceAgencies}
        onClose={() => setPriceEditorOpen(false)}
        onSave={applyPriceChanges}
      />
    </section>
  );
}
