import { useEffect, useMemo, useRef, useState } from "react";
import { useCreateOrderMutation } from "@/hooks/useOrders";
import { useOrderCartStore } from "@/store/useOrderCartStore";
import { APP_CONFIG } from "@/lib/config";
import { todayIso } from "@/lib/coupons";
import {
  buildWhatsappOrderUrl,
  buildOrderApiPayload,
  type calculateStoreOrderDiscounts,
} from "@/lib/order-whatsapp";
import type { Product, RegionalPrice, Store } from "@/lib/workspace-data";
import type { Order } from "@/lib/orders";
import type { AccurateLocation } from "@/lib/use-accurate-geolocation";
import { toast } from "sonner";

const SAVED_ORDER_CACHE_KEY = "gk-last-saved-order";

export interface SavedVisitReceipt {
  orderNumber: string;
  remark: string;
  whatsappUrl: string;
}

interface SavedOrderReceipt {
  signature: string;
  orderNumber: string;
  shareToken?: string | undefined;
  shareNote: string;
}

export interface UseOrderSubmissionParams {
  savedOrderNumber: string;
  setSavedOrderNumber: (num: string) => void;
  setShareNote: (note: string) => void;
  selectedStore: Store | undefined;
  state: string;
  district: string;
  city: string;
  agency: string;
  cartDetails: Array<{
    product: Product;
    price?: RegionalPrice | undefined;
    quantity: number;
    specification?: string | undefined;
    lineTotal: number;
  }>;
  discounts: ReturnType<typeof calculateStoreOrderDiscounts>;
  appliedCoupon: { code: string; title: string; type?: "percent" | "flat"; value?: number } | null | undefined;
  remark: string;
  accurateLocation: AccurateLocation | null;
  visitLocation: string;
  staffName: string;
  currentStaff: { id: string } | null | undefined;
  addOrder: (order: Omit<Order, "id" | "number" | "createdAt"> & { orderNumber?: string }) => { number: string };
  subtotal: number;
  discount: number;
  gst: number;
  total: number;
}

function redirectToWhatsappUrl(whatsappUrl: string): void {
  const isMobile =
    typeof navigator !== "undefined" &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  if (isMobile) {
    // Direct redirect after DB commit ensures WhatsApp opens even when popup blockers block post-await window.open
    window.location.assign(whatsappUrl);
    return;
  }

  const win = window.open(whatsappUrl, "_blank");
  if (win) {
    win.opener = null;
  } else {
    window.location.assign(whatsappUrl);
  }
}

/**
 * Custom hook that strictly saves the order to MongoDB FIRST and only then redirects to WhatsApp.
 * Prevents missing DB orders when WhatsApp is app-locked or interrupted on mobile.
 */
