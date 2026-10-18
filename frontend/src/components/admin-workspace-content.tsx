import { useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Check,
  FileSpreadsheet,
  Eye,
  EyeOff,
  Package,
  Plus,
  Save,
  Settings2,
  Shield,
  Store,
  TicketPercent,
  UserRoundPlus,
  UsersRound,
  Wallet,
  ClipboardList,
  MapPin,
  Pencil,
} from "lucide-react";
import { AdminExpenses } from "@/components/admin-expenses";
import { AdminOrders } from "@/components/admin-orders";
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
import { Input } from "@/components/ui/input";
import { MasterRecordActions } from "@/components/master-record-actions";
import { ProductEditor } from "@/components/product-editor";
import { TeamMemberEditor } from "@/components/team-member-editor";
import { CouponEditor } from "@/components/coupon-editor";
import { describeDiscount, describeRange, type Coupon } from "@/lib/coupons";
import { ProductPricesPanel } from "@/components/product-prices-panel";
import type { diffPriceRows } from "@/lib/price-rows";
import { ProductPriceList } from "@/components/product-price-list";
import { PhotoManager } from "@/components/photo-manager";
import type { ProductPhotos } from "@/components/photo-manager";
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
import type { StaffMember } from "@/lib/workspace-data";

const PRODUCT_COLS = "minmax(0,1.8fr) 1fr 0.9fr 0.8fr 120px";
const PRICE_COLS = "minmax(0,1.5fr) 0.9fr 0.9fr 1fr 0.8fr 40px";
const OFFER_COLS = "minmax(0,1.3fr) 1.2fr 1fr 0.8fr 0.7fr";
const STORE_COLS = "minmax(0,1.5fr) 0.8fr 0.8fr minmax(0,1.6fr) 96px";
const TEAM_COLS = "minmax(0,1.4fr) 0.9fr 1fr 0.85fr";

type AdminSection = "Products" | "Pricing" | "Offers" | "Stores" | "Team" | "Expenses" | "Orders";

const adminGroups = [
  {
    label: "Catalog",
    items: [
      { label: "Products", icon: Package },
      { label: "Pricing", icon: Settings2 },
      { label: "Offers", icon: TicketPercent },
    ],
  },
  {
    label: "Field team",
    items: [
      { label: "Stores", icon: Store },
      { label: "Team", icon: UsersRound },
      { label: "Orders", icon: ClipboardList },
      { label: "Expenses", icon: Wallet },
    ],
  },
] as const;

