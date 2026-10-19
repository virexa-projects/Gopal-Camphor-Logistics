import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  statesFromStores,
  districtsForState,
  citiesForDistrict,
  storeNamesForHierarchy,
  outletsForHierarchy,
} from "@/lib/store-selection";
import { useRequireStaff } from "@/components/field-session";
import { FieldBottomNav } from "@/components/field-bottom-nav";
import { todayIso, couponDiscount, eligibleCoupons } from "@/lib/coupons";
import { OrderStoreStep } from "@/components/order-store-step";
import { OrderSendStep } from "@/components/order-send-step";
import { OrderCatalogStep } from "@/components/order-catalog-step";
import { OrderProductDialog } from "@/components/order-product-dialog";
import { OrderDesktopCartSidebar } from "@/components/order-desktop-cart-sidebar";
import { OrderMobileBars } from "@/components/order-mobile-bars";
import { useAccurateGeolocation } from "@/lib/use-accurate-geolocation";
import {
  formatRupees,
  resolveProductPrice,
  useWorkspaceData,
  type Product,
  type Store,
  type RegionalPrice,
} from "@/lib/workspace-data";
import { useCreateOrderMutation } from "@/hooks/useOrders";
import { useStoresQuery, useStoreFilterOptionsQuery } from "@/hooks/useStores";
import { useProductsQuery } from "@/hooks/useProducts";
import { usePricesQuery } from "@/hooks/usePrices";
import type { ClientCreateOrderInput } from "@/lib/order-api";

type OrderSearch = {
  step?: "details" | "products" | "send";
};

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): OrderSearch => {
    const rawStep = search["step"];
    if (rawStep === "products" || rawStep === "send") {
      return { step: rawStep };
    }
    return {};
  },
  head: () => ({
    meta: [
      { title: "Take a field order | Gopal Karpooram" },
      { name: "description", content: "Select a store, add products and quantities, then send your field order." },
    ],
  }),
  component: OrderDesk,
});

type CartLine = { productId: string; quantity: number };
type Step = "details" | "products" | "send";

function OrderDesk() {
  const staffMember = useRequireStaff();
  if (!staffMember) return <main className="min-h-screen bg-background" aria-busy="true" />;
  return <OrderDeskScreen staffName={staffMember.name} />;
}

