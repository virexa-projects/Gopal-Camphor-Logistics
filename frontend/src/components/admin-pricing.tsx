import * as React from "react";
import { Plus, Settings2, Pencil, Check, RefreshCw } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ProductPricesPanel } from "@/components/product-prices-panel";
import type { diffPriceRows } from "@/lib/price-rows";
import { useStoreLocations } from "@/hooks/useStoreLocations";
import {
  usePricesQuery,
  usePriceFilterOptionsQuery,
  useBatchSavePricesMutation,
} from "@/hooks/usePrices";
import { useProductsQuery } from "@/hooks/useProducts";
import { toast } from "sonner";
import {
  ALL_AGENCIES,
  ALL_DISTRICTS,
  formatRupees,
  type RegionalPrice,
} from "@/lib/workspace-data";
import type { Product } from "@/lib/workspace-data";

const PRICE_COLS = "minmax(0,1.5fr) 0.9fr 0.9fr 1fr 0.8fr 40px";
const PRICE_PAGE_SIZE = 12;

/**
 * Reusable AdminPricing component for /admin/pricing route (Rule 1, Rule 3, Rule 7, Rule 10).
 * Completely replaces static mock data with live API fetch for Products, Prices, and Store DB Locations.
 */
export function AdminPricing() {
  const [notice, setNotice] = React.useState("");
  const [priceEditorOpen, setPriceEditorOpen] = React.useState(false);
  const [pricesProductId, setPricesProductId] = React.useState<string | null>(null);
  const [priceSearch, setPriceSearch] = React.useState("");
  const [priceStateFilter, setPriceStateFilter] = React.useState("All states");
  const [priceDistrictFilter, setPriceDistrictFilter] = React.useState("All");
  const [priceAgencyFilter, setPriceAgencyFilter] = React.useState("All");
  const [pricePage, setPricePage] = React.useState(0);

  // Live Products fetched directly from Backend API (Rule 7)
  const productsQuery = useProductsQuery({ limit: 100 });
  const rawProducts = productsQuery.data?.data || [];
  const products: Product[] = React.useMemo(() => {
    return rawProducts.map((p) => ({
      id: p.id,
      name: p.name,
      code: p.code || "PRD-CODE",
      unit: p.unit,
      category: p.category,
      description: p.description,
      image: p.image,
      active: p.active,
    }));
  }, [rawProducts]);

  // Live State, District, and Store/Retail outlet names sourced directly from Store DB
  const { states: storeStates, districts: storeDistricts, storeNames } = useStoreLocations();

  // Live Price Filter Options (Agencies) from Backend API
  const priceFilterOptionsQuery = usePriceFilterOptionsQuery();

  // Live Paginated Pricing Rules from Backend MongoDB API (Rule 7 & Rule 10)
  const pricesQuery = usePricesQuery({
    page: pricePage + 1,
    limit: PRICE_PAGE_SIZE,
    search: priceSearch.trim() || undefined,
    state: priceStateFilter !== "All states" ? priceStateFilter : undefined,
    district: priceDistrictFilter !== "All" ? priceDistrictFilter : undefined,
    agency: priceAgencyFilter !== "All" ? priceAgencyFilter : undefined,
  });

  const batchSaveMutation = useBatchSavePricesMutation();

  // Dynamic States from Store DB
  const priceStates = React.useMemo(() => {
    return Array.from(new Set(storeStates)).filter(Boolean).sort();
  }, [storeStates]);

  // Dynamic Districts from Store DB
  const priceDistricts = React.useMemo(() => {
    return Array.from(new Set(storeDistricts))
      .filter((item) => item && item !== ALL_DISTRICTS)
      .sort();
  }, [storeDistricts]);

  // Dynamic Agencies from Store DB (Retail / Store outlets) + Price DB
  const priceAgencies = React.useMemo(() => {
    const fromPrices = (priceFilterOptionsQuery.data?.agencies || []).filter(
      (a) => a && a !== ALL_AGENCIES && a !== "Local retail store"
    );
    const combined = Array.from(new Set([...storeNames, ...fromPrices])).filter(
      (a) => Boolean(a && a !== ALL_AGENCIES && a !== "Local retail store")
    );
    return combined.sort();
  }, [storeNames, priceFilterOptionsQuery.data]);

  // Live Price records from API
  const pagedPrices = React.useMemo(() => {
    return pricesQuery.data?.data || [];
  }, [pricesQuery.data]);

  // Mapped for ProductPricesPanel
  const allPricesForPanel: RegionalPrice[] = React.useMemo(() => {
    return pagedPrices.map((p) => ({
      id: p.id,
      productId: p.productId,
      state: p.state,
      district: p.district || ALL_DISTRICTS,
      agency: p.agency || ALL_AGENCIES,
      amount: p.amount,
      gstRate: p.gstRate,
    }));
  }, [pagedPrices]);

  const totalCount = pricesQuery.data?.pagination?.total ?? 0;
  const pricePageCount = pricesQuery.data?.pagination?.totalPages ?? 1;

  async function applyPriceChanges(
    changes: ReturnType<typeof diffPriceRows>,
    productName: string,
    targetProductId?: string
  ) {
    const editProductId = targetProductId || pricesProductId;
    if (!editProductId) return;

    try {
      await batchSaveMutation.mutateAsync({
        productId: editProductId,
        added: changes.added.map((a) => ({
          state: a.state,
          district: a.district || "All districts",
          agency: a.agency || "All agencies",
          amount: Number(a.amount) || 0,
          gstRate: Number(a.gstRate) || 0,
        })),
        updated: changes.updated
          .filter((u): u is typeof u & { id: string } => Boolean(u.id))
          .map((u) => ({
            id: u.id,
            state: u.state,
            district: u.district || "All districts",
            agency: u.agency || "All agencies",
            amount: Number(u.amount) || 0,
            gstRate: Number(u.gstRate) || 0,
          })),
        deleted: changes.deleted.map((id) => ({
          id,
          state: "",
          amount: 0,
        })),
      });

      const msg = `Prices saved successfully for ${productName}.`;
      setNotice(msg);
      toast.success(msg);
    } catch (err: any) {
      console.error("Batch save error:", err);
      toast.error(err?.message || "Failed to save price changes");
    }
  }

  return (
    <section>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 text-xs font-semibold text-primary">CATALOG CONTROL</p>
          <h1 className="font-display text-[27px] font-semibold leading-tight md:text-[31px]">
            Pricing
          </h1>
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
        <div
          role="status"
          className="mb-4 flex items-start gap-2 rounded-md border border-success/20 bg-success/5 px-3 py-2.5 text-xs leading-5 text-success"
        >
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
          {/* State Filter using select.tsx */}
          <Select
            value={priceStateFilter}
            onValueChange={(v) => {
              setPriceStateFilter(v);
              setPricePage(0);
            }}
          >
            <SelectTrigger aria-label="Filter by state" className="h-10 w-full sm:w-44 bg-background">
              <SelectValue placeholder="All states" />
            </SelectTrigger>
            <SelectContent className="max-h-60">
              <SelectItem value="All states">All states</SelectItem>
              {priceStates.map((item) => (
                <SelectItem key={item} value={item}>
                  {item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* District Filter using select.tsx */}
          <Select
            value={priceDistrictFilter}
            onValueChange={(v) => {
              setPriceDistrictFilter(v);
              setPricePage(0);
            }}
          >
            <SelectTrigger aria-label="Filter by district" className="h-10 w-full sm:w-44 bg-background">
              <SelectValue placeholder="Any district" />
            </SelectTrigger>
            <SelectContent className="max-h-60">
              <SelectItem value="All">Any district</SelectItem>
              <SelectItem value={ALL_DISTRICTS}>All districts (state-wide)</SelectItem>
              {priceDistricts.map((item) => (
                <SelectItem key={item} value={item}>
                  {item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Agency Filter using select.tsx */}
          <Select
            value={priceAgencyFilter}
            onValueChange={(v) => {
              setPriceAgencyFilter(v);
              setPricePage(0);
            }}
          >
            <SelectTrigger aria-label="Filter by agency" className="h-10 w-full sm:w-44 bg-background">
              <SelectValue placeholder="Any agency" />
            </SelectTrigger>
            <SelectContent className="max-h-60">
              <SelectItem value="All">Any agency</SelectItem>
              <SelectItem value={ALL_AGENCIES}>All agencies</SelectItem>
              {priceAgencies.map((item) => (
                <SelectItem key={item} value={item}>
                  {item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </TableToolbar>

        <TableSummary shown={pagedPrices.length} total={totalCount} noun="prices" />

        <TableScroll>
          <TableHead cols={PRICE_COLS} minWidth="760px">
            <span>Product</span>
            <span>State</span>
            <span>District</span>
            <span>Agency</span>
            <span className="text-right">Price</span>
            <span className="sr-only">Edit</span>
          </TableHead>

          {pricesQuery.isLoading ? (
            <div className="flex h-36 items-center justify-center text-xs text-muted-foreground">
              <RefreshCw className="mr-2 size-4 animate-spin text-primary" />
              Loading prices from database...
            </div>
          ) : pagedPrices.length > 0 ? (
            pagedPrices.map((price) => {
              const product =
                price.product || products.find((item) => item.id === price.productId);
              const district = price.district || ALL_DISTRICTS;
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
                    {product?.image && (
                      <img
                        src={product.image}
                        alt=""
                        loading="lazy"
                        className="size-9 shrink-0 rounded-sm object-cover"
                      />
                    )}
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-foreground">
                        {product?.name || "Product"}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {product?.unit || ""}
                      </span>
                    </span>
                  </span>
                  <span className="truncate text-sm text-foreground/80">{price.state}</span>
                  <span
                    className={`truncate text-sm ${
                      district === ALL_DISTRICTS ? "text-muted-foreground" : "text-foreground/80"
                    }`}
                  >
                    {district}
                  </span>
                  <span
                    className={`truncate text-sm ${
                      price.agency === ALL_AGENCIES ? "text-muted-foreground" : "text-foreground/80"
                    }`}
                  >
                    {price.agency}
                  </span>
                  <span className={MONEY}>
                    {formatRupees(price.amount)}
                    <span className="block text-xs font-normal text-muted-foreground">
                      {price.gstRate}% GST
                    </span>
                  </span>
                  <Pencil className="size-4 justify-self-end text-muted-foreground" />
                </button>
              );
            })
          ) : (
            <TableEmpty
              icon={Settings2}
              title={totalCount ? "No prices match" : "No prices yet"}
              hint={
                priceSearch || priceStateFilter !== "All states" || priceDistrictFilter !== "All"
                  ? "Try refining your search keyword or filters."
                  : 'Tap "Add price" to set the first one.'
              }
            />
          )}
        </TableScroll>

        <TablePager
          page={pricePage}
          pageCount={pricePageCount}
          onPage={setPricePage}
          total={totalCount}
          pageSize={PRICE_PAGE_SIZE}
        />
      </TableShell>

      <ProductPricesPanel
        open={priceEditorOpen}
        productId={pricesProductId}
        products={products}
        prices={allPricesForPanel}
        states={priceStates}
        districts={priceDistricts}
        agencies={priceAgencies}
        onClose={() => setPriceEditorOpen(false)}
        onSave={applyPriceChanges}
      />
    </section>
  );
}
