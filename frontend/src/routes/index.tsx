import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useRequireStaff } from "@/components/field-session";
import { redirectAdminFromFieldRoute } from "@/lib/field-route-guard";
import { useOrderStoreSelection } from "@/hooks/useOrderStoreSelection";
import { FieldHeader } from "@/components/field-header";
import { todayIso, eligibleCoupons, isCouponEligible, type Coupon } from "@/lib/coupons";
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
import { useWorkspaceData, type Product, type Store, type RegionalPrice } from "@/lib/workspace-data";
import { matchAnyLocation } from "@/lib/price-resolver";
import { useAuthStore } from "@/store/useAuthStore";
import { useOrderSubmission } from "@/hooks/useOrderSubmission";
import { useScrollDirectionVisible } from "@/hooks/useScrollDirectionVisible";
import { useStoresQuery, useStoreFilterOptionsQuery } from "@/hooks/useStores";
import { useProductsQuery, useProductCategoriesQuery } from "@/hooks/useProducts";
import { useCouponsQuery } from "@/hooks/useCoupons";
import { calculateStoreOrderDiscounts } from "@/lib/order-whatsapp";
import { useOrderDeskSync, invalidateOrderDeskQueries } from "@/hooks/useOrderDeskSync";
import { OrderCouponsPage } from "@/components/order-coupons-page";
import { StoreVisitDialog } from "@/components/store-visit-dialog";
import { roundQty } from "@/lib/quantity";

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
  beforeLoad: ({ context }: any) => redirectAdminFromFieldRoute(context),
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

  // TanStack Query: Live products & categories from backend API (Rule 7 & Rule 10 - Pure Live API)
  const productsQuery = useProductsQuery({ limit: 1000, status: "active" });
  const categoriesQuery = useProductCategoriesQuery();

  const availableProducts: Product[] = useMemo(() => {
    const list = productsQuery.data?.data;
    if (list && Array.isArray(list) && list.length > 0) {
      return list.map((item) => ({
        id: item.id,
        name: item.name,
        code: item.code,
        productNo: item.productNo,
        description: item.description,
        category: item.category,
        unit: item.unit,
        pack: item.pack,
        basicRate: item.basicRate,
        gstRate: item.gstRate,
        image: item.image,
        active: item.active,
        ...(item.images ? { images: item.images } : {}),
      }));
    }
    return products.filter((product) => product.active);
  }, [productsQuery.data?.data, products]);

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
      type: item.type, contactPhone: item.contactPhone, contactPhone2: item.contactPhone2, gst: item.gst, status: item.status,
      camphorDiscount: (item as any).camphorDiscount ?? 0,
      otherDiscount: (item as any).otherDiscount ?? (item as any).otherProductDiscount ?? 0,
    }));
  }, [storesQuery.data?.data, storesQuery.isSuccess, assignedState, assignedDistrict, searchParams.storeId]);

  const {
    state, district, city, area, storeName, storeId, agency,
    states, districts, cities, areas, storeNames, storeOutlets,
    selectedStore, agencies, onStateChange, onDistrictChange,
    onCityChange, onAreaChange, onStoreNameChange, onStoreIdChange, onAgencyChange, resetSelection,
  } = useOrderStoreSelection({
    stores,
    prices: prices || [],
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
    window.scrollTo({ top: 0 });
  };

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All items");
  const { cart, updateQuantity, clearCart, appliedCode, setAppliedCode, setCouponDismissed, couponDismissed, setActiveStoreId, remark, setRemark, orderDispatched } = useOrderCartStore();
  const [shareNote, setShareNote] = useState("");
  const [activeProductId, setActiveProductId] = useState<string | null>(null);
  const [sheetQuantity, setSheetQuantity] = useState(1);
  const [sheetSpec, setSheetSpec] = useState("");
  const [visitDialogOpen, setVisitDialogOpen] = useState(false);
  const hasAutoAppliedRef = useRef(false);

  const [searchFocused, setSearchFocused] = useState(false);
  const catalogControlsVisible = useScrollDirectionVisible({
    enabled: step === "products" && !activeProductId,
    forceVisible: searchFocused,
  });

  function resetDraftUi() {
    clearCart();
    hasAutoAppliedRef.current = false;
    setActiveProductId(null);
    setSheetQuantity(1);
    setSheetSpec("");
  }

  function handleStartNextOrder() {
    resetDraftUi();
    clearSavedReceipt();
    resetSelection();
    navigate({ search: () => ({}), replace: true });
    window.scrollTo({ top: 0 });
  }

  // Clear dispatched cart & per-product specifications when starting a fresh order at "/"
  useEffect(() => {
    if (orderDispatched && step === "details" && !searchParams.storeId) {
      clearCart();
      hasAutoAppliedRef.current = false;
      setActiveProductId(null);
      setSheetQuantity(1);
      setSheetSpec("");
      setSavedOrderNumber("");
      setShareNote("");
    }
  }, [orderDispatched, step, searchParams.storeId, clearCart]);

  // Sync current storeId to cart store (resets cart if store changed)
  useEffect(() => {
    if (storeId) setActiveStoreId(storeId);
  }, [storeId, setActiveStoreId]);

  // High-accuracy GPS location hook (Strictly authentic device GPS, Rule 1 & Rule 9)
  const { location: accurateLocation, locating, error: locationError, captureLocation } = useAccurateGeolocation();


  const visitLocation = accurateLocation?.address || "";
  const categories = useMemo(() => {
    const dynamicCats = Array.from(
      new Set(
        availableProducts
          .map((p) => p.category?.trim())
          .filter((c): c is string => Boolean(c && c.length > 0))
      )
    ).sort((a, b) => a.localeCompare(b));

    if (dynamicCats.length > 0) return dynamicCats;

    const apiCategories = categoriesQuery.data?.data;
    if (apiCategories && Array.isArray(apiCategories) && apiCategories.length > 0) {
      return apiCategories
        .map((c) => c?.trim())
        .filter((c): c is string => Boolean(c && c.length > 0));
    }
    return ["Camphor", "Borneal", "Pooja Powder", "Pooja Tablets", "Kumkum", "Rose Water", "Vibuthi", "Sambrani"];
  }, [availableProducts, categoriesQuery.data?.data]);

  const activeStore = selectedStore || stores.find((s) => s.id === searchParams.storeId);
  function priceFor(product: Product, _store?: any): RegionalPrice | undefined {
    if (product && typeof product.basicRate === "number") {
      return {
        id: product.id,
        productId: product.id,
        state: "All states",
        district: "All districts",
        agency: "All agencies",
        amount: product.basicRate,
        gstRate: typeof product.gstRate === "number" ? product.gstRate : 0,
      };
    }
    return undefined;
  }

  // Filter products by category and search query (Rule 1 & Rule 6)
  const filteredProducts = useMemo(() => {
    const selected = (category || "").trim().toLowerCase();
    const isAll = !selected || selected === "all items" || selected === "all" || selected === "all categories";
    const q = search.trim().toLowerCase();

    return availableProducts.filter((product) => {
      const prodCat = (product.category || "").trim().toLowerCase();
      if (!isAll && prodCat !== selected) return false;

      if (!q) return true;
      const name = (product.name || "").toLowerCase();
      const code = (product.code || "").toLowerCase();
      const productNo = (product.productNo || "").toLowerCase();
      const desc = (product.description || "").toLowerCase();
      return (
        name.includes(q) ||
        code.includes(q) ||
        productNo.includes(q) ||
        desc.includes(q) ||
        prodCat.includes(q)
      );
    });
  }, [availableProducts, search, category]);

  const activeProduct = availableProducts.find((product) => product.id === activeProductId) ?? null;

  const cartDetails = useMemo(
    () =>
      cart
        .map((line) => {
          const product = availableProducts.find((item) => item.id === line.productId);
          if (!product) return null;
          const price = priceFor(product);
          return { ...line, product, price, lineTotal: roundQty((price?.amount ?? 0) * line.quantity) };
        })
        .filter((line): line is NonNullable<typeof line> => line !== null),
    [cart, availableProducts],
  );

  // TanStack Query: Fetch active coupons and offers from MongoDB API (Rule 7 & Rule 10)
  const couponsQuery = useCouponsQuery({ active: "true", limit: 200 });

  const liveCoupons = useMemo(() => {
    if (couponsQuery.isSuccess && Array.isArray(couponsQuery.data?.data)) {
      return couponsQuery.data.data.map((c) => ({
        id: c.id, code: c.code, title: c.title, minOrder: c.minOrder, maxOrder: c.maxOrder ?? null,
        type: c.type, value: c.value, maxDiscount: c.maxDiscount ?? null, validFrom: c.validFrom,
        validTill: c.validTill, agencies: c.agencies || [], active: c.active,
      }));
    }
    return couponsQuery.isError ? coupons : [];
  }, [couponsQuery.isSuccess, couponsQuery.isError, couponsQuery.data?.data, coupons]);

  const subtotal = roundQty(cartDetails.reduce((sum, line) => sum + line.lineTotal, 0));
  const offers = eligibleCoupons(liveCoupons, subtotal, agency);
  const [offerNote, setOfferNote] = useState("");
  const appliedCoupon = liveCoupons.find((c) => c.code.toUpperCase() === appliedCode.trim().toUpperCase()) || null;
  const isCouponValid = appliedCoupon ? isCouponEligible(appliedCoupon, subtotal, agency) : false;

  const discounts = useMemo(
    () => calculateStoreOrderDiscounts({ cartDetails, store: activeStore, subtotal, appliedCoupon, isCouponValid }),
    [cartDetails, activeStore, subtotal, appliedCoupon, isCouponValid]
  );
  const discount = discounts.totalDiscount;
  const gst = discounts.gstAfterDiscount;
  const total = discounts.finalTotal;

  useEffect(() => {
    setSavedOrderNumber("");
    setShareNote("");
  }, [cart, remark, appliedCode, storeId]);
  const getIneligibleCouponNote = (applied: Coupon, orderTotal: number, ag: string) => {
    if (orderTotal < applied.minOrder) return `${applied.code} requires min order of ₹${applied.minOrder.toLocaleString("en-IN")}. Add more items to re-apply.`;
    if (applied.maxOrder != null && orderTotal > applied.maxOrder) return `${applied.code} is valid only up to ₹${applied.maxOrder.toLocaleString("en-IN")}.`;
    if (applied.agencies?.length && !applied.agencies.includes(ag)) return `${applied.code} is not valid for ${ag || "this store category"}.`;
    return `Coupon ${applied.code} is no longer eligible`;
  };

  useEffect(() => {
    hasAutoAppliedRef.current = false;
  }, [storeId]);

  useEffect(() => {
    if (appliedCode && appliedCoupon && !isCouponValid) {
      setOfferNote(getIneligibleCouponNote(appliedCoupon, subtotal, agency));
      setAppliedCode("");
      setCouponDismissed(false);
    }
  }, [appliedCode, appliedCoupon, isCouponValid, subtotal, agency, setAppliedCode, setCouponDismissed]);

  // Auto-apply best available coupon when first eligible, unless dismissed by user (Rule 1 & Rule 7)
  useEffect(() => {
    if (!appliedCode && !couponDismissed && !hasAutoAppliedRef.current && offers.length > 0 && offers[0]) {
      hasAutoAppliedRef.current = true;
      setAppliedCode(offers[0].code);
    }
  }, [appliedCode, couponDismissed, offers, setAppliedCode]);

  const itemCount = roundQty(cart.reduce((sum, item) => sum + item.quantity, 0));

  function openProductSheet(productId: string) {
    const existing = cart.find((line) => line.productId === productId);
    setSheetQuantity(existing?.quantity ?? 1);
    setSheetSpec(existing?.specification ?? "");
    setActiveProductId(productId);
  }

  function confirmProductSheet(overrideQty?: number, overrideSpec?: string) {
    if (!activeProduct) return;
    const qty = typeof overrideQty === "number" && overrideQty > 0 ? roundQty(overrideQty) : sheetQuantity;
    const spec = overrideSpec !== undefined ? overrideSpec : sheetSpec;
    updateQuantity(activeProduct.id, qty, spec);
    setActiveProductId(null);
  }

  // Order submission hook (handles Backend API submission first, then WhatsApp dispatch, Rule 1)
  const { openWhatsapp, submitStoreVisit, resendVisitWhatsapp, savedVisit, clearSavedReceipt, isSubmitting, submitError } = useOrderSubmission({
    savedOrderNumber,
    setSavedOrderNumber,
    setShareNote,
    selectedStore: activeStore,
    state,
    district,
    city,
    agency,
    cartDetails,
    discounts,
    appliedCoupon,
    remark,
    accurateLocation,
    visitLocation,
    staffName,
    currentStaff,
    addOrder,
    subtotal,
    discount,
    gst,
    total,
  });

  const hasPinnedLocation = Boolean(
    accurateLocation &&
      typeof accurateLocation.latitude === "number" &&
      typeof accurateLocation.longitude === "number" &&
      Number.isFinite(accurateLocation.latitude) &&
      Number.isFinite(accurateLocation.longitude) &&
      (accurateLocation.latitude !== 0 || accurateLocation.longitude !== 0) &&
      !locationError
  );
  const isOrderSaved = Boolean(savedOrderNumber || shareNote);
  const detailsReady = Boolean(selectedStore) && hasPinnedLocation && (agencies.length === 0 || agencies.includes(agency));

  if (step === "coupons") {
    return (
      <main className="min-h-screen bg-muted/30 dark:bg-background text-foreground w-full">
        <OrderCouponsPage
          allCoupons={liveCoupons}
          offers={offers}
          subtotal={subtotal}
          appliedCode={appliedCode}
          agency={agency}
          onApplyCoupon={(code) => {
            setAppliedCode(code);
            setStep("send");
          }}
          onBack={() => setStep("send")}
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
            onBack={
              step === "send" && isOrderSaved
                ? undefined
                : () => {
                  setStep(step === "products" ? "details" : "products");
                  window.scrollTo({ top: 0 });
                }
            }
            selectedStore={activeStore}
            onRefresh={syncNow}
            isRefreshing={isSyncing}
            visible={step === "products" ? catalogControlsVisible : true}
          />
        )}
        <div className={`mx-auto max-w-3xl px-2 pt-4 sm:px-4 sm:pt-6 lg:max-w-[1440px] lg:px-6 xl:px-8 ${step === "details" ? "pb-10 sm:pb-12" : "pb-48 sm:pb-32"}`}>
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
                state={state} district={district} city={city} area={area}
                storeName={storeName} storeId={storeId} storeType={selectedStore?.type} agency={agency}
                states={states} districts={districts} cities={cities} areas={areas}
                storeNames={storeNames} storeOutlets={storeOutlets} agencies={agencies}
                onStateChange={onStateChange} onDistrictChange={onDistrictChange} onCityChange={onCityChange}
                onAreaChange={onAreaChange} onStoreNameChange={onStoreNameChange} onStoreIdChange={onStoreIdChange}
                onAgencyChange={onAgencyChange} accurateLocation={accurateLocation} locating={locating}
                locationError={locationError} onCaptureLocation={captureLocation} detailsReady={detailsReady}
                onContinue={() => setStep("products")} onLogStoreVisit={() => setVisitDialogOpen(true)}
              />
            )}

            {/* Step 2: Product Catalog & Cart (Extracted Component, Rule 1) */}
            {step === "products" && (
              <OrderCatalogStep
                filteredProducts={filteredProducts} categories={categories} category={category}
                search={search} cart={cart} selectedStore={activeStore}
                onSetSearch={setSearch} onSetCategory={setCategory}
                onBackToDetails={() => setStep("details")} onOpenProductSheet={openProductSheet}
                onUpdateQuantity={updateQuantity} onClearCart={clearCart}
                priceFor={(product) => priceFor(product, activeStore)}
                controlsVisible={catalogControlsVisible} onSearchFocusChange={setSearchFocused}
              />
            )}

            {/* Step 3: Review & Send Step (Extracted Component, Rule 1) */}
            {step === "send" && (
              <OrderSendStep
                selectedStore={activeStore} city={city} agency={agency}
                location={accurateLocation} visitLocation={visitLocation}
                cartDetails={cartDetails} itemCount={itemCount}
                offers={offers} allCoupons={liveCoupons} appliedCoupon={appliedCoupon ?? null}
                appliedCode={appliedCode} offerNote={offerNote}
                subtotal={subtotal} discount={discount}
                camphorDiscount={discounts.camphorDiscountAmount} camphorDiscountRate={discounts.camphorDiscountRate}
                otherDiscount={discounts.otherDiscountAmount} otherDiscountRate={discounts.otherDiscountRate}
                couponDiscount={discounts.couponDiscountAmount} gstAfterDiscount={gst} total={total}
                remark={remark} shareNote={shareNote} savedOrderNumber={savedOrderNumber}
                isSaved={isOrderSaved} isSubmitting={isSubmitting} submitError={submitError}
                onSetRemark={setRemark} onApplyCoupon={(code) => setAppliedCode(code)} onSetOfferNote={setOfferNote}
                onUpdateQuantity={updateQuantity} onClearCart={clearCart} onStartNextOrder={handleStartNextOrder}
                onBackToProducts={() => setStep("products")} onBackToDetails={() => setStep("details")}
                onSendWhatsapp={openWhatsapp} onViewAllCoupons={() => setStep("coupons")}
              />
            )}

            {/* Desktop Sticky Cart / Outlet Summary Sidebar (Extracted Component, Rule 1) */}
            <OrderDesktopCartSidebar
              step={step} selectedStore={activeStore} city={city} accurateLocation={accurateLocation}
              cartDetails={cartDetails} itemCount={itemCount} subtotal={subtotal} gstAfterDiscount={gst}
              total={total} discount={discount}
              camphorDiscount={discounts.camphorDiscountAmount} camphorDiscountRate={discounts.camphorDiscountRate}
              otherDiscount={discounts.otherDiscountAmount} otherDiscountRate={discounts.otherDiscountRate}
              couponDiscount={discounts.couponDiscountAmount} couponCode={appliedCoupon?.code}
              onUpdateQuantity={updateQuantity} onClearCart={clearCart} onContinueToSend={() => setStep("send")}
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
          selectedStore={activeStore}
          isSaved={isOrderSaved}
          isSubmitting={isSubmitting}
          onContinueToSend={() => setStep("send")}
          onSendWhatsapp={openWhatsapp}
          onStartNextOrder={handleStartNextOrder}
        />

        {/* Product Details Sheet Dialog (Keyed per product so modal state & Specification always reset cleanly) */}
        {activeProduct && (
          <OrderProductDialog
            key={activeProduct.id}
            product={activeProduct}
            price={priceFor(activeProduct, selectedStore)}
            quantity={sheetQuantity}
            specification={sheetSpec}
            inCart={cart.some((line) => line.productId === activeProduct.id)}
            onQuantityChange={setSheetQuantity}
            onSpecificationChange={setSheetSpec}
            onConfirm={confirmProductSheet}
            onClose={() => setActiveProductId(null)}
          />
        )}
        <StoreVisitDialog
          open={visitDialogOpen}
          selectedStore={activeStore}
          accurateLocation={accurateLocation}
          savedVisit={savedVisit}
          isSubmitting={isSubmitting}
          submitError={submitError}
          onClose={() => setVisitDialogOpen(false)}
          onSubmitVisit={submitStoreVisit}
          onResendWhatsapp={resendVisitWhatsapp}
          onStartNextOrder={handleStartNextOrder}
        />
      </div>
    </main>
  );
}
