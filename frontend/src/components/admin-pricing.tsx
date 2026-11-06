import * as React from "react";
import { Plus, Settings2, Pencil, RefreshCw } from "lucide-react";
import {
  MONEY,
  ROW_CLASS,
  ROW_INTERACTIVE,
  TableEmpty,
  TableHead,
  TablePager,
  TableScroll,
  TableSearch,
  TableShell,
  TableSummary,
  TableToolbar,
} from "@/components/admin-table";
import { Button } from "@/components/ui/button";
import { DropdownSelect } from "@/components/ui/dropdown-select";
import { ProductPricesPanel, getRowStoreOptions, type StoreLocationRef } from "@/components/product-prices-panel";
import type { diffPriceRows } from "@/lib/price-rows";
import { useStoreLocations } from "@/hooks/useStoreLocations";
import { useStoresQuery } from "@/hooks/useStores";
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
  useWorkspaceData,
} from "@/lib/workspace-data";
import type { Product } from "@/lib/workspace-data";

const PRICE_COLS = "minmax(0,1.5fr) 0.9fr 0.9fr 1fr 0.8fr 40px";
const PRICE_PAGE_SIZE = 12;

/**
 * Reusable AdminPricing component for /admin/pricing route (Rule 1, Rule 3, Rule 7, Rule 10).
 * Completely replaces static mock data with live API fetch for Products, Prices, and Store DB Locations.
 */
export function AdminPricing() {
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

  // Live State, District, and Agency / Store outlet names sourced directly from Master Location DB
  const { states: storeStates, districts: storeDistricts, districtsByState, storeNames, quickAddLocation } = useStoreLocations();

  // Live Store outlets from Backend / TanStack Query & workspace cache (Rule 7)
  const storesQuery = useStoresQuery({ limit: 1000 });
  const ws = useWorkspaceData();

  const storesList: StoreLocationRef[] = React.useMemo(() => {
    const fromApi = storesQuery.data?.data;
    if (fromApi && fromApi.length > 0) {
      return fromApi.map((s) => ({
        name: s.name,
        state: s.state,
        district: s.district || "",
        city: s.city || "",
      }));
    }
    if (ws.stores && ws.stores.length > 0) {
      return ws.stores.map((s) => ({
        name: s.name,
        state: s.state,
        district: s.district || "",
        city: s.city || "",
      }));
    }
    return [];
  }, [storesQuery.data?.data, ws.stores]);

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

  // Dynamic Districts filtered by selected State Filter
  const filteredPriceDistricts = React.useMemo(() => {
    if (priceStateFilter && priceStateFilter !== "All states" && districtsByState[priceStateFilter]) {
      return districtsByState[priceStateFilter];
    }
    return priceDistricts;
  }, [priceStateFilter, districtsByState, priceDistricts]);

  // Dynamic Agencies from Store DB (Agency / Store outlets) + Price DB
  const priceAgencies = React.useMemo(() => {
    const fromPrices = (priceFilterOptionsQuery.data?.agencies || []).filter(
      (a) => a && a !== ALL_AGENCIES && a !== "Local store"
    );
    const combined = Array.from(new Set([...storeNames, ...fromPrices])).filter(
      (a) => Boolean(a && a !== ALL_AGENCIES && a !== "Local store")
    );
    return combined.sort();
  }, [storeNames, priceFilterOptionsQuery.data]);

  // Context-aware store filter options for the top toolbar (Rule 3)
  const filteredStoreFilterOptions = React.useMemo(() => {
    const st = priceStateFilter !== "All states" ? priceStateFilter : undefined;
    const dist =
      priceDistrictFilter !== "All" && priceDistrictFilter !== ALL_DISTRICTS
        ? priceDistrictFilter
        : undefined;
    const opts = getRowStoreOptions(st, dist, undefined, storesList, priceAgencies);
    return opts.filter((o) => o.value !== ALL_AGENCIES);
  }, [priceStateFilter, priceDistrictFilter, storesList, priceAgencies]);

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

      // Auto-sync any added or updated territories into Master Location DB
      const territories = [...changes.added, ...changes.updated];
      for (const t of territories) {
        if (t.state && t.state.trim()) {
          void quickAddLocation({
            state: t.state.trim(),
            district: t.district && t.district !== "All districts" ? t.district.trim() : null,
          });
        }
      }

      const msg = `Prices saved successfully for ${productName}.`;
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
          className="h-9 px-4 text-xs font-semibold gap-2 rounded-lg shadow-xs cursor-pointer"
          onClick={() => {
            setPricesProductId(null);
            setPriceEditorOpen(true);
          }}
        >
          <Plus className="size-4" /> Add price
        </Button>
      </div>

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
          {/* State Filter */}
          <DropdownSelect
            value={priceStateFilter}
            onChange={(v) => {
              setPriceStateFilter(v);
              setPriceDistrictFilter("All");
              setPriceAgencyFilter("All");
              setPricePage(0);
            }}
            options={["All states", ...priceStates]}
            placeholder="All states"
            searchPlaceholder="Search state..."
            searchable={true}
            creatable={false}
            className="w-full sm:w-44"
            triggerClassName="h-10 text-sm bg-background"
          />

          {/* District Filter */}
          <DropdownSelect
            value={priceDistrictFilter}
            onChange={(v) => {
              setPriceDistrictFilter(v);
              setPriceAgencyFilter("All");
              setPricePage(0);
            }}
            options={[
              { value: "All", label: "Any district" },
              { value: ALL_DISTRICTS, label: "All districts (state-wide)" },
              ...filteredPriceDistricts.map((d) => ({ value: d, label: d })),
            ]}
            placeholder="Any district"
            searchPlaceholder="Search district..."
            searchable={true}
            creatable={false}
            className="w-full sm:w-44"
            triggerClassName="h-10 text-sm bg-background"
          />

          {/* Store Filter */}
          <DropdownSelect
            value={priceAgencyFilter}
            onChange={(v) => {
              setPriceAgencyFilter(v);
              setPricePage(0);
            }}
            options={[
              { value: "All", label: "Any store" },
              { value: ALL_AGENCIES, label: "All" },
              ...filteredStoreFilterOptions,
            ]}
            placeholder="Any store"
            searchPlaceholder="Search store..."
            searchable={true}
            creatable={false}
            className="w-full sm:w-44"
            triggerClassName="h-10 text-sm bg-background"
          />
        </TableToolbar>

        <TableSummary shown={pagedPrices.length} total={totalCount} noun="prices" />

        <TableScroll>
          <TableHead cols={PRICE_COLS} minWidth="760px">
            <span>Product</span>
            <span>State</span>
            <span>District</span>
            <span>Store</span>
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
                        className="size-9 shrink-0 rounded-md border border-border object-contain p-0.5 bg-muted/20"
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
                    {price.agency === ALL_AGENCIES ? "All" : price.agency}
                  </span>
                  <span className={MONEY}>
                    {formatRupees(price.amount)}
                    <span className="block text-xs font-normal text-muted-foreground">
                      {price.gstRate}% GST (excl.)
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
        districtsByState={districtsByState}
        agencies={priceAgencies}
        stores={storesList}
        onClose={() => setPriceEditorOpen(false)}
        onSave={applyPriceChanges}
      />
    </section>
  );
}
