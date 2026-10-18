import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Crosshair,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Search,
  Send,
  ShoppingBasket,
  ShoppingCart,
  Store as StoreIcon,
  TicketPercent,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProductGallery } from "@/components/product-gallery";
import { productPhotos } from "@/lib/product-photos";
import { SearchableChoice } from "@/components/searchable-choice";
import { outletsForStore, storeNamesForCity } from "@/lib/store-selection";
import { OrderDesktopSidebar } from "@/components/order-desktop-sidebar";
import { useRequireStaff } from "@/components/field-session";
import { BrandMark, ProfileMenuButton } from "@/components/profile-menu";
import { todayIso } from "@/lib/coupons";
import { Textarea } from "@/components/ui/textarea";
import {
  formatRupees,
  resolveProductPrice,
  useWorkspaceData,
  type Product,
  type Store,
} from "@/lib/workspace-data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Take a field order | Gopal Karpooram" },
      { name: "description", content: "Select a store, add products and quantities, then send your field order from the Gopal Karpooram workspace." },
      { property: "og:title", content: "Take a field order | Gopal Karpooram" },
      { property: "og:description", content: "Select a store, add products and quantities, then send your field order from the Gopal Karpooram workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OrderDesk,
});

type CartLine = { productId: string; quantity: number };
type Step = "details" | "products" | "send";


import { couponDiscount, describeDiscount, eligibleCoupons, type Coupon } from "@/lib/coupons";

function OrderDesk() {
  const staffMember = useRequireStaff();
  if (!staffMember) return <main className="min-h-screen bg-background" aria-busy="true" />;
  return <OrderDeskScreen staffName={staffMember.name} />;
}