function AdminField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0 text-xs font-semibold text-muted-foreground">
      <span className="mb-1.5 block">{label}</span>
      {children}
    </label>
  );
}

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
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [productForm, setProductForm] = useState(false);
  const [storeForm, setStoreForm] = useState(false);
  const [staffEditorOpen, setStaffEditorOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [priceEditorOpen, setPriceEditorOpen] = useState(false);
  const [pricesProductId, setPricesProductId] = useState<string | null>(null);
  const [priceSearch, setPriceSearch] = useState("");
  const [priceStateFilter, setPriceStateFilter] = useState("All states");
  const [priceDistrictFilter, setPriceDistrictFilter] = useState("All");
  const [priceAgencyFilter, setPriceAgencyFilter] = useState("All");
  const [pricePage, setPricePage] = useState(0);
  const [productName, setProductName] = useState("");
  const [productUnit, setProductUnit] = useState("");
  const [productCategory, setProductCategory] = useState("");
  const [productDescription, setProductDescription] = useState("");
  const [productPhotos, setProductPhotos] = useState<ProductPhotos>({
    image: sampleProductImages[0]?.src ?? "",
    images: [],
  });
  const [storeName, setStoreName] = useState("");
  const [storeArea, setStoreArea] = useState("");
  const [storeCity, setStoreCity] = useState("");
  const [storeState, setStoreState] = useState<string>(sampleStates[0] ?? "Tamil Nadu");
  const [storeAddress, setStoreAddress] = useState("");
  const [storeDistrict, setStoreDistrict] = useState("");
  const staffAgencyOptions = useMemo(() => Array.from(new Set(staff.map((person) => person.agency))), [staff]);

  const filteredProducts = useMemo(
    () => products.filter((product) => `${product.name} ${product.category}`.toLowerCase().includes(search.toLowerCase())),
    [products, search],
  );

  const [storeSearch, setStoreSearch] = useState("");
  const [storeCityFilter, setStoreCityFilter] = useState("All cities");
  const [storePage, setStorePage] = useState(0);
  const STORE_PAGE_SIZE = 12;

  const storeCities = useMemo(() => Array.from(new Set(stores.map((store) => store.city))).sort(), [stores]);
  const filteredStores = useMemo(() => {
    const query = storeSearch.trim().toLowerCase();
    return stores.filter((store) => {
      const matchesCity = storeCityFilter === "All cities" || store.city === storeCityFilter;
      const matchesQuery =
        !query || `${store.name} ${store.area} ${store.city} ${store.state} ${store.address}`.toLowerCase().includes(query);
      return matchesCity && matchesQuery;
    });
  }, [stores, storeSearch, storeCityFilter]);
  const storePageCount = Math.max(1, Math.ceil(filteredStores.length / STORE_PAGE_SIZE));
  const safeStorePage = Math.min(storePage, storePageCount - 1);
  const pagedStores = filteredStores.slice(safeStorePage * STORE_PAGE_SIZE, safeStorePage * STORE_PAGE_SIZE + STORE_PAGE_SIZE);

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
    anchor.download = "gopal-karpooram-catalog-preview.csv";
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice("Excel-compatible catalog CSV downloaded.");
  }

  const productPaging = usePaged(filteredProducts);
  const offerPaging = usePaged([...coupons].sort((a, b) => a.minOrder - b.minOrder));
  const teamPaging = usePaged(staff);

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto grid min-h-screen max-w-[1660px] grid-cols-1 xl:grid-cols-[248px_minmax(0,1fr)]">
        <aside className="border-b border-sidebar-border bg-sidebar px-4 py-5 xl:sticky xl:top-0 xl:flex xl:h-screen xl:flex-col xl:border-b-0 xl:border-r xl:px-3">
          <Link to="/" className="flex items-center gap-3 rounded-lg px-2 py-1 transition-colors hover:bg-muted/60">
            <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground">
              <span className="font-display text-sm font-bold">GK</span>
            </span>
            <span className="min-w-0">
              <span className="block truncate font-display text-[14px] font-bold">Gopal Karpooram</span>
              <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Admin setup</span>
            </span>
          </Link>

          <nav aria-label="Admin sections" className="mt-8 flex flex-wrap gap-x-2 gap-y-4 xl:mt-9 xl:block">
            {adminGroups.map((group) => (
              <div key={group.label} className="xl:mb-7 xl:last:mb-0">
                <p className="mb-2 hidden px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground/70 xl:block">{group.label}</p>
                <div className="flex flex-wrap gap-2 xl:flex-col xl:gap-1">
                  {group.items.map((item) => {
                    const active = section === item.label;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        aria-current={active ? "page" : undefined}
                        onClick={() => {
                          setSection(item.label);
                          setNotice("");
                        }}
                        className={`relative flex h-10 items-center gap-3 rounded-lg px-3 text-[13px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-sidebar-ring ${
                          active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                        }`}
                      >
                        {active && <span aria-hidden="true" className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary" />}
                        <item.icon className="size-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="mt-8 border-t border-sidebar-border pt-4 xl:mt-auto">
            <Link to="/" className="flex h-10 items-center gap-2.5 rounded-lg px-3 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
              <ArrowLeft className="size-4 shrink-0" /> Back to order entry
            </Link>
            <div className="mt-3 hidden items-center justify-between rounded-lg bg-muted/60 px-3 py-2.5 xl:flex">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">GK</span>
                <span className="min-w-0">
                  <span className="block truncate text-[11px] font-semibold">{user?.name || "Admin"}</span>
                  <span className="block truncate text-[10px] text-muted-foreground">{user?.phone}</span>
                </span>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="text-[11px] font-medium text-muted-foreground hover:text-destructive"
              >
                Sign out
              </button>
            </div>
          </div>
        </aside>

        <div className="min-w-0">
          <header className="sticky top-0 z-20 flex min-h-[66px] items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur md:px-8">
            <div className="flex min-w-0 items-center gap-3 text-sm">
              <span className="hidden text-muted-foreground sm:inline">Admin setup</span>
              <span className="hidden text-muted-foreground/50 sm:inline">/</span>
              <span className="truncate font-semibold">{section}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden text-xs text-muted-foreground md:inline">Authenticated Admin</span>
              <span className="grid size-8 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">GK</span>
            </div>
          </header>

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
              {section === "Products" && (
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" className="gap-2" onClick={downloadCatalog}>
                    <FileSpreadsheet className="size-4" /> Export CSV
                  </Button>
                  <Button className="gap-2" onClick={() => setProductForm((open) => !open)}>
                    <Plus className="size-4" /> Add product
                  </Button>
                </div>
              )}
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
              {section === "Stores" && (
                <Button className="gap-2" onClick={() => setStoreForm((open) => !open)}>
                  <Plus className="size-4" /> Add store
                </Button>
              )}
              {section === "Team" && (
                <Button className="gap-2" onClick={() => { setEditingStaff(null); setStaffEditorOpen(true); }}>
                  <UserRoundPlus className="size-4" /> Add team member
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
              <section aria-label="Product catalog">
                <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="font-display text-base font-semibold">Visible catalog</h2>
                    <p className="mt-1 text-xs text-muted-foreground">Only active products appear during order entry.</p>
                  </div>
                </div>

                {productForm && (
                  <form
                    className="mb-5 rounded-md border border-primary/25 bg-card p-4 md:p-5"
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (!productName.trim() || !productUnit.trim() || !productCategory.trim()) return;
                      addProduct({
                        name: productName.trim(),
                        unit: productUnit.trim(),
                        category: productCategory.trim(),
                        description: productDescription.trim() || "Catalog item",
                        image: productPhotos.image,
                        images: productPhotos.images,
                        active: true,
                      });
                      setNotice("Product added to this browser preview. Add a state and agency price rule before using it in an order.");
                      setProductName("");
                      setProductUnit("");
                      setProductCategory("");
                      setProductDescription("");
                      setProductPhotos({ image: sampleProductImages[0]?.src ?? "", images: [] });
                      setProductForm(false);
                    }}
                  >
                    <div className="mb-4 flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold">New product</h3>
                        <p className="mt-1 text-xs text-muted-foreground">These are exactly the details the marketing person sees during order entry.</p>
                      </div>
                      <Button type="button" size="sm" variant="ghost" onClick={() => setProductForm(false)}>
                        Cancel
                      </Button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <AdminField label="Product name">
                        <Input required value={productName} onChange={(event) => setProductName(event.target.value)} placeholder="e.g. Camphor tablets" />
                      </AdminField>
                      <AdminField label="Pack or unit">
                        <Input required value={productUnit} onChange={(event) => setProductUnit(event.target.value)} placeholder="e.g. 1 jar · 500 ml" />
                      </AdminField>
                      <AdminField label="Category">
                        <Input required value={productCategory} onChange={(event) => setProductCategory(event.target.value)} placeholder="e.g. Camphor" />
                      </AdminField>
                      <label className="block min-w-0 text-xs font-semibold text-muted-foreground sm:col-span-2">
                        <span className="mb-1.5 block">Short description</span>
                        <textarea
                          className="min-h-20 w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-ring"
                          rows={2}
                          value={productDescription}
                          onChange={(event) => setProductDescription(event.target.value)}
                          placeholder="Optional product detail staff see under the name"
                        />
                      </label>
                    </div>
                    <div className="mt-4">
                      <PhotoManager value={productPhotos} onChange={setProductPhotos} />
                    </div>
                    <div className="mt-4 flex justify-end">
                      <Button type="submit" className="gap-2" disabled={!productPhotos.image.trim()}>
                        <Save className="size-4" /> Save product
                      </Button>
                    </div>
                  </form>
                )}

                <TableShell>
                  <TableToolbar>
                    <TableSearch label="Search catalog" placeholder="Search name or category" value={search} onChange={(v) => { setSearch(v); productPaging.reset(); }} />
                  </TableToolbar>
                  <TableSummary shown={filteredProducts.length} total={products.length} noun="products" />
                  <TableScroll>
                    <TableHead cols={PRODUCT_COLS} minWidth="720px">
                      <span>Product</span>
                      <span>Category</span>
                      <span>Pack</span>
                      <span>Status</span>
                      <span className="text-right">Actions</span>
                    </TableHead>
                    {productPaging.visible.length ? (
                      productPaging.visible.map((product) => (
                        <div key={product.id} className={ROW_CLASS} style={{ gridTemplateColumns: PRODUCT_COLS, minWidth: "720px" }}>
                          <div className="flex min-w-0 items-center gap-3">
                            <img src={product.image} alt="" loading="lazy" width={1024} height={1024} className="size-11 shrink-0 rounded-sm object-cover" />
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-semibold text-foreground">{product.name}</span>
                              <span className="mt-1 block truncate text-xs text-muted-foreground">{product.description}</span>
                            </span>
                          </div>
                          <span className={CELL}>{product.category}</span>
                          <span className={CELL}>{product.unit}</span>
                          <StatusBadge on={product.active} onLabel="Visible" offLabel="Hidden" />
                          <span className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8"
                              aria-label={`${product.active ? "Hide" : "Show"} ${product.name}`}
                              onClick={() => updateProduct({ ...product, active: !product.active })}
                            >
                              {product.active ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                            </Button>
                            <ProductEditor
                              product={product}
                              onSave={(updated) => {
                                updateProduct(updated);
                                setNotice("Product updated in this browser preview.");
                              }}
                              onDelete={() => {
                                deleteProduct(product.id);
                                setNotice("Product and its price rules deleted from this browser preview.");
                              }}
                              pricesSlot={
                                <ProductPriceList
                                  product={product}
                                  products={products}
                                  prices={prices}
                                  states={priceStates}
                                  districts={priceDistricts}
                                  agencies={priceAgencies}
                                  onSave={applyPriceChanges}
                                />
                              }
                            />
                          </span>
                        </div>
                      ))
                    ) : (
                      <TableEmpty icon={Package} title="No matching products" hint="Try a different name or category." />
                    )}
                  </TableScroll>
                  <TablePager page={productPaging.page} pageCount={productPaging.pageCount} onPage={productPaging.setPage} />
                </TableShell>
              </section>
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
              <section>
                <div className="mb-4 flex items-start gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                    <Store className="size-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-base font-semibold">Outlet directory</h2>
                    <p className="mt-1 text-xs text-muted-foreground">Grouped by city and store name in the order form.</p>
                  </div>
                </div>
                {storeForm && (
                  <form
                    className="mb-5 rounded-md border border-primary/25 bg-card p-4 md:p-5"
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (!storeName.trim() || !storeArea.trim() || !storeCity.trim()) return;
                      addStore({
                        name: storeName.trim(),
                        area: storeArea.trim(),
                        city: storeCity.trim(),
                        district: storeDistrict.trim() || storeCity.trim(),
                        state: storeState,
                        address: storeAddress.trim() || `${storeArea.trim()}, ${storeCity.trim()}`,
                      });
                      setNotice("Outlet added to this browser preview.");
                      setStoreName("");
                      setStoreArea("");
                      setStoreCity("");
                      setStoreAddress("");
                      setStoreDistrict("");
                      setStoreForm(false);
                    }}
                  >
                    <div className="mb-4 flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold">New outlet</h3>
                        <p className="mt-1 text-xs text-muted-foreground">Use the location details the field team recognises.</p>
                      </div>
                      <Button type="button" size="sm" variant="ghost" onClick={() => setStoreForm(false)}>
                        Cancel
                      </Button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <AdminField label="Store / chain name">
                        <Input required value={storeName} onChange={(event) => setStoreName(event.target.value)} placeholder="e.g. DMart" />
                      </AdminField>
                      <AdminField label="City">
                        <Input required value={storeCity} onChange={(event) => setStoreCity(event.target.value)} placeholder="e.g. Coimbatore" />
                      </AdminField>
                      <AdminField label="Outlet area">
                        <Input required value={storeArea} onChange={(event) => setStoreArea(event.target.value)} placeholder="e.g. Peelamedu" />
                      </AdminField>
                      <AdminField label="District">
                        <Input value={storeDistrict} onChange={(event) => setStoreDistrict(event.target.value)} placeholder="Defaults to city" />
                      </AdminField>
                      <AdminField label="State">
                        <Input required value={storeState} onChange={(event) => setStoreState(event.target.value)} />
                      </AdminField>
                      <AdminField label="Full address">
                        <Input required value={storeAddress} onChange={(event) => setStoreAddress(event.target.value)} placeholder="Full outlet address" />
                      </AdminField>
                      <div className="flex items-end">
                        <Button type="submit" className="gap-2">
                          <Save className="size-4" /> Save outlet
                        </Button>
                      </div>
                    </div>
                  </form>
                )}
                <TableShell>
                  <TableToolbar>
                    <TableSearch label="Search outlets" placeholder="Search name, area, address" value={storeSearch} onChange={(v) => { setStoreSearch(v); setStorePage(0); }} />
                    <TableFilter label="Filter by city" value={storeCityFilter} onChange={(v) => { setStoreCityFilter(v); setStorePage(0); }}>
                      <option>All cities</option>
                      {storeCities.map((city) => (
                        <option key={city}>{city}</option>
                      ))}
                    </TableFilter>
                  </TableToolbar>
                  <TableSummary shown={filteredStores.length} total={stores.length} noun="outlets" />
                  <TableScroll>
                    <TableHead cols={STORE_COLS} minWidth="760px">
                      <span>Outlet</span>
                      <span>City</span>
                      <span>State</span>
                      <span>Address</span>
                      <span className="text-right">Actions</span>
                    </TableHead>
                    {pagedStores.length ? (
                      pagedStores.map((store) => (
                        <div key={store.id} className={ROW_CLASS} style={{ gridTemplateColumns: STORE_COLS, minWidth: "760px" }}>
                          <span className="flex min-w-0 items-center gap-3">
                            <span className="grid size-9 shrink-0 place-items-center rounded-sm bg-secondary text-foreground">
                              <Store className="size-4" />
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-semibold text-foreground">{store.name}</span>
                              <span className="mt-0.5 block truncate text-xs text-muted-foreground">{store.area}</span>
                            </span>
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm text-foreground/80">{store.city}</span>
                            <span className="block truncate text-xs text-muted-foreground">{store.district ? `${store.district} district` : "District not set"}</span>
                          </span>
                          <span className="truncate text-sm text-foreground/80">{store.state}</span>
                          <span className="flex min-w-0 items-start gap-1.5 text-xs leading-5 text-muted-foreground">
                            <MapPin className="mt-1 size-3.5 shrink-0" />
                            <span className="line-clamp-2">{store.address}</span>
                          </span>
                          <MasterRecordActions
                            name={`${store.name} · ${store.area}`}
                            fields={[
                              { key: "name", label: "Store / chain name", value: store.name },
                              { key: "city", label: "City", value: store.city },
                              { key: "district", label: "District", value: store.district ?? "" },
                              { key: "state", label: "State", value: store.state },
                              { key: "area", label: "Outlet area", value: store.area },
                              { key: "address", label: "Full address", value: store.address },
                            ]}
                            onSave={(values) => {
                              updateStore({
                                ...store,
                                name: (values["name"] ?? "").trim(),
                                city: (values["city"] ?? "").trim(),
                                district: (values["district"] ?? "").trim(),
                                state: (values["state"] ?? "").trim(),
                                area: (values["area"] ?? "").trim(),
                                address: (values["address"] ?? "").trim(),
                              });
                              setNotice("Outlet updated in this browser preview.");
                            }}
                            onDelete={() => {
                              deleteStore(store.id);
                              setNotice("Outlet deleted from this browser preview.");
                            }}
                          />
                        </div>
                      ))
                    ) : (
                      <TableEmpty icon={Store} title="No outlets found" hint="Try a different name, area or city." />
                    )}
                  </TableScroll>
                  <TablePager page={safeStorePage} pageCount={storePageCount} onPage={setStorePage} />
                </TableShell>
              </section>
            )}

            {section === "Expenses" && <AdminExpenses />}
            {section === "Orders" && <AdminOrders />}

            {section === "Team" && (
              <section>
                <div className="mb-4 flex items-start gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                    <Shield className="size-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-base font-semibold">Staff access & roles</h2>
                    <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">
                      Prepare a role and agency assignment for each staff member. Staff sign in with the phone number and password set here.
                    </p>
                  </div>
                </div>
                <TableShell>
                  <TableSummary shown={staff.length} total={staff.length} noun={staff.length === 1 ? "team member" : "team members"} />
                  <TableScroll>
                    <TableHead cols={TEAM_COLS} minWidth="640px">
                      <span>Team member</span>
                      <span>Role</span>
                      <span>Agency</span>
                      <span>Status</span>
                    </TableHead>
                    {teamPaging.visible.length === 0 && <TableEmpty icon={UsersRound} title="No team members yet" hint="Add marketing staff and admins with their phone and password." />}
                    {teamPaging.visible.map((person) => (
                      <button
                        key={person.id}
                        type="button"
                        onClick={() => {
                          setEditingStaff(person);
                          setStaffEditorOpen(true);
                        }}
                        className={`${ROW_CLASS} ${ROW_INTERACTIVE}`}
                        style={{ gridTemplateColumns: TEAM_COLS, minWidth: "640px" }}
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-foreground">{person.name}</span>
                          <span className="mt-0.5 block truncate text-xs text-muted-foreground">{person.phone || person.email || "No phone set"}</span>
                        </span>
                        <span className={CELL}>{person.role}</span>
                        <span className={CELL}>{person.agency}</span>
                        <StatusBadge on={person.status === "Active"} onLabel="Active" offLabel="Inactive" />
                      </button>
                    ))}
                  </TableScroll>
                  <TablePager page={teamPaging.page} pageCount={teamPaging.pageCount} onPage={teamPaging.setPage} />
                </TableShell>
                <TeamMemberEditor
                  member={editingStaff}
                  agencies={staffAgencyOptions}
                  open={staffEditorOpen}
                  onClose={() => setStaffEditorOpen(false)}
                  onSave={(person) => {
                    if (person.id) {
                      updateStaff({ ...person, id: person.id });
                      setNotice("Team member updated.");
                    } else {
                      addStaff(person);
                      setNotice("Team member added.");
                    }
                    setStaffEditorOpen(false);
                  }}
                  onDelete={(id) => {
                    deleteStaff(id);
                    setNotice("Team member removed.");
                    setStaffEditorOpen(false);
                  }}
                />
              </section>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
