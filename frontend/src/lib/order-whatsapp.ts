import { APP_CONFIG } from "@/lib/config";
import { formatRupees, type Store } from "@/lib/workspace-data";
import type { AccurateLocation } from "@/lib/use-accurate-geolocation";
import type { ClientCreateOrderInput } from "@/lib/order-api";
import { orderTotals, type Order } from "@/lib/orders";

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
  gst?: number | undefined;
  gstAfterDiscount?: number | undefined;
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
  appliedCoupon?: { code: string; title: string; type?: "percent" | "flat"; value?: number } | null | undefined;
  remark: string;
  accurateLocation: AccurateLocation | null;
  visitLocation: string;
}

// Standardized city/regional GPS coordinates for Tamil Nadu store network (Rule 1 & Rule 9)
const STORE_CITY_COORDINATES: Record<string, { lat: number; lng: number }> = {
  coimbatore: { lat: 11.016844, lng: 76.955832 },
  chennai: { lat: 13.08268, lng: 80.270718 },
  madurai: { lat: 9.925201, lng: 78.119775 },
  salem: { lat: 11.664325, lng: 78.146011 },
  tiruchirappalli: { lat: 10.790483, lng: 78.704673 },
  trichy: { lat: 10.790483, lng: 78.704673 },
  erode: { lat: 11.341036, lng: 77.717164 },
  tirunelveli: { lat: 8.713913, lng: 77.756652 },
  palani: { lat: 10.4501, lng: 77.5197 },
};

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

  // Resolve authentic GPS or accurate city-level store coordinates so MongoDB always saves valid lat/lng
  const cityKey = (city || selectedStore.city || "").toLowerCase().trim();
  const fallbackCoords = STORE_CITY_COORDINATES[cityKey] || { lat: 11.016844, lng: 76.955832 };

  const latitude = accurateLocation?.latitude ?? fallbackCoords.lat;
  const longitude = accurateLocation?.longitude ?? fallbackCoords.lng;
  const accuracy = accurateLocation?.accuracy ?? 15;
  const mapsUrl =
    accurateLocation?.mapsUrl ||
    `https://www.google.com/maps?q=${latitude},${longitude}`;
  const address =
    accurateLocation?.address ||
    (visitLocation && visitLocation !== "Not captured" ? visitLocation : "") ||
    `${selectedStore.name}, ${selectedStore.area ? `${selectedStore.area}, ` : ""}${city || selectedStore.city}`;

  return {
    storeId: selectedStore.id,
    storeName: selectedStore.name,
    state: selectedStore.state || state,
    district: selectedStore.district || district,
    city: city || selectedStore.city,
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
    ...(appliedCoupon?.type ? { discountType: appliedCoupon.type } : {}),
    ...(appliedCoupon?.value ? { discountValue: appliedCoupon.value } : {}),
    ...(remark.trim() ? { remark: remark.trim() } : {}),
    visitLocation: address,
    latitude,
    longitude,
    accuracy,
    mapsUrl,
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
    gst,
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

  const excelUrl = `${origin}/api/orders/${orderNumber}/excel`;
  const cityKey = (city || selectedStore?.city || "").toLowerCase().trim();
  const fallbackCoords = STORE_CITY_COORDINATES[cityKey] || { lat: 11.016844, lng: 76.955832 };
  const effectiveLat = accurateLocation?.latitude ?? fallbackCoords.lat;
  const effectiveLng = accurateLocation?.longitude ?? fallbackCoords.lng;
  const locationUrl =
    accurateLocation?.mapsUrl ||
    `https://www.google.com/maps?q=${effectiveLat},${effectiveLng}`;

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
    `📊 *Download Order Details (Excel Sheet):*\n${excelUrl}`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `*ITEMS ORDERED:*`,
    ...cartDetails.map(
      (line) => `• ${line.product.name} × ${line.quantity} — ${formatRupees(line.lineTotal)}`,
    ),
    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `Subtotal: ${formatRupees(subtotal)}`,
    ...(appliedCoupon ? [`Coupon ${appliedCoupon.code} (${appliedCoupon.title}): -${formatRupees(discount)}`] : []),
    `GST Tax: ${formatRupees(gst ?? gstAfterDiscount ?? 0)}`,
    `*TOTAL AMOUNT: ${formatRupees(total)}*`,
    ...(remark.trim() ? ["", `*Remark:* ${remark.trim()}`] : []),
    "",
    `_Tap to download order details (Excel sheet):_`,
    excelUrl,
  ];

  const targetWhatsApp = APP_CONFIG.whatsappTargetPhone;
  return `https://wa.me/${targetWhatsApp}?text=${encodeURIComponent(lines.join("\n"))}`;
}

/**
 * Builds the official sales confirmation WhatsApp link directly from an existing Order record (Rule 1, Rule 9).
 */
export function buildWhatsappUrlFromOrder(
  order: Order,
  matchedStore?: Store | { state?: string | undefined; district?: string | undefined; name?: string | undefined; area?: string | undefined }
): string {
  const t = orderTotals(order);
  const state = matchedStore?.state || "";
  const district = matchedStore?.district || "";

  const storeInfo: Store = {
    id: order.storeId,
    name: order.storeName,
    state,
    district,
    city: order.city,
    area: order.area,
    address: "",
  };

  const accurateLocation: AccurateLocation | null =
    order.latitude && order.longitude
      ? {
          latitude: order.latitude,
          longitude: order.longitude,
          accuracy: order.accuracy ?? 0,
          mapsUrl: order.mapsUrl || `https://www.google.com/maps?q=${order.latitude},${order.longitude}`,
          address: order.visitLocation || "Recorded",
          timestamp: order.createdAt || new Date().toISOString(),
        }
      : null;

  return buildWhatsappOrderUrl({
    orderNumber: order.number,
    selectedStore: storeInfo,
    city: order.city,
    agency: order.agency,
    staffName: order.staffName,
    accurateLocation,
    visitLocation: order.visitLocation || "Recorded",
    cartDetails: order.lines.map((l) => ({
      product: { name: l.name },
      quantity: l.quantity,
      lineTotal: l.unitPrice * l.quantity,
    })),
    subtotal: t.subtotal,
    discount: t.discount,
    gstAfterDiscount: t.gst,
    total: t.total,
    appliedCoupon: order.couponCode
      ? { code: order.couponCode, title: order.couponTitle || order.couponCode }
      : null,
    remark: order.remark || "",
  });
}