export function useOrderSubmission(params: UseOrderSubmissionParams) {
  const createOrderMutation = useCreateOrderMutation();
  const isSubmittingRef = useRef(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [savedShareToken, setSavedShareToken] = useState<string>("");
  const [savedVisit, setSavedVisit] = useState<SavedVisitReceipt | null>(null);
  const { savedOrderNumber, setSavedOrderNumber, setShareNote } = params;

  // Signature uniquely identifying current store + cart + discounts + remark to prevent duplicate DB saves on Back/reload
  const orderSignature = useMemo(() => {
    const storeKey = params.selectedStore?.id || "";
    const linesKey = params.cartDetails
      .map((l) => `${l.product.id}:${l.quantity}:${l.price?.amount ?? 0}:${(l.specification || "").trim()}`)
      .join("|");
    return `${storeKey}::${linesKey}::${params.appliedCoupon?.code || ""}::${params.remark.trim()}`;
  }, [params.selectedStore?.id, params.cartDetails, params.appliedCoupon?.code, params.remark]);

  // Restore saved DB order receipt if returning from WhatsApp lock/redirect, or clear stale receipt on edit
  useEffect(() => {
    setSubmitError(null);
    if (typeof window === "undefined") return;
    // Wait until live store & cart details have hydrated before checking/clearing cached receipt
    if (!params.selectedStore || params.cartDetails.length === 0) return;

    try {
      const raw = window.sessionStorage.getItem(SAVED_ORDER_CACHE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<SavedOrderReceipt>;
      if (parsed.signature === orderSignature && parsed.orderNumber) {
        if (!savedOrderNumber) {
          setSavedOrderNumber(parsed.orderNumber);
        }
        if (parsed.shareToken) {
          setSavedShareToken((prev) => prev || parsed.shareToken || "");
        }
        if (parsed.shareNote) {
          setShareNote(parsed.shareNote);
        }
      } else if (parsed.signature && parsed.signature !== orderSignature) {
        window.sessionStorage.removeItem(SAVED_ORDER_CACHE_KEY);
      }
    } catch {
      // Ignore storage parsing errors
    }
  }, [orderSignature, params.selectedStore, params.cartDetails.length, savedOrderNumber, setSavedOrderNumber, setShareNote]);

  async function openWhatsapp() {
    if (isSubmittingRef.current) return;

    if (!params.selectedStore || params.cartDetails.length === 0) {
      const msg = "Please select a store and add at least one product before sending.";
      setSubmitError(msg);
      toast.error(msg);
      return;
    }

    setSubmitError(null);
    let orderNum = params.savedOrderNumber;
    let activeShareToken = savedShareToken;

    // 1. Strictly save to backend database FIRST before redirecting to WhatsApp
    if (!orderNum) {
      isSubmittingRef.current = true;
      try {
        const payload = buildOrderApiPayload({
          selectedStore: params.selectedStore,
          state: params.state,
          district: params.district,
          city: params.city,
          agency: params.agency,
          cartDetails: params.cartDetails,
          discount: params.discount,
          camphorDiscount: params.discounts.camphorDiscountAmount,
          otherDiscount: params.discounts.otherDiscountAmount,
          couponDiscount: params.discounts.couponDiscountAmount,
          appliedCoupon: params.appliedCoupon,
          remark: params.remark,
          accurateLocation: params.accurateLocation,
          visitLocation: params.visitLocation,
        });

        const res = await createOrderMutation.mutateAsync(payload);
        orderNum = res.data.orderNumber;
        activeShareToken = res.data.shareToken || "";
        if (!orderNum) {
          throw new Error("Order was not confirmed by server. Please try again.");
        }

        // Synchronize into local workspace cache only after backend DB confirmation
        params.addOrder({
          orderNumber: orderNum,
          staffId: params.currentStaff?.id || "marketing-staff",
          staffName: params.staffName,
          date: todayIso(),
          storeId: params.selectedStore.id,
          storeName: params.selectedStore.name,
          area: params.selectedStore.area,
          city: params.city || params.selectedStore.city,
          agency: params.agency,
          visitLocation: payload.visitLocation || params.accurateLocation?.address || params.visitLocation || "Not captured",
          latitude: payload.latitude ?? params.accurateLocation?.latitude,
          longitude: payload.longitude ?? params.accurateLocation?.longitude,
          accuracy: payload.accuracy ?? params.accurateLocation?.accuracy,
          mapsUrl: payload.mapsUrl || params.accurateLocation?.mapsUrl,
          lines: params.cartDetails.map((l) => ({
            productId: l.product.id,
            code: l.product.code,
            productNo: l.product.productNo,
            name: l.product.name,
            unit: l.product.unit,
            quantity: l.quantity,
            unitPrice: l.price?.amount ?? 0,
            gstRate: l.price?.gstRate ?? 0,
            ...(l.specification?.trim() ? { specification: l.specification.trim() } : {}),
          })),
          ...(params.appliedCoupon ? { couponCode: params.appliedCoupon.code, couponTitle: params.appliedCoupon.title } : {}),
          discount: params.discount,
          camphorDiscount: params.discounts.camphorDiscountAmount,
          camphorDiscountRate: params.discounts.camphorDiscountRate,
          otherDiscount: params.discounts.otherDiscountAmount,
          otherDiscountRate: params.discounts.otherDiscountRate,
          couponDiscount: params.discounts.couponDiscountAmount,
          roundOff: params.discounts.roundOff,
          ...(params.remark.trim() ? { remark: params.remark.trim() } : {}),
        });

        const note = `Order ${orderNum} saved in database. Redirecting to WhatsApp (+${APP_CONFIG.whatsappTargetPhone}).`;
        params.setSavedOrderNumber(orderNum);
        setSavedShareToken(activeShareToken);
        params.setShareNote(note);
        useOrderCartStore.getState().markOrderDispatched();

        try {
          const receipt: SavedOrderReceipt = {
            signature: orderSignature,
            orderNumber: orderNum,
            shareToken: activeShareToken,
            shareNote: note,
          };
          window.sessionStorage.setItem(SAVED_ORDER_CACHE_KEY, JSON.stringify(receipt));
        } catch {
          // Ignore storage quota errors
        }
      } catch (err: unknown) {
        // Never redirect to WhatsApp when database save fails
        const msg = err instanceof Error ? err.message : "Failed to save order to database. Please try again.";
        setSubmitError(msg);
        return;
      } finally {
        isSubmittingRef.current = false;
      }
    }

    // 2. Database save confirmed — now build message and redirect to WhatsApp
    const whatsappUrl = buildWhatsappOrderUrl({
      orderNumber: orderNum,
      shareToken: activeShareToken,
      selectedStore: params.selectedStore,
      city: params.city,
      agency: params.agency,
      staffName: params.staffName,
      accurateLocation: params.accurateLocation,
      visitLocation: params.visitLocation,
      cartDetails: params.cartDetails,
      subtotal: params.subtotal,
      discount: params.discount,
      camphorDiscount: params.discounts.camphorDiscountAmount,
      camphorDiscountRate: params.discounts.camphorDiscountRate,
      otherDiscount: params.discounts.otherDiscountAmount,
      otherDiscountRate: params.discounts.otherDiscountRate,
      couponDiscount: params.discounts.couponDiscountAmount,
      gstAfterDiscount: params.gst,
      roundOff: params.discounts.roundOff,
      total: params.total,
      appliedCoupon: params.appliedCoupon ? { code: params.appliedCoupon.code, title: params.appliedCoupon.title } : undefined,
      remark: params.remark,
    });

    redirectToWhatsappUrl(whatsappUrl);
  }

  /**
   * Logs a verified Store Visit (No Order) with GPS proof and remarks, then opens WhatsApp.
   */
  async function submitStoreVisit(visitRemark: string): Promise<SavedVisitReceipt | null> {
    if (isSubmittingRef.current) return null;

    if (!params.selectedStore || !params.accurateLocation?.latitude || !params.accurateLocation?.longitude) {
      const msg = "Please select a store outlet and capture GPS location first.";
      setSubmitError(msg);
      toast.error(msg);
      return null;
    }

    const resolvedRemark = visitRemark.trim() || "Store visited";
    setSubmitError(null);
    isSubmittingRef.current = true;

    try {
      const payload = buildOrderApiPayload({
        selectedStore: params.selectedStore,
        state: params.state,
        district: params.district,
        city: params.city,
        agency: params.agency,
        orderType: "visit",
        cartDetails: [],
        discount: 0,
        camphorDiscount: 0,
        otherDiscount: 0,
        couponDiscount: 0,
        appliedCoupon: null,
        remark: resolvedRemark,
        accurateLocation: params.accurateLocation,
        visitLocation: params.visitLocation,
      });

      const res = await createOrderMutation.mutateAsync(payload);
      const visitNum = res.data.orderNumber;
      const shareToken = res.data.shareToken || "";

      if (!visitNum) {
        throw new Error("Store visit was not confirmed by server. Please try again.");
      }

      params.addOrder({
        orderNumber: visitNum,
        staffId: params.currentStaff?.id || "marketing-staff",
        staffName: params.staffName,
        date: todayIso(),
        storeId: params.selectedStore.id,
        storeName: params.selectedStore.name,
        area: params.selectedStore.area,
        city: params.city || params.selectedStore.city,
        agency: params.agency,
        orderType: "visit",
        status: "completed",
        visitLocation: payload.visitLocation || params.accurateLocation?.address || params.visitLocation || "Not captured",
        latitude: payload.latitude ?? params.accurateLocation?.latitude,
        longitude: payload.longitude ?? params.accurateLocation?.longitude,
        accuracy: payload.accuracy ?? params.accurateLocation?.accuracy,
        mapsUrl: payload.mapsUrl || params.accurateLocation?.mapsUrl,
        lines: [],
        discount: 0,
        camphorDiscount: 0,
        otherDiscount: 0,
        couponDiscount: 0,
        remark: resolvedRemark,
      });

      const whatsappUrl = buildWhatsappOrderUrl({
        orderNumber: visitNum,
        shareToken,
        selectedStore: params.selectedStore,
        city: params.city,
        agency: params.agency,
        staffName: params.staffName,
        accurateLocation: params.accurateLocation,
        visitLocation: params.visitLocation,
        cartDetails: [],
        subtotal: 0,
        discount: 0,
        gstAfterDiscount: 0,
        total: 0,
        remark: resolvedRemark,
        orderType: "visit",
      });

      const receipt: SavedVisitReceipt = {
        orderNumber: visitNum,
        remark: resolvedRemark,
        whatsappUrl,
      };
      setSavedVisit(receipt);
      toast.success(`Store visit ${visitNum} saved. Opening WhatsApp...`);
      redirectToWhatsappUrl(whatsappUrl);
      return receipt;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save store visit. Please try again.";
      setSubmitError(msg);
      toast.error(msg);
      return null;
    } finally {
      isSubmittingRef.current = false;
    }
  }

  function clearSavedReceipt() {
    setSubmitError(null);
    setSavedShareToken("");
    setSavedVisit(null);
    params.setSavedOrderNumber("");
    params.setShareNote("");
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(SAVED_ORDER_CACHE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
  }

  return {
    openWhatsapp,
    submitStoreVisit,
    resendVisitWhatsapp: (url: string) => redirectToWhatsappUrl(url),
    savedVisit,
    clearSavedReceipt,
    savedShareToken,
    isSubmitting: createOrderMutation.isPending,
    submitError,
  };
}