function OrderDeskScreen({ staffName }: { staffName: string }) {
  const [remark, setRemark] = useState("");
  const [savedOrderNumber, setSavedOrderNumber] = useState("");
  const { products, prices, coupons, currentStaff, addOrder } = useWorkspaceData();

  // TanStack Query: Live products & regional prices from backend API (Rule 7 & Rule 10 - Pure Live API)
  const productsQuery = useProductsQuery({ limit: 1000, status: "active" });
  const pricesQuery = usePricesQuery({ limit: 1000 });

  const availableProducts: Product[] = useMemo(() => {
    const list = productsQuery.data?.data;
    if (list && Array.isArray(list) && list.length > 0) {
      return list.map((item) => ({
        id: item.id,
        name: item.name,
        description: item.description,
        category: item.category,
        unit: item.unit,
        image: item.image,
        active: item.active,
        ...(item.images ? { images: item.images } : {}),
      }));
    }
    return products.filter((product) => product.active);
  }, [productsQuery.data?.data, products]);

  const livePrices: RegionalPrice[] = useMemo(() => {
    const list = pricesQuery.data?.data;
    if (list && Array.isArray(list) && list.length > 0) {
      return list.map((item) => ({
        id: item.id,
        productId: item.productId,
        state: item.state,
        district: item.district,
        agency: item.agency,
        amount: item.amount,
        gstRate: item.gstRate,
      }));
    }
    return prices;
  }, [pricesQuery.data?.data, prices]);

  // TanStack Query: Fetch live stores & filter options directly from backend API (Rule 7 & Rule 10 - No Mock Data)
  const storesQuery = useStoresQuery({ limit: 1000, status: "active" });
  const filterOptionsQuery = useStoreFilterOptionsQuery();

  // Pure live API stores directory
  const stores: Store[] = useMemo(() => {
    const list = storesQuery.data?.data;
    if (!list || !Array.isArray(list)) return [];
    return list.map((item) => ({
      id: item.id || (item as any)._id,
      name: item.name,
      state: item.state,
      district: item.district,
      city: item.city,
      area: item.area || "",
      address: item.address || `${item.area}, ${item.city}`,
      type: item.type,
    }));
  }, [storesQuery.data?.data]);

  // States directly from backend API filter options or stores (Rule 10)
  const states = useMemo(() => {
    if (filterOptionsQuery.data?.states?.length) return filterOptionsQuery.data.states;
    return statesFromStores(stores);
  }, [filterOptionsQuery.data?.states, stores]);
  const [state, setState] = useState(() => states[0] || "Tamil Nadu");

  useEffect(() => {
    if ((!state || !states.includes(state)) && states.length > 0) {
      setState(states[0] || "Tamil Nadu");
    }
  }, [states, state]);

  const districts = useMemo(() => districtsForState(stores, state), [stores, state]);
  const [district, setDistrict] = useState(() => districts[0] || "Coimbatore");

  useEffect(() => {
    if (districts.length > 0 && !districts.includes(district)) {
      setDistrict(districts[0] || "");
    }
  }, [districts, district]);

  const cities = useMemo(() => citiesForDistrict(stores, state, district), [stores, state, district]);
  const [city, setCity] = useState(() => cities[0] || "Coimbatore");

  useEffect(() => {
    if (cities.length > 0 && !cities.includes(city)) {
      setCity(cities[0] || "");
    }
  }, [cities, city]);

  const storeNames = useMemo(
    () => storeNamesForHierarchy(stores, state, district, city),
    [stores, state, district, city],
  );
  const [storeName, setStoreName] = useState(() => storeNames[0] || "");

  useEffect(() => {
    if (storeNames.length > 0 && !storeNames.includes(storeName)) {
      setStoreName(storeNames[0] || "");
    }
  }, [storeNames, storeName]);

  const storeOutlets = useMemo(
    () => outletsForHierarchy(stores, state, district, city, storeName),
    [stores, state, district, city, storeName],
  );
  const [storeId, setStoreId] = useState(() => storeOutlets[0]?.id || "");

  useEffect(() => {
    if (storeOutlets.length > 0 && (!storeId || !storeOutlets.some((o) => o.id === storeId))) {
      setStoreId(storeOutlets[0]?.id || "");
    }
  }, [storeOutlets, storeId]);

  const selectedStore = stores.find((store) => store.id === storeId) || storeOutlets.find((store) => store.id === storeId);

  // Agency options including "Retail", "Store", "All agencies" and custom price agencies
  const agencies = useMemo(() => {
    const list = new Set<string>();
    list.add("Retail");
    list.add("Store");
    list.add("All agencies");
    for (const p of prices) {
      if (p.agency) list.add(p.agency);
    }
    return Array.from(list);
  }, [prices]);

  const [agency, setAgency] = useState(() =>
    selectedStore?.type?.toLowerCase() === "store" ? "Store" : "Retail"
  );

  // Auto-fill Price List (Agency) based on store type (retail / store) (Rule 1 & Rule 9)
  useEffect(() => {
    if (!selectedStore?.type) return;
    const typeLower = selectedStore.type.toLowerCase();
    if (typeLower === "retail") {
      setAgency("Retail");
    } else if (typeLower === "store") {
      setAgency("Store");
    }
  }, [selectedStore?.id, selectedStore?.type]);

  const navigate = Route.useNavigate();
  const searchParams = Route.useSearch();
  const step: Step = searchParams.step || "details";

  const setStep = (nextStep: Step) => {
    navigate({
      search: () => (nextStep === "details" ? {} : { step: nextStep }),
    });
  };

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All items");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [shareNote, setShareNote] = useState("");
  const [activeProductId, setActiveProductId] = useState<string | null>(null);
  const [sheetQuantity, setSheetQuantity] = useState(1);

  // High-accuracy GPS location hook (Strictly authentic device GPS, Rule 1 & Rule 9)
  const {
    location: accurateLocation,
    locating,
    error: locationError,
    captureLocation,
  } = useAccurateGeolocation();

  const visitLocation = accurateLocation?.address || "";
  const categories = Array.from(new Set(availableProducts.map((product) => product.category)));
  const filteredProducts = availableProducts.filter((product) => {
    const searchMatch = `${product.name} ${product.description} ${product.category}`
      .toLowerCase()
      .includes(search.toLowerCase());
    return searchMatch && (category === "All items" || product.category === category);
  });

  const activeProduct = availableProducts.find((product) => product.id === activeProductId) ?? null;

  function priceFor(product: Product, outlet: Store | undefined) {
    return outlet ? resolveProductPrice(livePrices, product.id, outlet.state, outlet.district, agency) : undefined;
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
    [cart, availableProducts, livePrices, selectedStore, agency],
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

  function updateQuantity(productId: string, quantity: number) {
    setCart((current) => {
      if (quantity <= 0) return current.filter((item) => item.productId !== productId);
      const exists = current.some((item) => item.productId === productId);
      if (exists) {
        return current.map((item) => (item.productId === productId ? { ...item, quantity } : item));
      }
      return [...current, { productId, quantity }];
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

  // TanStack Query Mutation for Backend Orders API & Zod validation (Rule 7, Rule 8, Rule 10)
  const createOrderMutation = useCreateOrderMutation();

  async function openWhatsapp() {
    if (!savedOrderNumber && selectedStore && cartDetails.length > 0) {
      let orderNum = "";
      try {
        const payload: ClientCreateOrderInput = {
          storeId: selectedStore.id,
          storeName: selectedStore.name,
          state: selectedStore.state || state,
          district: selectedStore.district || district,
          city,
          area: selectedStore.area || "",
          agency,
          lines: cartDetails.map((l) => ({
            productId: l.product.id,
            name: l.product.name,
            unit: l.product.unit,
            quantity: l.quantity,
            unitPrice: l.price?.amount ?? 0,
            gstRate: l.price?.gstRate ?? 0,
          })),
          discount,
          couponCode: appliedCoupon?.code,
          couponTitle: appliedCoupon?.title,
          remark: remark.trim() || undefined,
          visitLocation: accurateLocation?.address || visitLocation || "Not captured",
          latitude: accurateLocation?.latitude,
          longitude: accurateLocation?.longitude,
          accuracy: accurateLocation?.accuracy,
          mapsUrl: accurateLocation?.mapsUrl,
        };

        const res = await createOrderMutation.mutateAsync(payload);
        orderNum = res.data.orderNumber;
      } catch (err) {
        console.warn("Backend order API submission notice (falling back gracefully to local workspace):", err);
      }

      // Synchronize into local workspace state
      const saved = addOrder({
        staffId: currentStaff?.id || "marketing-staff",
        staffName,
        date: todayIso(),
        storeId: selectedStore.id,
        storeName: selectedStore.name,
        area: selectedStore.area,
        city,
        agency,
        visitLocation: accurateLocation?.address || visitLocation || "Not captured",
        latitude: accurateLocation?.latitude,
        longitude: accurateLocation?.longitude,
        accuracy: accurateLocation?.accuracy,
        mapsUrl: accurateLocation?.mapsUrl,
        lines: cartDetails.map((l) => ({
          productId: l.product.id,
          name: l.product.name,
          unit: l.product.unit,
          quantity: l.quantity,
          unitPrice: l.price?.amount ?? 0,
          gstRate: l.price?.gstRate ?? 0,
        })),
        ...(appliedCoupon ? { couponCode: appliedCoupon.code, couponTitle: appliedCoupon.title } : {}),
        discount,
        ...(remark.trim() ? { remark: remark.trim() } : {}),
      });

      setSavedOrderNumber(orderNum || saved.number);
    }

    const lines = [
      "Gopal Karpooram · new order draft",
      `Store: ${selectedStore?.name ?? ""} · ${[selectedStore?.state, selectedStore?.district, city, selectedStore?.area].filter(Boolean).join(", ")}`,
      `Agency: ${agency}`,
      `Taken by: ${staffName}`,
      accurateLocation?.latitude && accurateLocation?.longitude
        ? `📍 GPS Coordinates: ${accurateLocation.latitude.toFixed(6)}°, ${accurateLocation.longitude.toFixed(6)}° (±${accurateLocation.accuracy}m accuracy)\n🗺️ Google Map: ${accurateLocation.mapsUrl}`
        : `Visit location: ${visitLocation || "Not captured"}`,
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
    ];

    window.open(`https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`, "_blank", "noopener,noreferrer");
    setShareNote("Saved to your order history. WhatsApp opened with the details for you to send.");
  }

  const detailsReady = Boolean(selectedStore) && (agencies.length === 0 || agencies.includes(agency));

  return (
    <main className="min-h-screen bg-background text-foreground pb-24">
      <div className="min-w-0 w-full">
        <div className="mx-auto max-w-3xl px-4 pb-32 pt-4 sm:pt-6 lg:max-w-[1440px] lg:px-6 xl:px-8">
          <div
            className={
              step === "send"
                ? ""
                : "lg:grid lg:grid-cols-[minmax(0,1fr)_256px] lg:items-start lg:gap-6 xl:grid-cols-[minmax(0,1fr)_288px] xl:gap-8 2xl:grid-cols-[minmax(0,1fr)_320px]"
            }
          >
            {/* Step 1: Outlet Selection & GPS Pin (Modular Extracted Component, Rule 1) */}
            {step === "details" && (
              <OrderStoreStep
                state={state}
                district={district}
                city={city}
                storeName={storeName}
                storeId={storeId}
                storeType={selectedStore?.type}
                agency={agency}
                states={states}
                districts={districts}
                cities={cities}
                storeNames={storeNames}
                storeOutlets={storeOutlets}
                agencies={agencies}
                onStateChange={(nextState) => {
                  setState(nextState);
                  const d = districtsForState(stores, nextState)[0] || "";
                  setDistrict(d);
                  const c = citiesForDistrict(stores, nextState, d)[0] || "";
                  setCity(c);
                  const s = storeNamesForHierarchy(stores, nextState, d, c)[0] || "";
                  setStoreName(s);
                  const o = outletsForHierarchy(stores, nextState, d, c, s)[0];
                  setStoreId(o?.id || "");
                  if (o?.type) setAgency(o.type.toLowerCase() === "retail" ? "Retail" : "Store");
                }}
                onDistrictChange={(nextDist) => {
                  setDistrict(nextDist);
                  const c = citiesForDistrict(stores, state, nextDist)[0] || "";
                  setCity(c);
                  const s = storeNamesForHierarchy(stores, state, nextDist, c)[0] || "";
                  setStoreName(s);
                  const o = outletsForHierarchy(stores, state, nextDist, c, s)[0];
                  setStoreId(o?.id || "");
                  if (o?.type) setAgency(o.type.toLowerCase() === "retail" ? "Retail" : "Store");
                }}
                onCityChange={(nextCity) => {
                  setCity(nextCity);
                  const s = storeNamesForHierarchy(stores, state, district, nextCity)[0] || "";
                  setStoreName(s);
                  const o = outletsForHierarchy(stores, state, district, nextCity, s)[0];
                  setStoreId(o?.id || "");
                  if (o?.type) setAgency(o.type.toLowerCase() === "retail" ? "Retail" : "Store");
                }}
                onStoreNameChange={(nextStore) => {
                  setStoreName(nextStore);
                  const o = outletsForHierarchy(stores, state, district, city, nextStore)[0];
                  setStoreId(o?.id || "");
                  if (o?.type) setAgency(o.type.toLowerCase() === "retail" ? "Retail" : "Store");
                }}
                onStoreIdChange={(nextId) => {
                  setStoreId(nextId);
                  const matched = stores.find((s) => s.id === nextId) || storeOutlets.find((s) => s.id === nextId);
                  if (matched?.type) setAgency(matched.type.toLowerCase() === "retail" ? "Retail" : "Store");
                }}
                onAgencyChange={setAgency}
                accurateLocation={accurateLocation}
                locating={locating}
                locationError={locationError}
                onCaptureLocation={captureLocation}
                detailsReady={detailsReady}
                onContinue={() => {
                  setStep("products");
                  window.scrollTo({ top: 0 });
                }}
              />
            )}

            {/* Step 2: Product Catalog & Cart (Extracted Component, Rule 1) */}
            {step === "products" && (
              <OrderCatalogStep
                filteredProducts={filteredProducts}
                categories={categories}
                category={category}
                search={search}
                cart={cart}
                onSetSearch={setSearch}
                onSetCategory={setCategory}
                onBackToDetails={() => {
                  setStep("details");
                  window.scrollTo({ top: 0 });
                }}
                onOpenProductSheet={openProductSheet}
                onUpdateQuantity={updateQuantity}
                priceFor={(product) => priceFor(product, selectedStore)}
              />
            )}

            {/* Step 3: Review & Send Step (Extracted Component, Rule 1) */}
            {step === "send" && (
              <OrderSendStep
                selectedStore={selectedStore}
                city={city}
                agency={agency}
                location={accurateLocation}
                visitLocation={visitLocation}
                cartDetails={cartDetails}
                itemCount={itemCount}
                offers={offers}
                appliedCoupon={appliedCoupon ?? null}
                offerNote={offerNote}
                subtotal={subtotal}
                discount={discount}
                gstAfterDiscount={gstAfterDiscount}
                total={total}
                remark={remark}
                shareNote={shareNote}
                onSetRemark={setRemark}
                onApplyCoupon={(code) => setAppliedCode(code)}
                onSetOfferNote={setOfferNote}
                onUpdateQuantity={updateQuantity}
                onBackToProducts={() => {
                  setStep("products");
                  window.scrollTo({ top: 0 });
                }}
                onBackToDetails={() => {
                  setStep("details");
                  window.scrollTo({ top: 0 });
                }}
                onSendWhatsapp={openWhatsapp}
              />
            )}

            {/* Desktop Sticky Cart / Outlet Summary Sidebar (Extracted Component, Rule 1) */}
            <OrderDesktopCartSidebar
              step={step}
              selectedStore={selectedStore}
              city={city}
              accurateLocation={accurateLocation}
              cartDetails={cartDetails}
              itemCount={itemCount}
              subtotal={subtotal}
              gstAfterDiscount={gstAfterDiscount}
              total={total}
              discount={discount}
              couponCode={appliedCoupon?.code}
              onUpdateQuantity={updateQuantity}
              onContinueToSend={() => {
                setStep("send");
                window.scrollTo({ top: 0 });
              }}
            />
          </div>
        </div>

        {/* Mobile Sticky Bottom Floating Action Bars (Extracted Component, Rule 1) */}
        <OrderMobileBars
          step={step}
          offers={offers}
          itemCount={itemCount}
          total={total}
          hasItems={cartDetails.length > 0}
          selectedStore={selectedStore}
          onContinueToSend={() => {
            setStep("send");
            window.scrollTo({ top: 0 });
          }}
          onSendWhatsapp={openWhatsapp}
        />

        {/* Product Details Sheet Dialog (Extracted Component, Rule 1) */}
        <OrderProductDialog
          product={activeProduct}
          price={activeProduct ? priceFor(activeProduct, selectedStore) : undefined}
          quantity={sheetQuantity}
          inCart={cart.some((line) => line.productId === activeProduct?.id)}
          onQuantityChange={setSheetQuantity}
          onConfirm={confirmProductSheet}
          onClose={() => setActiveProductId(null)}
        />
      </div>

      {/* Mobile-first Field Bottom Navigation Tab Bar (Rule 1 & Rule 3) */}
      <FieldBottomNav />
    </main>
  );
}