function OrderDeskScreen({ staffName }: { staffName: string }) {
  const [remark, setRemark] = useState("");
  const [savedOrderNumber, setSavedOrderNumber] = useState("");
  const { products, stores, prices, coupons, currentStaff, addOrder } = useWorkspaceData();
  const availableProducts = products.filter((product) => product.active);
  const cities = Array.from(new Set(stores.map((store) => store.city)));
  const agencies = Array.from(new Set(prices.map((price) => price.agency)));

  const [step, setStep] = useState<Step>("details");
  const [city, setCity] = useState("Coimbatore");
  const storesForCity = stores.filter((store) => store.city === city);
  const [storeName, setStoreName] = useState("");
  const [storeId, setStoreId] = useState("");
  const storeNames = storeNamesForCity(stores, city);
  const storeOutlets = outletsForStore(stores, city, storeName);
  const [agency, setAgency] = useState("All agencies");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All items");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [visitLocation, setVisitLocation] = useState("");
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [shareNote, setShareNote] = useState("");
  const [activeProductId, setActiveProductId] = useState<string | null>(null);
  const [sheetQuantity, setSheetQuantity] = useState(1);

  const selectedStore = storeOutlets.find((store) => store.id === storeId);
  const categories = Array.from(new Set(availableProducts.map((product) => product.category)));
  const filteredProducts = availableProducts.filter((product) => {
    const searchMatch = `${product.name} ${product.description} ${product.category}`
      .toLowerCase()
      .includes(search.toLowerCase());
    return searchMatch && (category === "All items" || product.category === category);
  });

  const activeProduct = availableProducts.find((product) => product.id === activeProductId) ?? null;

  function priceFor(product: Product, outlet: Store | undefined) {
    return outlet ? resolveProductPrice(prices, product.id, outlet.state, outlet.district, agency) : undefined;
  }

  const cartDetails = useMemo(
    () =>
      cart
        .map((line) => {
          const product = availableProducts.find((item) => item.id === line.productId);
          if (!product) return null;
          const price = priceFor(product, selectedStore);
          return { ...line, product, price, lineTotal: (price?.amount ?? 0) * line.quantity };
        })
        .filter((line): line is NonNullable<typeof line> => line !== null),
    [cart, availableProducts, prices, selectedStore, agency],
  );
  const subtotal = cartDetails.reduce((sum, line) => sum + line.lineTotal, 0);
  const gst = cartDetails.reduce(
    (sum, line) => sum + line.lineTotal * ((line.price?.gstRate ?? 0) / 100),
    0,
  );
  const offers = eligibleCoupons(coupons, subtotal, agency);
  const [appliedCode, setAppliedCode] = useState("");
  const [offerNote, setOfferNote] = useState("");
  const appliedCoupon = offers.find((coupon) => coupon.code === appliedCode);
  const discount = appliedCoupon ? couponDiscount(appliedCoupon, subtotal) : 0;
  const gstAfterDiscount = subtotal > 0 ? gst * (1 - discount / subtotal) : 0;
  const total = subtotal - discount + gstAfterDiscount;
  useEffect(() => { setSavedOrderNumber(""); }, [cart, remark, appliedCode, storeId]);
  useEffect(() => {
    if (appliedCode && !appliedCoupon) {
      setOfferNote(`${appliedCode} removed — this order is no longer in its range.`);
      setAppliedCode("");
    }
  }, [appliedCode, appliedCoupon]);
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    if (!storeNames.includes(storeName)) {
      setStoreName("");
      setStoreId("");
      return;
    }
    if (storeId && !storeOutlets.some((store) => store.id === storeId)) setStoreId("");
  }, [storeNames, storeName, storeOutlets, storeId]);

  useEffect(() => {
    if (!agencies.includes(agency)) setAgency("");
  }, [agencies, agency]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  function updateQuantity(productId: string, next: number) {
    setCart((current) => {
      const existing = current.find((line) => line.productId === productId);
      if (next <= 0) return current.filter((line) => line.productId !== productId);
      if (existing) {
        return current.map((line) =>
          line.productId === productId ? { ...line, quantity: next } : line,
        );
      }
      return [...current, { productId, quantity: next }];
    });
  }

  function openProductSheet(productId: string) {
    const existing = cart.find((line) => line.productId === productId);
    setSheetQuantity(existing?.quantity ?? 1);
    setActiveProductId(productId);
  }

  function confirmProductSheet() {
    if (!activeProduct) return;
    updateQuantity(activeProduct.id, sheetQuantity);
    setActiveProductId(null);
  }

  function captureLocation() {
    setLocationError("");
    if (!navigator.geolocation) {
      setLocationError("This browser cannot access your location. Enter it below instead.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coords.latitude}&lon=${coords.longitude}`,
          );
          const result = await response.json();
          const address = result.address ?? {};
          setVisitLocation(
            [address.suburb, address.neighbourhood, address.city_district, address.city, address.town, address.state]
              .filter((value, index, all) => value && all.indexOf(value) === index)
              .slice(0, 3)
              .join(", ") || `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`,
          );
        } catch {
          setVisitLocation(`${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`);
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocationError("Location unavailable. You can type the visit location instead.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  }


  function openWhatsapp() {
    if (!savedOrderNumber && selectedStore && currentStaff && cartDetails.length > 0) {
      const saved = addOrder({
        staffId: currentStaff.id,
        staffName,
        date: todayIso(),
        storeId: selectedStore.id,
        storeName: selectedStore.name,
        area: selectedStore.area,
        city,
        agency,
        ...(visitLocation ? { visitLocation } : {}),
        lines: cartDetails.map((l) => ({ productId: l.product.id, name: l.product.name, unit: l.product.unit, quantity: l.quantity, unitPrice: l.price?.amount ?? 0, gstRate: l.price?.gstRate ?? 0 })),
        ...(appliedCoupon ? { couponCode: appliedCoupon.code, couponTitle: appliedCoupon.title } : {}),
        discount,
        ...(remark.trim() ? { remark: remark.trim() } : {}),
      });
      setSavedOrderNumber(saved.number);
    }
    const lines = [
      "Gopal Karpooram · new order draft",
      `Store: ${selectedStore?.name ?? ""} · ${[selectedStore?.state, selectedStore?.district, city, selectedStore?.area].filter(Boolean).join(", ")}`,
      `Agency: ${agency}`,
      `Taken by: ${staffName}`,
      `Visit location: ${visitLocation || "Not captured"}`,
      "",
      ...cartDetails.map(
        (line) => `${line.product.name} × ${line.quantity} — ${formatRupees(line.lineTotal)}`,
      ),
      "",
      `Subtotal: ${formatRupees(subtotal)}`,
      ...(appliedCoupon ? [`Coupon ${appliedCoupon.code} (${appliedCoupon.title}): -${formatRupees(discount)}`] : []),
      `GST: ${formatRupees(gstAfterDiscount)}`,
      `Total: ${formatRupees(total)}`,
      ...(remark.trim() ? ["", `Remark: ${remark.trim()}`] : []),
      "Illustrative sample catalog and pricing. Confirm before processing.",
    ];
    window.open(`https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`, "_blank", "noopener,noreferrer");
    setShareNote("Saved to your order history. WhatsApp opened with the details for you to send.");
  }


  const detailsReady = Boolean(selectedStore) && agencies.includes(agency);

  return (
    <main className="min-h-screen bg-background text-foreground lg:flex lg:items-start">
      <OrderDesktopSidebar />
      <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur lg:hidden">
        {step === "details" ? (
          <div className="grid h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4">
            <BrandMark />
            <ProfileMenuButton />
          </div>
        ) : (
          <div className="grid h-14 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 px-2">
            <button
              type="button"
              aria-label="Back"
              onClick={() => { setStep(step === "send" ? "products" : "details"); window.scrollTo({ top: 0 }); }}
              className="grid size-10 shrink-0 place-items-center rounded-full text-foreground hover:bg-secondary"
            >
              <ArrowLeft className="size-5" />
            </button>
            <div className="min-w-0">
              <span className="block truncate text-sm font-semibold">{step === "send" ? "Send order" : "Add products"}</span>
              {selectedStore && <span className="block truncate text-[11px] text-muted-foreground">{selectedStore.name} · {selectedStore.area}</span>}
            </div>
          </div>
        )}
      </header>

      <header className="sticky top-0 z-30 hidden h-[66px] grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-border bg-card/95 px-6 backdrop-blur lg:grid xl:px-8 print:hidden">
        <div className="flex min-w-0 items-center gap-3 text-xs"><span className="shrink-0 text-muted-foreground">Field orders</span><ChevronDown className="size-3 -rotate-90 text-muted-foreground" /><span className="truncate font-semibold">New order</span></div>
        <div className="flex shrink-0 items-center gap-3"><span className="text-[11px] text-muted-foreground">Preview mode</span><span className="grid size-8 place-items-center rounded-full bg-accent text-xs font-semibold text-primary">GK</span></div>
      </header>

      <div className="mx-auto max-w-3xl px-4 pb-32 pt-5 sm:pb-16 lg:max-w-[1440px] lg:px-6 lg:pb-12 lg:pt-8 xl:px-8">
        <div className="mb-7 hidden items-center gap-4 border-b border-border pb-6 lg:flex">
          <div className="min-w-0"><p className="mb-1.5 text-[10px] font-semibold text-primary">FIELD SALES</p><h2 className="font-display text-2xl font-semibold">New field order</h2></div>
        </div>


        <div className={step === "send" ? "" : "lg:grid lg:grid-cols-[minmax(0,1fr)_256px] lg:items-start lg:gap-6 xl:grid-cols-[minmax(0,1fr)_288px] xl:gap-8 2xl:grid-cols-[minmax(0,1fr)_320px]"}>
        {step === "details" && (
          <section aria-label="Visit details" className="min-w-0">
            <div className="mb-5">
              <div className="mb-1.5 flex items-center gap-2 text-[10px] font-semibold text-primary sm:text-xs">
                <span className="size-1.5 rounded-full bg-primary" /> STEP 1 OF 3
              </div>
              <h1 className="font-display text-[23px] font-semibold leading-tight sm:text-[28px] lg:text-[32px]">
                Select your outlet
              </h1>
              <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                Example outlets · Coimbatore and other cities
              </p>
            </div>

            <div className="min-w-0 space-y-5 lg:grid lg:grid-cols-2 lg:gap-5 lg:space-y-0">
              <div className="min-w-0 lg:col-span-2">
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"><MapPin className="size-3.5 text-primary" /> CITY</p>
                <SearchableChoice label="Select city" value={city} placeholder="Select a city" options={cities.map((value) => ({ value, label: value }))} onChange={(value) => { setCity(value); setStoreName(""); setStoreId(""); }} />
              </div>
              <div className="min-w-0 lg:col-span-2">
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"><StoreIcon className="size-3.5 text-primary" /> STORE</p>
                <SearchableChoice label="Select store" value={storeName} placeholder="Select a store" disabled={!city || !storesForCity.length} options={storeNames.map((value) => ({ value, label: value }))} onChange={(value) => { setStoreName(value); setStoreId(""); }} />
              </div>
              <div className="min-w-0 lg:col-span-2">
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"><MapPin className="size-3.5 text-primary" /> STORE ADDRESS</p>
                <SearchableChoice label="Select store address" value={storeId} placeholder={storeName ? "Select an address" : "Select a store first"} disabled={!storeName} options={storeOutlets.map((outlet) => ({ value: outlet.id, label: outlet.area, detail: outlet.address }))} onChange={setStoreId} />
              </div>
              <div className="min-w-0 lg:col-span-2">
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"><ClipboardList className="size-3.5 text-primary" /> PRICE LIST</p>
                <SearchableChoice label="Select price list" value={agency} placeholder="Select a price list" options={agencies.map((value) => ({ value, label: value }))} onChange={setAgency} />
              </div>

              <div className="min-w-0 rounded-md border border-border bg-card p-3.5 lg:col-span-2 lg:p-4">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-xs font-semibold">
                      <Navigation className="size-3.5 text-primary" /> Visit location
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground">Optional</span>
                    </p>
                    <p className="mt-1 text-[11px] leading-4 text-muted-foreground">
                      Records where this entry is made from, even if you are not at the outlet.
                    </p>
                  </div>
                  <Button variant="outline" size="sm" className="shrink-0 gap-2" onClick={captureLocation} disabled={locating}>
                    <Crosshair className={`size-3.5 ${locating ? "animate-spin" : ""}`} />
                    {locating ? "Locating…" : visitLocation ? "Refresh" : "Use current"}
                  </Button>
                </div>
                {visitLocation && (
                  <Input
                    aria-label="Order entry location"
                    value={visitLocation}
                    onChange={(event) => setVisitLocation(event.target.value)}
                    className="mt-2.5 h-9 text-xs"
                  />
                )}
                {locationError && <p role="alert" className="mt-2 text-xs text-destructive">{locationError}</p>}
              </div>
            </div>

            <Button
              className="mt-5 h-12 w-full gap-2 text-sm font-semibold lg:ml-auto lg:flex lg:w-auto lg:min-w-64 lg:px-6"
              disabled={!detailsReady}
              onClick={() => setStep("products")}
            >
              Continue to products <ArrowRight className="size-4" />
            </Button>
          </section>
        )}

        {step === "products" && (
          <section aria-label="Add products" className="min-w-0">
            <div className="mb-4">
              <Button variant="ghost" size="sm" className="hidden -ml-2 mb-1 h-8 gap-1.5 px-2 text-xs text-muted-foreground lg:inline-flex" onClick={() => setStep("details")}>
                <ArrowLeft className="size-4" /> Back to outlet details
              </Button>
              <div className="mb-1.5 flex items-center gap-2 text-[10px] font-semibold text-primary sm:text-xs">
                <span className="size-1.5 rounded-full bg-primary" /> STEP 2 OF 3
              </div>
              <h1 className="font-display text-[23px] font-semibold leading-tight sm:text-[28px]">Add products</h1>
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {selectedStore?.name} · {selectedStore?.state ?? "Tamil Nadu"} · {agency}
              </p>
            </div>


            <div className="sticky top-14 z-20 -mx-4 bg-background px-4 py-3 lg:top-[66px] lg:mx-0 lg:px-0 lg:pt-2 lg:pb-4">
              <div role="search" className="grid h-12 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-lg bg-secondary px-3.5 focus-within:ring-2 focus-within:ring-primary/30">
                <Search className="size-[18px] shrink-0 text-muted-foreground" />
                <Input
                  aria-label="Search products"
                  placeholder="Search products"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="h-full min-w-0 rounded-none border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
                />
                {search && <Button variant="ghost" size="icon" aria-label="Clear product search" className="size-8 text-muted-foreground" onClick={() => setSearch("")}><X className="size-4" /></Button>}
              </div>
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Filter by category">
                {["All items", ...categories].map((item) => (
                  <Button
                    key={item}
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-pressed={category === item}
                    className={`h-9 shrink-0 rounded-full border-0 px-3.5 text-xs shadow-none ${category === item ? "bg-accent font-semibold text-primary hover:bg-accent hover:text-primary" : "bg-muted text-muted-foreground hover:bg-secondary hover:text-foreground"}`}
                    onClick={() => setCategory(item)}
                  >
                    {item}
                  </Button>
                ))}
              </div>
            </div>

            <p className="mt-3 text-[11px] text-muted-foreground">{filteredProducts.length} products · Example catalog</p>
            {filteredProducts.length ? (
              <div className="mt-3 grid grid-cols-2 gap-3 sm:gap-4 lg:mt-4 2xl:grid-cols-3">
                {filteredProducts.map((product) => {
                  const quantity = cart.find((line) => line.productId === product.id)?.quantity ?? 0;
                  const price = priceFor(product, selectedStore);
                  return (
                    <article
                      key={product.id}
                      className="group flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-card transition-colors hover:border-ring/40"
                    >
                      <Button
                        variant="ghost"
                        type="button"
                        className="relative aspect-[4/3] h-auto w-full overflow-hidden rounded-none bg-muted p-0 hover:bg-muted"
                        onClick={() => openProductSheet(product.id)}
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
                        <span className="absolute left-2 top-2 rounded-full bg-background/90 px-2 py-0.5 text-[10px] font-semibold text-muted-foreground backdrop-blur">
                          {product.category}
                        </span>
                        {quantity > 0 && (
                          <span className="absolute right-2 top-2 grid min-w-6 place-items-center rounded-full bg-primary px-1.5 py-1 text-[11px] font-bold text-primary-foreground">
                            {quantity}
                          </span>
                        )}
                      </Button>
                      <div className="flex min-w-0 flex-1 flex-col p-2.5 sm:p-3 lg:p-4">
                        <h3 className="min-h-9 text-xs font-semibold leading-[18px] sm:text-sm">{product.name}</h3>
                        <p className="mt-1 flex flex-wrap gap-x-1 text-[10px] leading-4 text-muted-foreground sm:text-xs"><span className="whitespace-nowrap">Per unit</span><span aria-hidden="true">·</span><span className="whitespace-nowrap">{product.unit}</span></p>
                        <div className="mt-auto pt-2.5">
                          <div className="min-w-0">
                            {price ? (
                              <span className="whitespace-nowrap text-sm font-bold tabular-nums sm:text-[15px]">
                                {formatRupees(price.amount)}
                              </span>
                            ) : (
                              <span className="whitespace-nowrap text-xs font-semibold text-muted-foreground">Price not set</span>
                            )}
                            {(price?.gstRate ?? 0) > 0 && (
                              <span className="block text-[10px] text-muted-foreground">+ {price?.gstRate}% GST</span>
                            )}
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="mt-2.5 h-9 w-full gap-1 border-primary/20 bg-accent px-3 text-xs font-semibold text-primary shadow-none hover:bg-primary/15 hover:text-primary"
                            aria-label={`Add ${product.name}`}
                            disabled={!price}
                            onClick={() => openProductSheet(product.id)}
                          >
                            <Plus className="size-3.5" /> {quantity > 0 ? "EDIT" : "ADD"}
                          </Button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="mt-4 grid min-h-48 place-items-center rounded-lg border border-dashed border-border bg-card/50 p-8 text-center">
                <div>
                  <Search className="mx-auto size-5 text-muted-foreground" />
                  <p className="mt-3 text-sm font-semibold">No matching products</p>
                  <p className="mt-1 text-xs text-muted-foreground">Try another search or category.</p>
                </div>
              </div>
            )}
          </section>
        )}

        {step === "send" && (
          <section aria-label="Send order" className="lg:grid lg:grid-cols-[minmax(0,1fr)_256px] lg:items-start lg:gap-x-6 xl:grid-cols-[minmax(0,1fr)_288px] xl:gap-x-8">
            <div className="mb-5 lg:col-span-2 lg:mb-8">
              <Button variant="ghost" size="sm" className="hidden -ml-2 mb-1 h-8 gap-1.5 px-2 text-xs text-muted-foreground lg:inline-flex" onClick={() => setStep("products")}>
                <ArrowLeft className="size-4" /> Back to products
              </Button>
              <div className="mb-1.5 flex items-center gap-2 text-[10px] font-semibold text-primary sm:text-xs">
                <span className="size-1.5 rounded-full bg-primary" /> STEP 3 OF 3
              </div>
              <h1 className="font-display text-[23px] font-semibold leading-tight sm:text-[28px]">Send the order</h1>
              <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                Check the items and total, then share with the sales team.
              </p>
            </div>


            <div className="min-w-0">
            <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                  <StoreIcon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {selectedStore?.name ?? "Select a store"} · {selectedStore?.area ?? ""}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {[selectedStore?.state, selectedStore?.district, city].filter(Boolean).join(", ")} · {agency}
                  </p>
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin className="size-3.5 shrink-0" />
                    <span className="truncate">Entry from: {visitLocation || "Location not captured"}</span>
                  </p>
                </div>
                <Button variant="ghost" size="sm" className="shrink-0 text-xs text-primary" onClick={() => setStep("details")}>
                  Edit
                </Button>
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <h2 className="text-sm font-semibold">{itemCount} {itemCount === 1 ? "item" : "items"}</h2>
                <Button variant="ghost" size="sm" className="text-xs text-primary" onClick={() => setStep("products")}>
                  Add more
                </Button>
              </div>
              {cartDetails.length ? (
                <div className="divide-y divide-border px-4">
                  {cartDetails.map((line) => (
                    <div key={line.product.id} className="flex items-center gap-3 py-3">
                      <img
                        src={line.product.image}
                        alt=""
                        width={1024}
                        height={1024}
                        className="size-11 shrink-0 rounded-md object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold sm:text-sm">{line.product.name}</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                          {line.quantity} × {formatRupees(line.price?.amount ?? 0)}
                        </p>
                      </div>
                      <QuantityStepper
                        label={line.product.name}
                        value={line.quantity}
                        onChange={(next) => updateQuantity(line.product.id, next)}
                      />
                      <span className="w-16 shrink-0 text-right text-xs font-semibold tabular-nums sm:text-sm">
                        {formatRupees(line.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="px-5 py-10 text-center">
                  <span className="mx-auto grid size-12 place-items-center rounded-full bg-secondary text-muted-foreground">
                    <ShoppingBasket className="size-5" />
                  </span>
                  <p className="mt-3 text-sm font-semibold">Your order is empty</p>
                  <Button variant="outline" size="sm" className="mt-3 gap-1.5" onClick={() => setStep("products")}>
                    <Plus className="size-3.5" /> Add products
                  </Button>
                </div>
              )}
              {cartDetails.length > 0 && (
                <div className="border-t border-border px-4 py-4 lg:hidden">
                  <OffersCard offers={offers} subtotal={subtotal} appliedCode={appliedCoupon?.code ?? ""} note={offerNote} onApply={(code) => { setAppliedCode(code); setOfferNote(""); }} />
                  <PriceBreakdown subtotal={subtotal} gst={gstAfterDiscount} total={total} discount={discount} code={appliedCoupon?.code} />
                </div>
              )}
              <div className="border-t border-border px-4 py-4">
                <label htmlFor="order-remark" className="text-sm font-semibold">Remark for sales team <span className="font-normal text-muted-foreground">(optional)</span></label>
                <Textarea id="order-remark" value={remark} onChange={(e) => setRemark(e.target.value)} maxLength={300} rows={3} placeholder="e.g. Deliver before Monday, call the manager on arrival" className="mt-2 resize-y" />
                <p className="mt-1 text-right text-[11px] text-muted-foreground">{remark.length}/300</p>
              </div>
            </div>

            </div>
            <div className="lg:sticky lg:top-24 lg:border-l lg:border-border lg:pl-5 xl:pl-6">
            <div className="hidden lg:block">
              <OffersCard offers={offers} subtotal={subtotal} appliedCode={appliedCoupon?.code ?? ""} note={offerNote} onApply={(code) => { setAppliedCode(code); setOfferNote(""); }} />
              <h2 className="mb-5 text-lg font-semibold">Order total</h2>
              <PriceBreakdown subtotal={subtotal} gst={gstAfterDiscount} total={total} discount={discount} code={appliedCoupon?.code} />
            </div>
            <p className="mt-4 rounded-md border border-warning/20 bg-warning/5 px-3 py-2.5 text-xs leading-5 text-muted-foreground">
              Preview only. Sending opens WhatsApp with the order text; it does not send or attach files automatically.
              Product and price examples need client confirmation.
            </p>

            {shareNote && (
              <p role="status" className="mt-3 flex items-start gap-2 rounded-md bg-success/10 px-3 py-2.5 text-xs leading-5 text-success">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" /> {shareNote}
              </p>
            )}

            <div className="mt-5 space-y-2.5">
              <Button
                className="hidden h-12 w-full gap-2 text-sm font-semibold lg:flex"
                disabled={!cartDetails.length || !selectedStore}
                onClick={openWhatsapp}
              >
                <Send className="size-4" /> Send order in WhatsApp
              </Button>
            </div>

            </div>
          </section>
        )}
        {step !== "send" && (
          <aside aria-label={step === "details" ? "Selected outlet" : "Order cart"} className="hidden min-w-0 lg:sticky lg:top-24 lg:block">
            <div className="rounded-lg border border-border bg-card p-5">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold">{step === "details" ? "Selected outlet" : "Your order"}</h2>
              {step === "products" && <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-accent-foreground">{itemCount} items</span>}
            </div>
            <div className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-md bg-accent text-primary"><StoreIcon className="size-5" /></span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{selectedStore?.name ?? "Select a store"}</p>
                <p className="mt-1 truncate text-xs leading-5 text-muted-foreground">{selectedStore ? [selectedStore.state, selectedStore.district, city, selectedStore.area].filter(Boolean).join(" · ") : "Choose a city, store and address"}</p>
              </div>
            </div>
            {step === "details" ? (
              <dl className="mt-5 space-y-4 border-t border-border pt-5 text-sm">
                <div><dt className="text-xs text-muted-foreground">State</dt><dd className="mt-1">{selectedStore?.state ?? "—"}</dd></div>
                <div><dt className="text-xs text-muted-foreground">District</dt><dd className="mt-1">{selectedStore?.district || "State-wide"}</dd></div>
                <div><dt className="text-xs text-muted-foreground">City</dt><dd className="mt-1">{selectedStore?.city || city || "—"}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Store address</dt><dd className="mt-1 leading-6">{selectedStore?.address ?? "—"}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Price list</dt><dd className="mt-1">{agency}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Order entry location</dt><dd className="mt-1 [overflow-wrap:anywhere]">{visitLocation || "Not captured"}</dd></div>
              </dl>
            ) : (
              <>
                {cartDetails.length ? (
                  <div className="mt-5 max-h-[40dvh] divide-y divide-border overflow-y-auto border-y border-border">
                    {cartDetails.map((line) => (
                      <div key={line.product.id} className="py-4">
                        <div className="flex items-center gap-3">
                          <img src={line.product.image} alt="" className="size-12 shrink-0 rounded-md object-cover" />
                          <div className="min-w-0"><p className="text-sm font-semibold">{line.product.name}</p><p className="mt-1 text-xs text-muted-foreground">{formatRupees(line.price?.amount ?? 0)} / {line.product.unit}</p></div>
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <QuantityStepper label={line.product.name} value={line.quantity} onChange={(next) => updateQuantity(line.product.id, next)} />
                          <span className="text-sm font-semibold tabular-nums">{formatRupees(line.lineTotal)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="my-8 border-y border-dashed border-border py-10 text-center"><ShoppingBasket className="mx-auto size-8 text-muted-foreground" /><p className="mt-3 text-sm font-semibold">Your order is empty</p></div>
                )}
                <div className="mt-6"><PriceBreakdown subtotal={subtotal} gst={gstAfterDiscount} total={total} discount={discount} code={appliedCoupon?.code} /></div>
                <Button className="mt-6 h-12 w-full gap-2" disabled={!itemCount} onClick={() => setStep("send")}>Continue to Send <ArrowRight className="size-4" /></Button>
              </>
            )}
            <p className="mt-6 text-xs leading-5 text-muted-foreground">Example catalog, outlets and pricing.</p>
            </div>
          </aside>
        )}
        </div>
      </div>

      {step === "products" && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
          <div className="mx-auto max-w-3xl">
            {offers.length > 0 && (
              <p className="mb-2 flex items-center justify-center gap-1.5 text-xs font-semibold text-success"><TicketPercent className="size-3.5" /> {offers.length === 1 ? `${offers[0]!.code} unlocked · save ${formatRupees(couponDiscount(offers[0]!, subtotal))}` : `${offers.length} offers unlocked`} — apply on next step</p>
            )}
            {itemCount ? (
              <Button className="h-12 w-full justify-between text-sm font-semibold" onClick={() => setStep("send")}>
                <span className="flex items-center gap-2">
                  <ShoppingCart className="size-4" /> {itemCount} {itemCount === 1 ? "item" : "items"}
                </span>
                <span className="flex items-center gap-2">
                  Continue · {formatRupees(total)} <ArrowRight className="size-4" />
                </span>
              </Button>
            ) : (
              <p className="flex h-11 items-center justify-center gap-2 rounded-md border border-dashed border-border text-xs text-muted-foreground">
                <ShoppingBasket className="size-4" /> Tap a product to add it to the order
              </p>
            )}
          </div>
        </div>
      )}

      {step === "send" && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
          <div className="mx-auto max-w-3xl">
            <Button
              className="h-12 w-full gap-2 text-sm font-semibold"
              disabled={!cartDetails.length || !selectedStore}
              onClick={openWhatsapp}
            >
              <Send className="size-4" /> Send order in WhatsApp
            </Button>
          </div>
        </div>
      )}


      {activeProduct && (
        <div
          className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-sm"
          role="presentation"
          onClick={() => setActiveProductId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${activeProduct.name} details`}
            className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] w-full max-w-xl flex-col overflow-y-auto rounded-t-2xl border border-border bg-background pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl lg:inset-0 lg:m-auto lg:h-fit lg:max-h-[85vh] lg:max-w-3xl lg:flex-row lg:overflow-hidden lg:rounded-2xl lg:pb-0"
             onClick={(event) => event.stopPropagation()}
          >
            <div className="relative lg:flex lg:w-[46%] lg:shrink-0 lg:flex-col lg:justify-center lg:border-r lg:border-border">
              <ProductGallery key={activeProduct.id} images={productPhotos(activeProduct)} name={activeProduct.name} />
              <Button
                variant="ghost"
                size="icon"
                aria-label="Close product details"
                className="absolute right-3 top-3 size-9 rounded-full bg-background/90 backdrop-blur lg:hidden"
                onClick={() => setActiveProductId(null)}
                >
                <X className="size-4" />
              </Button>
              <span className="absolute left-3 top-3 rounded-full bg-background/90 px-2.5 py-1 text-[10px] font-semibold text-muted-foreground backdrop-blur lg:hidden">
                {activeProduct.category}
              </span>
            </div>
            <div className="relative px-5 pt-4 lg:flex lg:min-w-0 lg:flex-1 lg:flex-col lg:justify-center lg:overflow-y-auto lg:px-8 lg:py-8">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Close product details"
                className="absolute right-4 top-4 hidden size-9 rounded-full lg:inline-flex"
                onClick={() => setActiveProductId(null)}
                >
                <X className="size-4" />
              </Button>
              <span className="mb-3 hidden w-fit rounded-full bg-secondary px-2.5 py-1 text-[10px] font-semibold text-muted-foreground lg:inline-block">
                {activeProduct.category}
              </span>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                   <h2 className="font-display text-lg font-semibold leading-tight lg:text-2xl">{activeProduct.name}</h2>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">{activeProduct.description}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-lg font-bold tabular-nums lg:text-2xl">
                    {priceFor(activeProduct, selectedStore) ? formatRupees(priceFor(activeProduct, selectedStore)?.amount ?? 0) : "Price not set"}
                  </p>
                  <p className="text-[10px] text-muted-foreground">per unit</p>
                </div>
              </div>
              {(priceFor(activeProduct, selectedStore)?.gstRate ?? 0) > 0 && (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  + {priceFor(activeProduct, selectedStore)?.gstRate}% GST applies
                </p>
              )}

              <div className="mt-4 border-t border-border pt-4">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><p className="text-xs font-semibold">Quantity <span className="font-normal text-muted-foreground">(units)</span></p><p className="text-[11px] text-muted-foreground">1 unit · {activeProduct.unit}</p></div>
                <div className="mt-2.5 flex items-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-11 shrink-0 rounded-full"
                    aria-label={`Remove one ${activeProduct.name}`}
                    onClick={() => setSheetQuantity((value) => Math.max(1, value - 1))}
                  >
                    <Minus className="size-4" />
                  </Button>
                  <Input
                    type="number"
                    min="1"
                    step="1"
                    inputMode="numeric"
                    value={sheetQuantity}
                    aria-label={`${activeProduct.name} quantity`}
                    onChange={(event) =>
                      setSheetQuantity(Math.max(1, Number.parseInt(event.target.value, 10) || 1))
                    }
                    className="h-12 flex-1 rounded-md text-center text-lg font-bold tabular-nums"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-11 shrink-0 rounded-full"
                    aria-label={`Add one ${activeProduct.name}`}
                    onClick={() => setSheetQuantity((value) => value + 1)}
                  >
                    <Plus className="size-4" />
                  </Button>
                </div>
              </div>

              <Button className="mt-4 h-12 w-full justify-between text-sm font-semibold" onClick={confirmProductSheet} disabled={!priceFor(activeProduct, selectedStore)}>
                <span className="flex items-center gap-2">
                  <ShoppingCart className="size-4" />
                  {cart.some((line) => line.productId === activeProduct.id) ? "Update cart" : "Add to cart"}
                </span>
                <span className="tabular-nums">
                  {formatRupees((priceFor(activeProduct, selectedStore)?.amount ?? 0) * sheetQuantity)}
                </span>
              </Button>
            </div>
          </div>
        </div>
      )}
      </div>
    </main>
  );
}

function QuantityStepper({ label, value, onChange }: { label: string; value: number; onChange: (next: number) => void }) {
  return (
    <div
      className="flex h-8 w-[92px] shrink-0 items-center justify-between overflow-hidden rounded-full border border-primary/30 bg-primary/10 text-primary"
      aria-label={`${label} quantity`}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-7 shrink-0 rounded-none hover:bg-primary/15 hover:text-primary"
        aria-label={`Remove one ${label}`}
        onClick={() => onChange(value - 1)}
      >
        <Minus className="size-3.5" />
      </Button>
      <span className="min-w-0 flex-1 text-center text-xs font-bold tabular-nums">{value}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-7 shrink-0 rounded-none hover:bg-primary/15 hover:text-primary"
        aria-label={`Add one ${label}`}
        onClick={() => onChange(value + 1)}
      >
        <Plus className="size-3.5" />
      </Button>
    </div>
  );
}

function OffersCard({ offers, subtotal, appliedCode, note, onApply }: {
  offers: Coupon[]; subtotal: number; appliedCode: string; note: string; onApply: (code: string) => void;
}) {
  if (!offers.length && !note) return null;
  return (
    <div className="mb-5 space-y-2">
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Offers for this order</p>
      {note && <p role="status" className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">{note}</p>}
      {offers.map((offer, index) => {
        const applied = offer.code === appliedCode;
        return (
          <div key={offer.id} className={`flex items-center gap-3 rounded-md border border-dashed px-3 py-2.5 ${applied ? "border-success bg-success/5" : "border-primary/40 bg-primary/5"}`}>
            <TicketPercent className={`size-5 shrink-0 ${applied ? "text-success" : "text-primary"}`} />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">{offer.code}{index === 0 && offers.length > 1 && <span className="rounded-full bg-success/10 px-1.5 py-0.5 text-[10px] font-semibold text-success">Best value</span>}</p>
              <p className="truncate text-xs text-muted-foreground">{offer.title} · {describeDiscount(offer)} · save {formatRupees(couponDiscount(offer, subtotal))}</p>
            </div>
            <Button size="sm" variant={applied ? "ghost" : "default"} onClick={() => onApply(applied ? "" : offer.code)}>{applied ? "Remove" : "Apply"}</Button>
          </div>
        );
      })}
    </div>
  );
}

function PriceBreakdown({ subtotal, gst, total, discount = 0, code }: { subtotal: number; gst: number; total: number; discount?: number; code?: string | undefined }) {
  return (
    <div className="space-y-2 text-xs">
      <div className="flex items-center justify-between text-muted-foreground">
        <span>Subtotal</span>
        <span className="tabular-nums">{formatRupees(subtotal)}</span>
      </div>
      {discount > 0 && (
        <div className="flex items-center justify-between font-medium text-success">
          <span>Coupon {code}</span>
          <span className="tabular-nums">−{formatRupees(discount)}</span>
        </div>
      )}
      <div className="flex items-center justify-between text-muted-foreground">
        <span>GST, as configured</span>
        <span className="tabular-nums">{formatRupees(gst)}</span>
      </div>
      <div className="mt-3 flex items-end justify-between border-t border-border pt-3">
        <span className="text-sm font-semibold">Order total</span>
        <span className="font-display text-lg font-bold tabular-nums">{formatRupees(total)}</span>
      </div>
    </div>
  );
}
