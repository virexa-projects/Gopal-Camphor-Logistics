import { useMemo, useState } from "react";
import {
  Check,
  Plus,
  Settings2,
  TicketPercent,
  Pencil,
} from "lucide-react";
import { Sidebar, Header, type AdminSection } from "@/components/layout";
import { AdminExpenses } from "@/components/admin-expenses";
import { AdminOrders } from "@/components/admin-orders";
import { AdminStaff } from "@/components/admin-staff";
import { AdminStores } from "@/components/admin-stores";
import { AdminProducts } from "@/components/admin-products";
import {
  CELL,
  MONEY,
  ROW_CLASS,
  ROW_INTERACTIVE,
  StatusBadge,
  TableEmpty,
  TableFilter,
  TableHead,
  TablePager,
  TableScroll,
  TableSearch,
  TableShell,
  TableSummary,
  TableToolbar,
  usePaged,
} from "@/components/admin-table";
import { Button } from "@/components/ui/button";
import { CouponEditor } from "@/components/coupon-editor";
import { describeDiscount, describeRange, type Coupon } from "@/lib/coupons";
import { ProductPricesPanel } from "@/components/product-prices-panel";
import type { diffPriceRows } from "@/lib/price-rows";
import {
  ALL_AGENCIES,
  ALL_DISTRICTS,
  formatRupees,
  priceDistrict,
  sampleAgencies,
  sampleProductImages,
  sampleStates,
  useWorkspaceData,
} from "@/lib/workspace-data";

const PRICE_COLS = "minmax(0,1.5fr) 0.9fr 0.9fr 1fr 0.8fr 40px";
const OFFER_COLS = "minmax(0,1.3fr) 1.2fr 1fr 0.8fr 0.7fr";

interface AdminWorkspaceContentProps {
  user: { id?: string; phone: string; name?: string; role: string } | null;
  onSignOut: () => void;
}

