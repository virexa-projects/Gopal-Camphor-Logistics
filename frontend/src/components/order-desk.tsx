import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useRequireStaff } from "@/components/field-session";
import { useOrderStoreSelection } from "@/hooks/useOrderStoreSelection";
import { FieldHeader } from "@/components/field-header";
import { eligibleCoupons, isCouponEligible, type Coupon } from "@/lib/coupons";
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
import { matchesProductSearch, rankProductSearchMatch } from "@/lib/product-search";
import { useOrderSubmission } from "@/hooks/useOrderSubmission";
import { useScrollDirectionVisible } from "@/hooks/useScrollDirectionVisible";
import { calculateStoreOrderDiscounts } from "@/lib/order-whatsapp";
import { useOrderDeskSync } from "@/hooks/useOrderDeskSync";
import { useOrderDeskData, resolveProductPrice } from "@/hooks/useOrderDeskData";
import { OrderCouponsPage } from "@/components/order-coupons-page";
import { StoreVisitDialog } from "@/components/store-visit-dialog";
import { roundQty } from "@/lib/quantity";

export type OrderSearch = {
  step?: "details" | "products" | "send" | "coupons";
  storeId?: string;
};

type Step = "details" | "products" | "send" | "coupons";

export function OrderDesk() {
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
  const navigate = useNavigate();
  const searchParams = useSearch({ strict: false }) as OrderSearch;
  const step: Step = searchParams.step || "details";
  const { isSyncing, syncNow } = useOrderDeskSync();
  const [savedOrderNumber, setSavedOrderNumber] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All items");
  const {
    cart,
    updateQuantity,
    clearCart,
    appliedCode,
    setAppliedCode,
    setCouponDismissed,
    couponDismissed,
    setActiveStoreId,
    remark,
    setRemark,
    orderDispatched,
  } = useOrderCartStore();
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

  // Defer catalog & offer fetches until leaving outlet details or when cart already holds items.
  const needCatalogData = step !== "details" || cart.length > 0;
  const {
    assignedState,
    assignedDistrict,
    filterStates,
    availableProducts,
    stores,
    categories,
    liveCoupons,
    prices,
    currentStaff,
    addOrder,
  } = useOrderDeskData({
    urlStoreId: searchParams.storeId,
    needCatalogData,
    needCategories: step === "products",
  });

  const {
    state,
    district,
    city,
    area,
    storeName,
    storeId,
    agency,
    states,
    districts,
    cities,
    areas,
    storeNames,
    storeOutlets,
    selectedStore,
    agencies,
    onStateChange,
    onDistrictChange,
    onCityChange,
    onAreaChange,
    onStoreNameChange,
    onStoreIdChange,
    onAgencyChange,
    resetSelection,
  } = useOrderStoreSelection({
    stores,
    prices,
    filterStates,
    urlStoreId: searchParams.storeId,
    assignedState,
    assignedDistrict,
    onSyncStoreId: (newStoreId) => {
      navigate({
        to: "/",
        search: (prev: Record<string, unknown>) => {
          const prevStoreId = typeof prev["storeId"] === "string" ? prev["storeId"] : undefined;
          if (prevStoreId === newStoreId) return prev;
          return {
            ...(prev["step"] ? { step: prev["step"] } : {}),
            ...(newStoreId ? { storeId: newStoreId } : {}),
          };
        },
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

  function handleStartNextOrder() {
    clearCart();
    hasAutoAppliedRef.current = false;
    setActiveProductId(null);
    setSheetQuantity(1);
    setSheetSpec("");
    clearSavedReceipt();
    resetSelection();
    navigate({ to: "/", search: () => ({}), replace: true });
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

  useEffect(() => {
    if (storeId) setActiveStoreId(storeId);
  }, [storeId, setActiveStoreId]);

  const { location: accurateLocation, locating, error: locationError, captureLocation } =
    useAccurateGeolocation();

  const visitLocation = accurateLocation?.address || "";
  const activeStore = selectedStore || stores.find((s) => s.id === searchParams.storeId);

  const filteredProducts = useMemo(() => {
    const selected = (category || "").trim().toLowerCase();
    const isAll = !selected || selected === "all items" || selected === "all" || selected === "all categories";
    const q = search.trim().toLowerCase();

    const matches = availableProducts.filter((product) => {
      const prodCat = (product.category || "").trim().toLowerCase();
      if (!isAll && prodCat !== selected) return false;
      return matchesProductSearch(product, q);
    });

    if (!q) return matches;
    return [...matches].sort(
      (a, b) => rankProductSearchMatch(a, q) - rankProductSearchMatch(b, q)
    );
  }, [availableProducts, search, category]);

  const activeProduct = availableProducts.find((product) => product.id === activeProductId) ?? null;

  const cartDetails = useMemo(
    () =>
      cart
        .map((line) => {
          const product = availableProducts.find((item) => item.id === line.productId);
          if (!product) return null;
          const price = resolveProductPrice(product);
          return { ...line, product, price, lineTotal: roundQty((price?.amount ?? 0) * line.quantity) };
        })
        .filter((line): line is NonNullable<typeof line> => line !== null),
    [cart, availableProducts]
  );

  const subtotal = roundQty(cartDetails.reduce((sum, line) => sum + line.lineTotal, 0));
  const offers = eligibleCoupons(liveCoupons, subtotal, agency);
  const [offerNote, setOfferNote] = useState("");
  const appliedCoupon =
    liveCoupons.find((c) => c.code.toUpperCase() === appliedCode.trim().toUpperCase()) || null;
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
    if (orderTotal < applied.minOrder) {
      return `${applied.code} requires min order of ₹${applied.minOrder.toLocaleString("en-IN")}. Add more items to re-apply.`;
    }
    if (applied.maxOrder != null && orderTotal > applied.maxOrder) {
      return `${applied.code} is valid only up to ₹${applied.maxOrder.toLocaleString("en-IN")}.`;
    }
    if (applied.agencies?.length && !applied.agencies.includes(ag)) {
      return `${applied.code} is not valid for ${ag || "this store category"}.`;
    }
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

  const { submitOrder, submitStoreVisit, savedVisit, clearSavedReceipt, isSubmitting, submitError } =
    useOrderSubmission({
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
  const detailsReady =
    Boolean(selectedStore) && hasPinnedLocation && (agencies.length === 0 || agencies.includes(agency));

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
    <main className="min-h-screen bg-background text-foreground lg:flex lg:items-start lg:pb-0 w-full max-w-full overflow-x-clip pb-12">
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
        <div
          className={`mx-auto max-w-3xl px-2 pt-4 sm:px-4 sm:pt-6 lg:max-w-[1440px] lg:px-6 xl:px-8 ${step === "details" ? "pb-10 sm:pb-12" : "pb-48 sm:pb-32"}`}
        >
          <div
            className={
              step === "send"
                ? ""
                : "lg:grid lg:grid-cols-[minmax(0,1fr)_256px] lg:items-start lg:gap-6 xl:grid-cols-[minmax(0,1fr)_288px] xl:gap-8 2xl:grid-cols-[minmax(0,1fr)_320px]"
            }
          >
            {step === "details" && (
              <OrderStoreStep
                state={state} district={district} city={city} area={area}
                storeName={storeName} storeId={storeId} storeType={selectedStore?.type} agency={agency}
                states={states} districts={districts} cities={cities} areas={areas}
                storeNames={storeNames} storeOutlets={storeOutlets} agencies={agencies}
                onStateChange={onStateChange} onDistrictChange={onDistrictChange}
                onCityChange={onCityChange} onAreaChange={onAreaChange}
                onStoreNameChange={onStoreNameChange} onStoreIdChange={onStoreIdChange}
                onAgencyChange={onAgencyChange} accurateLocation={accurateLocation}
                locating={locating} locationError={locationError}
                onCaptureLocation={captureLocation} detailsReady={detailsReady}
                onContinue={() => setStep("products")} onLogStoreVisit={() => setVisitDialogOpen(true)}
              />
            )}

            {step === "products" && (
              <OrderCatalogStep
                filteredProducts={filteredProducts} categories={categories}
                category={category} search={search} cart={cart} selectedStore={activeStore}
                onSetSearch={setSearch} onSetCategory={setCategory}
                onBackToDetails={() => setStep("details")} onOpenProductSheet={openProductSheet}
                onUpdateQuantity={updateQuantity} onClearCart={clearCart}
                priceFor={resolveProductPrice}
                controlsVisible={catalogControlsVisible} onSearchFocusChange={setSearchFocused}
              />
            )}

            {step === "send" && (
              <OrderSendStep
                selectedStore={activeStore} city={city} agency={agency}
                location={accurateLocation} visitLocation={visitLocation}
                cartDetails={cartDetails} itemCount={itemCount} offers={offers}
                allCoupons={liveCoupons} appliedCoupon={appliedCoupon ?? null}
                appliedCode={appliedCode} offerNote={offerNote} subtotal={subtotal} discount={discount}
                camphorDiscount={discounts.camphorDiscountAmount} camphorDiscountRate={discounts.camphorDiscountRate}
                otherDiscount={discounts.otherDiscountAmount} otherDiscountRate={discounts.otherDiscountRate}
                couponDiscount={discounts.couponDiscountAmount} gstAfterDiscount={gst}
                roundOff={discounts.roundOff} total={total} remark={remark} shareNote={shareNote}
                savedOrderNumber={savedOrderNumber} isSaved={isOrderSaved}
                isSubmitting={isSubmitting} submitError={submitError}
                onSetRemark={setRemark} onApplyCoupon={(code) => setAppliedCode(code)}
                onSetOfferNote={setOfferNote} onUpdateQuantity={updateQuantity}
                onClearCart={clearCart} onStartNextOrder={handleStartNextOrder}
                onBackToProducts={() => setStep("products")} onBackToDetails={() => setStep("details")}
                onSubmitOrder={submitOrder} onViewAllCoupons={() => setStep("coupons")}
              />
            )}

            <OrderDesktopCartSidebar
              step={step} selectedStore={activeStore} city={city}
              accurateLocation={accurateLocation} cartDetails={cartDetails}
              itemCount={itemCount} subtotal={subtotal} gstAfterDiscount={gst}
              roundOff={discounts.roundOff} total={total} discount={discount}
              camphorDiscount={discounts.camphorDiscountAmount} camphorDiscountRate={discounts.camphorDiscountRate}
              otherDiscount={discounts.otherDiscountAmount} otherDiscountRate={discounts.otherDiscountRate}
              couponDiscount={discounts.couponDiscountAmount} couponCode={appliedCoupon?.code}
              onUpdateQuantity={updateQuantity} onClearCart={clearCart}
              onContinueToSend={() => setStep("send")}
            />
          </div>
        </div>

        <OrderMobileBars
          step={step} offers={offers} itemCount={itemCount} total={total}
          hasItems={cartDetails.length > 0} selectedStore={activeStore}
          isSaved={isOrderSaved} isSubmitting={isSubmitting}
          onContinueToSend={() => setStep("send")} onSubmitOrder={submitOrder}
          onStartNextOrder={handleStartNextOrder}
        />

        {activeProduct && (
          <OrderProductDialog
            key={activeProduct.id}
            product={activeProduct}
            price={resolveProductPrice(activeProduct)}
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
          onStartNextOrder={handleStartNextOrder}
        />
      </div>
    </main>
  );
}
