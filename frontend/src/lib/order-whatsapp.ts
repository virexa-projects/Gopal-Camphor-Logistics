import { APP_CONFIG } from "@/lib/config";
import { formatRupees, type Store } from "@/lib/workspace-data";
import type { AccurateLocation } from "@/lib/use-accurate-geolocation";
import type { ClientCreateOrderInput } from "@/lib/order-api";

export interface WhatsappOrderParams {
  orderNumber: string;
  selectedStore: Store | undefined;
  city: string;
  agency: string;
  staffName: string;
  accurateLocation: AccurateLocation | null;
  visitLocation: string;
  cartDetails: Array<{
    product: { name: string };
    quantity: number;
    lineTotal: number;
  }>;
  subtotal: number;
  discount: number;
  gstAfterDiscount: number;
  total: number;
  appliedCoupon?: { code: string; title: string } | null | undefined;
  remark: string;
}

export interface CreateOrderPayloadParams {
  selectedStore: Store;
  state: string;
  district: string;
  city: string;
  agency: string;
  cartDetails: Array<{
    product: { id: string; code?: string | undefined; name: string; unit?: string | undefined };
    price?: { amount: number; gstRate?: number | undefined } | undefined;
    quantity: number;
    lineTotal: number;
  }>;
  discount: number;
  appliedCoupon?: { code: string; title: string } | null | undefined;
  remark: string;
  accurateLocation: AccurateLocation | null;
  visitLocation: string;
}

/**
 * Builds the typed ClientCreateOrderInput payload for the backend API (Rule 1, Rule 8).
 */
export function buildOrderApiPayload(params: CreateOrderPayloadParams): ClientCreateOrderInput {
  const {
    selectedStore,
    state,
    district,
    city,
    agency,
    cartDetails,
    discount,
    appliedCoupon,
    remark,
    accurateLocation,
    visitLocation,
  } = params;

  return {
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
      unit: l.product.unit || "unit",
      quantity: l.quantity,
      unitPrice: l.price?.amount ?? 0,
      gstRate: l.price?.gstRate ?? 0,
      ...(l.product.code ? { code: l.product.code } : {}),
    })),
    discount,
    ...(appliedCoupon?.code ? { couponCode: appliedCoupon.code } : {}),
    ...(appliedCoupon?.title ? { couponTitle: appliedCoupon.title } : {}),
    ...(remark.trim() ? { remark: remark.trim() } : {}),
    visitLocation: accurateLocation?.address || visitLocation || "Not captured",
    ...(accurateLocation?.latitude ? { latitude: accurateLocation.latitude } : {}),
    ...(accurateLocation?.longitude ? { longitude: accurateLocation.longitude } : {}),
    ...(accurateLocation?.accuracy ? { accuracy: accurateLocation.accuracy } : {}),
    ...(accurateLocation?.mapsUrl ? { mapsUrl: accurateLocation.mapsUrl } : {}),
  };
}

/**
 * Builds the official Gopal Karpooram formatted WhatsApp sales order confirmation message
 * and generates the direct WhatsApp intent URL (Rule 1, Rule 9).
 */
export function buildWhatsappOrderUrl(params: WhatsappOrderParams): string {
  const {
    orderNumber,
    selectedStore,
    city,
    agency,
    staffName,
    accurateLocation,
    visitLocation,
    cartDetails,
    subtotal,
    discount,
    gstAfterDiscount,
    total,
    appliedCoupon,
    remark,
  } = params;

  const origin =
    APP_CONFIG.publicAppUrl ||
    (typeof window !== "undefined" && window.location.hostname === "localhost"
      ? `${window.location.protocol}//127.0.0.1${window.location.port ? `:${window.location.port}` : ""}`
      : typeof window !== "undefined"
      ? window.location.origin
      : "");

  const invoiceUrl = `${origin}/api/orders/${orderNumber}/invoice`;
  const locationUrl =
    accurateLocation?.mapsUrl ||
    (accurateLocation?.latitude && accurateLocation?.longitude
      ? `https://www.google.com/maps?q=${accurateLocation.latitude},${accurateLocation.longitude}`
      : "");

  const lines = [
    `*GOPAL KARPOORAM — SALES ORDER CONFIRMATION*`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `📦 *Order No:* ${orderNumber}`,
    `🏪 *Store:* ${selectedStore?.name ?? ""} (${[selectedStore?.state, selectedStore?.district, city, selectedStore?.area].filter(Boolean).join(", ")})`,
    `🏷️ *Price Category:* ${agency}`,
    `👤 *Taken by:* ${staffName}`,
    "",
    locationUrl ? `📍 *Verified Store Visit GPS Proof:*\n${locationUrl}` : `📍 *Visit Location:*\n${visitLocation || "Recorded"}`,
    "",
    `📄 *Download Official Sales Invoice:*\n${invoiceUrl}`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `*ITEMS ORDERED:*`,
    ...cartDetails.map(
      (line) => `• ${line.product.name} × ${line.quantity} — ${formatRupees(line.lineTotal)}`,
    ),
    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `Subtotal: ${formatRupees(subtotal)}`,
    ...(appliedCoupon ? [`Coupon ${appliedCoupon.code} (${appliedCoupon.title}): -${formatRupees(discount)}`] : []),
    `GST Tax: ${formatRupees(gstAfterDiscount)}`,
    `*TOTAL AMOUNT: ${formatRupees(total)}*`,
    ...(remark.trim() ? ["", `*Remark:* ${remark.trim()}`] : []),
    "",
    `_Tap to download/print official invoice:_`,
    invoiceUrl,
  ];

  const targetWhatsApp = APP_CONFIG.whatsappTargetPhone;
  return `https://wa.me/${targetWhatsApp}?text=${encodeURIComponent(lines.join("\n"))}`;
}