export function AdminWorkspaceContent({ user, onSignOut }: AdminWorkspaceContentProps) {
  const {
    products,
    stores,
    prices,
    staff,
    addProduct,
    updateProduct,
    deleteProduct,
    addStore,
    updateStore,
    deleteStore,
    addPrice,
    updatePrice,
    deletePrice,
    addStaff,
    updateStaff,
    deleteStaff,
    coupons,
    addCoupon,
    updateCoupon,
    deleteCoupon,
  } = useWorkspaceData();

  const [couponEditorOpen, setCouponEditorOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const couponAgencies = Array.from(new Set(prices.map((p) => p.agency).filter((a) => a !== ALL_AGENCIES)));
  const [section, setSection] = useState<AdminSection>("Products");
  const [notice, setNotice] = useState("");
  const [priceEditorOpen, setPriceEditorOpen] = useState(false);
  const [pricesProductId, setPricesProductId] = useState<string | null>(null);
  const [priceSearch, setPriceSearch] = useState("");
  const [priceStateFilter, setPriceStateFilter] = useState("All states");
  const [priceDistrictFilter, setPriceDistrictFilter] = useState("All");
  const [priceAgencyFilter, setPriceAgencyFilter] = useState("All");
  const [pricePage, setPricePage] = useState(0);

  const priceStates = useMemo(() => {
    const outletCount = (state: string) => stores.filter((store) => store.state === state).length;
    return Array.from(new Set([...stores.map((store) => store.state), ...prices.map((price) => price.state), ...sampleStates]))
      .filter(Boolean)
      .sort((a, b) => outletCount(b) - outletCount(a) || a.localeCompare(b));
  }, [stores, prices]);

  const priceDistricts = useMemo(
    () =>
      Array.from(new Set([...stores.map((store) => store.district ?? ""), ...prices.map(priceDistrict)]))
        .filter((item) => item && item !== ALL_DISTRICTS)
        .sort(),
    [stores, prices],
  );

  const priceAgencies = useMemo(
    () => Array.from(new Set([...sampleAgencies, ...prices.map((price) => price.agency)])).filter((item) => item && item !== ALL_AGENCIES).sort(),
    [prices],
  );

  const PRICE_PAGE_SIZE = 12;
  const filteredPrices = useMemo(() => {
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

  function downloadCatalog() {
    const rows = [
      ["Product", "Category", "Unit", "State", "District", "Agency", "Unit price (INR)", "GST %"],
      ...products.flatMap((product) => {
        const rules = prices.filter((price) => price.productId === product.id);
        return rules.map((price) => [
          product.name,
          product.category,
          product.unit,
          price.state,
          priceDistrict(price),
          price.agency,
          String(price.amount),
          String(price.gstRate),
        ]);
      }),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    URL.revokeObjectURL(url);
    setNotice("Excel-compatible catalog CSV downloaded.");
  }

  const offerPaging = usePaged([...coupons].sort((a, b) => a.minOrder - b.minOrder));

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto grid min-h-screen max-w-[1660px] grid-cols-1 xl:grid-cols-[248px_minmax(0,1fr)]">
        <Sidebar
          section={section}
          onSelectSection={(s) => {
            setSection(s);
            setNotice("");
          }}
          user={user}
          onSignOut={onSignOut}
        />

        <div className="min-w-0">
          <Header section={section} user={user} />

          <div className="mx-auto max-w-[1250px] px-4 pb-12 pt-7 md:px-8 md:pt-9">
            <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="mb-2 text-xs font-semibold text-primary">CATALOG CONTROL</p>
                <h1 className="font-display text-[27px] font-semibold leading-tight md:text-[31px]">{section}</h1>
                <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
                  {section === "Pricing"
                    ? "Set prices by state, district and agency. Each outlet gets the most specific match."
                    : section === "Expenses"
                    ? "Expenses logged by marketing staff. View only."
                    : section === "Orders"
                    ? "Orders sent by marketing staff. View and download only."
                    : section === "Offers"
                    ? "Create coupons for order value ranges. Staff see a coupon only when the order falls in its range."
                    : "Only manage the catalog, regional prices, outlets and staff access that field teams see."}
                </p>
              </div>
              {section === "Pricing" && (
                <Button className="gap-2" onClick={() => { setPricesProductId(null); setPriceEditorOpen(true); }}>
                  <Plus className="size-4" /> Add price
                </Button>
              )}
              {section === "Offers" && (
                <Button className="gap-2" onClick={() => { setEditingCoupon(null); setCouponEditorOpen(true); }}>
                  <Plus className="size-4" /> Add offer
                </Button>
              )}
            </div>

            {notice && (
              <div role="status" className="mb-4 flex items-start gap-2 rounded-md border border-success/20 bg-success/5 px-3 py-2.5 text-xs leading-5 text-success">
                <Check className="mt-0.5 size-3.5 shrink-0" />
                {notice}
              </div>
            )}

            {section === "Products" && (
              <AdminProducts
                products={products}
                prices={prices}
                priceStates={priceStates}
                priceDistricts={priceDistricts}
                priceAgencies={priceAgencies}
                addProduct={addProduct}
                updateProduct={updateProduct}
                deleteProduct={deleteProduct}
                applyPriceChanges={applyPriceChanges}
                downloadCatalog={downloadCatalog}
                setNotice={setNotice}
                sampleProductImages={sampleProductImages}
              />
            )}

            {section === "Pricing" && (
              <section>
                <TableShell>
                  <TableToolbar>
                    <TableSearch label="Search prices by product" placeholder="Search product" value={priceSearch} onChange={(v) => { setPriceSearch(v); setPricePage(0); }} />
                    <TableFilter label="Filter by state" value={priceStateFilter} onChange={(v) => { setPriceStateFilter(v); setPricePage(0); }}>
                      <option>All states</option>
                      {priceStates.map((item) => (
                        <option key={item}>{item}</option>
                      ))}
                    </TableFilter>
                    <TableFilter label="Filter by district" value={priceDistrictFilter} onChange={(v) => { setPriceDistrictFilter(v); setPricePage(0); }}>
                      <option value="All">Any district</option>
                      <option value={ALL_DISTRICTS}>All districts (state-wide)</option>
                      {priceDistricts.map((item) => (
                        <option key={item}>{item}</option>
                      ))}
                    </TableFilter>
                    <TableFilter label="Filter by agency" value={priceAgencyFilter} onChange={(v) => { setPriceAgencyFilter(v); setPricePage(0); }}>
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
            )}

            {section === "Offers" && (
              <section aria-label="Offers">
                <TableShell>
                  <TableSummary shown={coupons.length} total={coupons.length} noun={coupons.length === 1 ? "offer" : "offers"} />
                  <TableScroll>
                    <TableHead cols={OFFER_COLS} minWidth="720px">
                      <span>Coupon</span>
                      <span>Order range</span>
                      <span>Discount</span>
                      <span>Valid till</span>
                      <span>Status</span>
                    </TableHead>
                    {offerPaging.visible.length === 0 && <TableEmpty icon={TicketPercent} title="No offers yet" hint="Add one, e.g. 5% off for orders from ₹60,000." />}
                    {offerPaging.visible.map((coupon) => (
                      <button
                        key={coupon.id}
                        type="button"
                        onClick={() => {
                          setEditingCoupon(coupon);
                          setCouponEditorOpen(true);
                        }}
                        className={`${ROW_CLASS} ${ROW_INTERACTIVE}`}
                        style={{ gridTemplateColumns: OFFER_COLS, minWidth: "720px" }}
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-foreground">{coupon.code}</span>
                          <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                            {coupon.title}
                            {coupon.agencies.length ? ` · ${coupon.agencies.join(", ")}` : ""}
                          </span>
                        </span>
                        <span className={CELL}>{describeRange(coupon)}</span>
                        <span className={CELL}>{describeDiscount(coupon)}</span>
                        <span className={CELL}>{coupon.validTill || "—"}</span>
                        <StatusBadge on={coupon.active} onLabel="Active" offLabel="Inactive" />
                      </button>
                    ))}
                  </TableScroll>
                  <TablePager page={offerPaging.page} pageCount={offerPaging.pageCount} onPage={offerPaging.setPage} />
                </TableShell>
                <CouponEditor
                  coupon={editingCoupon}
                  coupons={coupons}
                  agencies={couponAgencies}
                  open={couponEditorOpen}
                  onClose={() => setCouponEditorOpen(false)}
                  onSave={(draft) => {
                    if (draft.id) {
                      updateCoupon({ ...draft, id: draft.id });
                      setNotice("Offer updated.");
                    } else {
                      addCoupon(draft);
                      setNotice("Offer added.");
                    }
                    setCouponEditorOpen(false);
                  }}
                  onDelete={(id) => {
                    deleteCoupon(id);
                    setNotice("Offer deleted.");
                    setCouponEditorOpen(false);
                  }}
                />
              </section>
            )}

            {section === "Stores" && (
              <AdminStores
                stores={stores}
                addStore={addStore}
                updateStore={updateStore}
                deleteStore={deleteStore}
                sampleStates={sampleStates}
                setNotice={setNotice}
              />
            )}

            {section === "Expenses" && <AdminExpenses />}
            {section === "Orders" && <AdminOrders />}

            {section === "Team" && <AdminStaff />}
          </div>
        </div>
      </div>
    </main>
  );
}
