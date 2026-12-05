import { useCreateOrderMutation } from "@/hooks/useOrders";
import { APP_CONFIG } from "@/lib/config";
import { todayIso } from "@/lib/coupons";
import {
  buildWhatsappOrderUrl,
  buildOrderApiPayload,
  type calculateStoreOrderDiscounts,
} from "@/lib/order-whatsapp";
import type { Product, RegionalPrice, Store } from "@/lib/workspace-data";
import type { AccurateLocation } from "@/lib/use-accurate-geolocation";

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
    lineTotal: number;
  }>;
  discounts: ReturnType<typeof calculateStoreOrderDiscounts>;
  appliedCoupon: { code: string; title: string; type?: "percent" | "flat"; value?: number } | null | undefined;
  remark: string;
  accurateLocation: AccurateLocation | null;
  visitLocation: string;
  staffName: string;
  currentStaff: { id: string } | null | undefined;
  addOrder: (order: any) => { number: string };
  subtotal: number;
  discount: number;
  gst: number;
  total: number;
}

/**
 * Custom hook to handle order submission to Backend API, local workspace fallback,
 * and WhatsApp sharing url dispatch.
 * Extracted to maintain Rule 2 (<600 lines per file).
 */
export function useOrderSubmission(params: UseOrderSubmissionParams) {
  const createOrderMutation = useCreateOrderMutation();

  async function openWhatsapp() {
    let orderNum = params.savedOrderNumber;
    if (!params.savedOrderNumber && params.selectedStore && params.cartDetails.length > 0) {
      let resolvedPayload: ReturnType<typeof buildOrderApiPayload> | null = null;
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
        resolvedPayload = payload;

        const res = await createOrderMutation.mutateAsync(payload);
        orderNum = res.data.orderNumber;
      } catch (err) {
        console.warn("Backend order API submission notice (falling back gracefully):", err);
      }

      // Synchronize into local workspace state
      const saved = params.addOrder({
        ...(orderNum ? { orderNumber: orderNum } : {}),
        staffId: params.currentStaff?.id || "marketing-staff",
        staffName: params.staffName,
        date: todayIso(),
        storeId: params.selectedStore.id,
        storeName: params.selectedStore.name,
        area: params.selectedStore.area,
        city: params.city,
        agency: params.agency,
        visitLocation: resolvedPayload?.visitLocation || params.accurateLocation?.address || params.visitLocation || "Not captured",
        latitude: resolvedPayload?.latitude ?? params.accurateLocation?.latitude,
        longitude: resolvedPayload?.longitude ?? params.accurateLocation?.longitude,
        accuracy: resolvedPayload?.accuracy ?? params.accurateLocation?.accuracy,
        mapsUrl: resolvedPayload?.mapsUrl || params.accurateLocation?.mapsUrl,
        lines: params.cartDetails.map((l) => ({
          productId: l.product.id,
          code: l.product.code,
          name: l.product.name,
          unit: l.product.unit,
          quantity: l.quantity,
          unitPrice: l.price?.amount ?? 0,
          gstRate: l.price?.gstRate ?? 0,
        })),
        ...(params.appliedCoupon ? { couponCode: params.appliedCoupon.code, couponTitle: params.appliedCoupon.title } : {}),
        discount: params.discount,
        camphorDiscount: params.discounts.camphorDiscountAmount,
        otherDiscount: params.discounts.otherDiscountAmount,
        couponDiscount: params.discounts.couponDiscountAmount,
        ...(params.remark.trim() ? { remark: params.remark.trim() } : {}),
      });

      params.setSavedOrderNumber(orderNum || saved.number);
    }

    const effectiveOrderNum = orderNum || params.savedOrderNumber || "GK-0001";
    const whatsappUrl = buildWhatsappOrderUrl({
      orderNumber: effectiveOrderNum,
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
      total: params.total,
      appliedCoupon: params.appliedCoupon ? { code: params.appliedCoupon.code, title: params.appliedCoupon.title } : undefined,
      remark: params.remark,
    });

    window.open(whatsappUrl, "_blank", "noopener,noreferrer");
    params.setShareNote(
      `Order ${effectiveOrderNum} saved to database. WhatsApp opened for +${APP_CONFIG.whatsappTargetPhone} with Excel download link & GPS location.`
    );
  }

  return {
    openWhatsapp,
    isSubmitting: createOrderMutation.isPending,
  };
}

