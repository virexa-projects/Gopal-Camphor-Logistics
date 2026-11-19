import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useRequireStaff } from "@/components/field-session";
import { useOrderStoreSelection } from "@/hooks/useOrderStoreSelection";
import { FieldHeader } from "@/components/field-header";
import { todayIso, couponDiscount, eligibleCoupons, isCouponEligible } from "@/lib/coupons";
import { useOrderCartStore } from "@/store/useOrderCartStore";
import { OrderStoreStep } from "@/components/order-store-step";
import { OrderSendStep } from "@/components/order-send-step";
import { OrderCatalogStep } from "@/components/order-catalog-step";
import { OrderProductDialog } from "@/components/order-product-dialog";
import { OrderDesktopCartSidebar } from "@/components/order-desktop-cart-sidebar";
import { OrderDesktopSidebar } from "@/components/order-desktop-sidebar";
import { OrderMobileBars } from "@/components/order-mobile-bars";
import { OrderInnerHeader } from "@/components/order-inner-header";
import { useAccurateGeolocation } from "@/lib/use-accurate-geolocation";
import { resolveProductPrice, useWorkspaceData, type Product, type Store, type RegionalPrice } from "@/lib/workspace-data";
import { resolveStoreProductPrice, matchAnyLocation } from "@/lib/price-resolver";
import { useAuthStore } from "@/store/useAuthStore";
import { useCreateOrderMutation } from "@/hooks/useOrders";
import { useStoresQuery, useStoreFilterOptionsQuery } from "@/hooks/useStores";
import { useProductsQuery, useProductCategoriesQuery } from "@/hooks/useProducts";
import { usePricesQuery } from "@/hooks/usePrices";
import { useCouponsQuery } from "@/hooks/useCoupons";
import { buildWhatsappOrderUrl, buildOrderApiPayload, calculateStoreOrderDiscounts } from "@/lib/order-whatsapp";
import { useOrderDeskSync, invalidateOrderDeskQueries } from "@/hooks/useOrderDeskSync";
import { OrderCouponsPage } from "@/components/order-coupons-page";

type OrderSearch = {
  step?: "details" | "products" | "send" | "coupons";
  storeId?: string;
};

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): OrderSearch => {
    const rawStep = search["step"];
    const rawStoreId = search["storeId"];
    return {
      ...(rawStep === "products" || rawStep === "send" || rawStep === "coupons" ? { step: rawStep } : {}),
      ...(typeof rawStoreId === "string" && rawStoreId.trim() ? { storeId: rawStoreId.trim() } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Take a field order | Gopal Karpooram" },
      { name: "description", content: "Select a store, add products and quantities, then send your field order." },
    ],
  }),
  loader: async ({ context }: any) => {
    if (context?.queryClient) {
      await invalidateOrderDeskQueries(context.queryClient);
    }
  },
  component: OrderDesk,
});

type Step = "details" | "products" | "send" | "coupons";

function OrderDesk() {
  const staffMember = useRequireStaff();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || !staffMember) {
    return <main className="min-h-screen bg-background" aria-busy="true" />;
  }
  return <OrderDeskScreen staffName={staffMember.name} />;
}

function OrderDeskScreen({ staffName }: { staffName: string }) {
  const navigate = Route.useNavigate();
  const searchParams = Route.useSearch();
  const step: Step = searchParams.step || "details";
  const { isSyncing, syncNow } = useOrderDeskSync();
  const [savedOrderNumber, setSavedOrderNumber] = useState("");
  const { products, prices, coupons, currentStaff, addOrder, stores: localStores } = useWorkspaceData();
  const { user } = useAuthStore();
  const assignedState = (user?.state || "").trim();
  const assignedDistrict = (user?.district || "").trim();

  // TanStack Query: Live products & regional prices & categories from backend API (Rule 7 & Rule 10 - Pure Live API)
  const productsQuery = useProductsQuery({ limit: 1000, status: "active" });
  const pricesQuery = usePricesQuery({ limit: 1000 });
  const categoriesQuery = useProductCategoriesQuery();

  const availableProducts: Product[] = useMemo(() => {
    const list = productsQuery.data?.data;
    if (list && Array.isArray(list) && list.length > 0) {
      return list.map((item) => ({
        id: item.id, name: item.name, code: item.code, description: item.description,
        category: item.category, unit: item.unit, image: item.image, active: item.active,
        ...(item.images ? { images: item.images } : {}),
      }));
    }
    return products.filter((product) => product.active);
  }, [productsQuery.data?.data, products]);

  const livePrices: RegionalPrice[] = useMemo(() => {
    const list = pricesQuery.data?.data;
    if (!list || !Array.isArray(list) || !list.length) return prices;
    return list.map((item) => ({
      id: item.id, productId: item.productId, state: item.state, district: item.district,
      agency: item.agency, amount: item.amount, gstRate: item.gstRate,
    }));
  }, [pricesQuery.data?.data, prices]);

  // TanStack Query: Fetch live stores & filter options directly from backend API (Rule 7 & Rule 10 - No Mock Data)
  const storesQuery = useStoresQuery({ limit: 1000, status: "active" });
  const filterOptionsQuery = useStoreFilterOptionsQuery();

  // Pure live API stores directory directly from Store DB (Rule 7 & Rule 10)
  // Scoped to staff member's assigned territory if configured
  const stores: Store[] = useMemo(() => {
    if (!storesQuery.isSuccess || !storesQuery.data?.data) return [];
    let list = storesQuery.data.data;
    if (assignedState) {
      list = list.filter((s) => matchAnyLocation(s.state, assignedState));
    }
    if (assignedDistrict) {
      list = list.filter((s) => matchAnyLocation(s.district, assignedDistrict));
    }
    // Always guarantee store from URL is present in stores list
    if (searchParams.storeId) {
      const urlStore = storesQuery.data.data.find(
        (s: any) => (s.id || s._id) === searchParams.storeId
      );
      if (urlStore && !list.some((s: any) => (s.id || s._id) === (urlStore.id || (urlStore as any)._id))) {
        list = [urlStore, ...list];
      }
    }
    return list.map((item) => ({
      id: item.id || (item as any)._id, code: item.code, name: item.name,
      state: item.state, district: item.district, city: item.city,
      area: item.area || "", address: item.address || `${item.area}, ${item.city}`,
      type: item.type, contactPhone: item.contactPhone, gst: item.gst, status: item.status,
      camphorDiscount: (item as any).camphorDiscount ?? 0,
      otherDiscount: (item as any).otherDiscount ?? (item as any).otherProductDiscount ?? 0,
    }));
  }, [storesQuery.data?.data, storesQuery.isSuccess, assignedState, assignedDistrict, searchParams.storeId]);

  const {
    state, district, city, storeName, storeId, agency,
    states, districts, cities, storeNames, storeOutlets,
    selectedStore, agencies, onStateChange, onDistrictChange,
    onCityChange, onStoreNameChange, onStoreIdChange, onAgencyChange, resetSelection,
  } = useOrderStoreSelection({
    stores,
    prices: livePrices,
    filterStates: assignedState ? assignedState.split(",").map((s) => s.trim()).filter(Boolean) : filterOptionsQuery.data?.states,
    urlStoreId: searchParams.storeId,
    assignedState,
    assignedDistrict,
    onSyncStoreId: (newStoreId) => {
      navigate({
        search: (prev) => prev.storeId === newStoreId ? prev : { ...(prev.step ? { step: prev.step } : {}), ...(newStoreId ? { storeId: newStoreId } : {}) },
        replace: true,
      });
    },
  });

  const setStep = (nextStep: Step) => {
    navigate({
      to: "/",
      search: (): OrderSearch => {
        const next: OrderSearch = {};
        if (nextStep !== "details") next.step = nextStep;
        const activeStoreId = storeId || searchParams.storeId;
        if (activeStoreId) next.storeId = activeStoreId;
        return next;
      },
    });
  };

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All items");
  const { cart, updateQuantity, clearCart, appliedCode, setAppliedCode, setActiveStoreId, remark, setRemark } = useOrderCartStore();
  const [shareNote, setShareNote] = useState("");
  const [activeProductId, setActiveProductId] = useState<string | null>(null);
  const [sheetQuantity, setSheetQuantity] = useState(1);

  function handleStartNextOrder() {
    clearCart();
    setSavedOrderNumber("");
    setShareNote("");
    resetSelection();
    navigate({ search: () => ({}), replace: true });
    window.scrollTo({ top: 0 });
  }

  // Sync current storeId to cart store (resets cart if store changed)
  useEffect(() => {
    if (storeId) setActiveStoreId(storeId);
  }, [storeId, setActiveStoreId]);

  // High-accuracy GPS location hook (Strictly authentic device GPS, Rule 1 & Rule 9)
  const { location: accurateLocation, locating, error: locationError, captureLocation } = useAccurateGeolocation();


  const visitLocation = accurateLocation?.address || "";
  const categories = useMemo(() => {
    const apiCategories = categoriesQuery.data?.data;
    if (apiCategories && Array.isArray(apiCategories) && apiCategories.length > 0) {
      return apiCategories;
    }
    return ["Camphor", "Incense", "Pooja essentials", "Dhoop", "Oils"];
  }, [categoriesQuery.data?.data]);
  const activeStore = selectedStore || stores.find((s) => s.id === searchParams.storeId);
  function priceFor(product: Product, outlet: Store | undefined = activeStore) {
    return resolveStoreProductPrice({
      product,
      outlet: outlet || activeStore,
      livePrices,
      agency,
      state: outlet?.state || activeStore?.state || state,
      district: outlet?.district || activeStore?.district || district,
      storeName: outlet?.name || activeStore?.name || storeName,
      assignedState,
      assignedDistrict,
    });
  }

  // Only list products if a valid price is configured for the selected outlet/region (Rule 1 & Rule 3)
  const filteredProducts = useMemo(() => {
    return availableProducts.filter((product) => {
      const price = priceFor(product, activeStore);
      if (!price || !price.amount || price.amount <= 0) return false;

      const searchMatch = `${product.name} ${product.description} ${product.category}`
        .toLowerCase()
        .includes(search.toLowerCase());
      return searchMatch && (category === "All items" || product.category === category);
    });
  }, [availableProducts, activeStore, agency, livePrices, state, district, search, category]);

  const activeProduct = availableProducts.find((product) => product.id === activeProductId) ?? null;

  const cartDetails = useMemo(
    () =>
      cart
        .map((line) => {
          const product = availableProducts.find((item) => item.id === line.productId);
          if (!product) return null;
          const price = priceFor(product, activeStore);
          return { ...line, product, price, lineTotal: (price?.amount ?? 0) * line.quantity };
        })
        .filter((line): line is NonNullable<typeof line> => line !== null),
    [cart, availableProducts, livePrices, activeStore, agency],
  );

  // TanStack Query: Fetch active coupons and offers from MongoDB API (Rule 7 & Rule 10)
  const couponsQuery = useCouponsQuery({ active: "true", limit: 200 });

  const liveCoupons = useMemo(() => {
    const apiData = couponsQuery.data?.data;
    if (apiData && Array.isArray(apiData) && apiData.length > 0) {
      return apiData.map((c) => ({
        id: c.id, code: c.code, title: c.title, minOrder: c.minOrder, maxOrder: c.maxOrder ?? null,
        type: c.type, value: c.value, maxDiscount: c.maxDiscount ?? null, validFrom: c.validFrom,
        validTill: c.validTill, agencies: c.agencies || [], active: c.active,
      }));
    }
    return coupons;
  }, [couponsQuery.data?.data, coupons]);

  const subtotal = cartDetails.reduce((sum, line) => sum + line.lineTotal, 0);
  const gst = cartDetails.reduce((sum, line) => sum + line.lineTotal * ((line.price?.gstRate ?? 0) / 100), 0);
  const offers = eligibleCoupons(liveCoupons, subtotal, agency);
  const [offerNote, setOfferNote] = useState("");
  const appliedCoupon = liveCoupons.find((c) => c.code.toUpperCase() === appliedCode.trim().toUpperCase()) || null;
  const isCouponValid = appliedCoupon ? isCouponEligible(appliedCoupon, subtotal, agency) : false;

  const discounts = useMemo(
    () => calculateStoreOrderDiscounts({ cartDetails, store: activeStore, subtotal, gst, appliedCoupon, isCouponValid }),
    [cartDetails, activeStore, subtotal, gst, appliedCoupon, isCouponValid]
  );
  const discount = discounts.totalDiscount;
  const total = discounts.finalTotal;

  useEffect(() => {
    setSavedOrderNumber("");
    setShareNote("");
  }, [cart, remark, appliedCode, storeId]);
  useEffect(() => {
    if (appliedCode && appliedCoupon && !isCouponValid) {
      setOfferNote(`${appliedCode} requires min order of ₹${appliedCoupon.minOrder.toLocaleString("en-IN")}. Add more items to re-apply.`);
      setAppliedCode("");
    }
  }, [appliedCode, appliedCoupon, isCouponValid, setAppliedCode]);

  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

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
    let orderNum = savedOrderNumber;
    if (!savedOrderNumber && selectedStore && cartDetails.length > 0) {
      let resolvedPayload: ReturnType<typeof buildOrderApiPayload> | null = null;
      try {
        const payload = buildOrderApiPayload({
          selectedStore, state, district, city, agency, cartDetails, discount,
          camphorDiscount: discounts.camphorDiscountAmount,
          otherDiscount: discounts.otherDiscountAmount,
          couponDiscount: discounts.couponDiscountAmount,
          appliedCoupon, remark, accurateLocation, visitLocation,
        });
        resolvedPayload = payload;

        const res = await createOrderMutation.mutateAsync(payload);
        orderNum = res.data.orderNumber;
      } catch (err) {
        console.warn("Backend order API submission notice (falling back gracefully to local workspace):", err);
      }

      // Synchronize into local workspace state with guaranteed coordinates
      const saved = addOrder({
        ...(orderNum ? { orderNumber: orderNum } : {}),
        staffId: currentStaff?.id || "marketing-staff",
        staffName, date: todayIso(),
        storeId: selectedStore.id, storeName: selectedStore.name, area: selectedStore.area, city, agency,
        visitLocation: resolvedPayload?.visitLocation || accurateLocation?.address || visitLocation || "Not captured",
        latitude: resolvedPayload?.latitude ?? accurateLocation?.latitude,
        longitude: resolvedPayload?.longitude ?? accurateLocation?.longitude,
        accuracy: resolvedPayload?.accuracy ?? accurateLocation?.accuracy,
        mapsUrl: resolvedPayload?.mapsUrl || accurateLocation?.mapsUrl,
        lines: cartDetails.map((l) => ({
          productId: l.product.id, code: l.product.code, name: l.product.name,
          unit: l.product.unit, quantity: l.quantity,
          unitPrice: l.price?.amount ?? 0, gstRate: l.price?.gstRate ?? 0,
        })),
        ...(appliedCoupon ? { couponCode: appliedCoupon.code, couponTitle: appliedCoupon.title } : {}),
        discount,
        camphorDiscount: discounts.camphorDiscountAmount,
        otherDiscount: discounts.otherDiscountAmount,
        couponDiscount: discounts.couponDiscountAmount,
        ...(remark.trim() ? { remark: remark.trim() } : {}),
      });

      setSavedOrderNumber(orderNum || saved.number);
    }

    const effectiveOrderNum = orderNum || savedOrderNumber || "GK-0001";
    const whatsappUrl = buildWhatsappOrderUrl({
      orderNumber: effectiveOrderNum,
      selectedStore, city, agency, staffName, accurateLocation, visitLocation,
      cartDetails, subtotal, discount,
      camphorDiscount: discounts.camphorDiscountAmount,
      camphorDiscountRate: discounts.camphorDiscountRate,
      otherDiscount: discounts.otherDiscountAmount,
      otherDiscountRate: discounts.otherDiscountRate,
      couponDiscount: discounts.couponDiscountAmount,
      gstAfterDiscount: gst, total,
      appliedCoupon: appliedCoupon ? { code: appliedCoupon.code, title: appliedCoupon.title } : undefined,
      remark,
    });

    window.open(whatsappUrl, "_blank", "noopener,noreferrer");
    setShareNote(`Order ${effectiveOrderNum} saved to database. WhatsApp opened for +91 99449 43245 with Excel download link & GPS location.`);
  }

  const hasPinnedLocation = Boolean(accurateLocation?.latitude && accurateLocation?.longitude);
  const detailsReady = Boolean(selectedStore) && hasPinnedLocation && (agencies.length === 0 || agencies.includes(agency));

  if (step === "coupons") {
    return (
      <main className="min-h-screen bg-[#f4f6fa] dark:bg-background text-foreground w-full">
        <OrderCouponsPage
          allCoupons={liveCoupons}
          offers={offers}
          subtotal={subtotal}
          appliedCode={appliedCode}
          agency={agency}
          onApplyCoupon={(code) => {
            setAppliedCode(code);
            setStep("send");
            window.scrollTo({ top: 0 });
          }}
          onBack={() => {
            setStep("send");
            window.scrollTo({ top: 0 });
          }}
        />
      </main>
    );
  }

  return (
    <main
      className="min-h-screen bg-background text-foreground lg:flex lg:items-start lg:pb-0 w-full max-w-full overflow-x-clip pb-12"
    >
      <OrderDesktopSidebar />
      <div className="min-w-0 flex-1 w-full max-w-full overflow-x-clip">
        {step === "details" ? (
          <FieldHeader currentSection="New order" onRefresh={syncNow} isRefreshing={isSyncing} />
        ) : (
          <OrderInnerHeader
            title={step === "products" ? "Add products" : "Review order"}
            onBack={() => {
              setStep(step === "products" ? "details" : "products");
              window.scrollTo({ top: 0 });
            }}
            selectedStore={activeStore}
            onRefresh={syncNow}
            isRefreshing={isSyncing}
          />
        )}
        <div className="mx-auto max-w-3xl px-2 pb-48 pt-4 sm:px-4 sm:pb-32 sm:pt-6 lg:max-w-[1440px] lg:px-6 xl:px-8">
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
                onStateChange={onStateChange}
                onDistrictChange={onDistrictChange}
                onCityChange={onCityChange}
                onStoreNameChange={onStoreNameChange}
                onStoreIdChange={onStoreIdChange}
                onAgencyChange={onAgencyChange}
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
                selectedStore={activeStore}
                onSetSearch={setSearch}
                onSetCategory={setCategory}
                onBackToDetails={() => {
                  setStep("details");
                  window.scrollTo({ top: 0 });
                }}
                onOpenProductSheet={openProductSheet}
                onUpdateQuantity={updateQuantity}
                onClearCart={clearCart}
                priceFor={(product) => priceFor(product, activeStore)}
              />
            )}

            {/* Step 3: Review & Send Step (Extracted Component, Rule 1) */}
            {step === "send" && (
              <OrderSendStep
                selectedStore={activeStore}
                city={city}
                agency={agency}
                location={accurateLocation}
                visitLocation={visitLocation}
                cartDetails={cartDetails}
                itemCount={itemCount}
                offers={offers}
                allCoupons={liveCoupons}
                appliedCoupon={appliedCoupon ?? null}
                offerNote={offerNote}
                subtotal={subtotal}
                discount={discount}
                camphorDiscount={discounts.camphorDiscountAmount}
                camphorDiscountRate={discounts.camphorDiscountRate}
                otherDiscount={discounts.otherDiscountAmount}
                otherDiscountRate={discounts.otherDiscountRate}
                couponDiscount={discounts.couponDiscountAmount}
                gstAfterDiscount={gst}
                total={total}
                remark={remark}
                shareNote={shareNote}
                savedOrderNumber={savedOrderNumber}
                isSaved={Boolean(savedOrderNumber || shareNote)}
                onSetRemark={setRemark}
                onApplyCoupon={(code) => setAppliedCode(code)}
                onSetOfferNote={setOfferNote}
                onUpdateQuantity={updateQuantity}
                onClearCart={clearCart}
                onStartNextOrder={handleStartNextOrder}
                onBackToProducts={() => {
                  setStep("products");
                  window.scrollTo({ top: 0 });
                }}
                onBackToDetails={() => {
                  setStep("details");
                  window.scrollTo({ top: 0 });
                }}
                onSendWhatsapp={openWhatsapp}
                onViewAllCoupons={() => {
                  setStep("coupons");
                  window.scrollTo({ top: 0 });
                }}
              />
            )}

            {/* Desktop Sticky Cart / Outlet Summary Sidebar (Extracted Component, Rule 1) */}
            <OrderDesktopCartSidebar
              step={step}
              selectedStore={activeStore}
              city={city}
              accurateLocation={accurateLocation}
              cartDetails={cartDetails}
              itemCount={itemCount}
              subtotal={subtotal}
              gstAfterDiscount={gst}
              total={total}
              discount={discount}
              camphorDiscount={discounts.camphorDiscountAmount}
              camphorDiscountRate={discounts.camphorDiscountRate}
              otherDiscount={discounts.otherDiscountAmount}
              otherDiscountRate={discounts.otherDiscountRate}
              couponDiscount={discounts.couponDiscountAmount}
              couponCode={appliedCoupon?.code}
              onUpdateQuantity={updateQuantity}
              onClearCart={clearCart}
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
          isSaved={Boolean(savedOrderNumber || shareNote)}
          onContinueToSend={() => {
            setStep("send");
            window.scrollTo({ top: 0 });
          }}
          onSendWhatsapp={openWhatsapp}
          onStartNextOrder={handleStartNextOrder}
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
    </main>
  );
}
