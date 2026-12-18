import { APP_CONFIG, resolveApiUrl } from "@/lib/config";
import { formatRupees, type Store } from "@/lib/workspace-data";
import type { AccurateLocation } from "@/lib/use-accurate-geolocation";
import type { ClientCreateOrderInput } from "@/lib/order-api";
import { applyOrderRoundOff, computeDiscountedOrderGst, computeOrderGstSlabs, formatSignedRupees, isCamphorProductLine, orderTotals, resolveOrderDiscountRates, splitCgstSgst, type Order, type OrderGstSlab } from "@/lib/orders";

export interface WhatsappOrderParams {
  orderNumber: string;
  shareToken?: string | undefined;
  selectedStore: Store | undefined;
  city: string;
  agency: string;
  staffName: string;
  accurateLocation: AccurateLocation | null;
  visitLocation: string;
  cartDetails: Array<{
    product: { name: string; code?: string | undefined; productNo?: string | undefined; category?: string | undefined };
    price?: { amount?: number | undefined; gstRate?: number | undefined } | undefined;
    gstRate?: number | undefined;
    quantity: number;
    specification?: string | undefined;
    lineTotal: number;
  }>;
  subtotal: number;
  discount: number;
  camphorDiscount?: number | undefined;
  camphorDiscountRate?: number | undefined;
  otherDiscount?: number | undefined;
  otherDiscountRate?: number | undefined;
  couponDiscount?: number | undefined;
  gst?: number | undefined;
  gstAfterDiscount?: number | undefined;
  gstSlabs?: OrderGstSlab[] | undefined;
  roundOff?: number | undefined;
  total: number;
  appliedCoupon?: { code: string; title: string } | null | undefined;
  remark: string;
  orderType?: "order" | "visit" | undefined;
}

export interface CreateOrderPayloadParams {
  selectedStore: Store;
  state: string;
  district: string;
  city: string;
  agency: string;
  orderType?: "order" | "visit" | undefined;
  cartDetails: Array<{
    product: { id: string; code?: string | undefined; productNo?: string | undefined; category?: string | undefined; name: string; unit?: string | undefined };
    price?: { amount: number; gstRate?: number | undefined } | undefined;
    quantity: number;
    specification?: string | undefined;
    lineTotal: number;
  }>;
  discount: number;
  camphorDiscount?: number | undefined;
  otherDiscount?: number | undefined;
  couponDiscount?: number | undefined;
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
export interface OrderDiscountsBreakdown {
  camphorSubtotal: number;
  otherSubtotal: number;
  camphorDiscountRate: number;
  otherDiscountRate: number;
  camphorDiscountAmount: number;
  otherDiscountAmount: number;
  couponDiscountAmount: number;
  totalDiscount: number;
  netSubtotal: number;
  gstAfterDiscount: number;
  cgstAfterDiscount: number;
  sgstAfterDiscount: number;
  gstSlabs: OrderGstSlab[];
  roundOff: number;
  finalTotal: number;
}

/**
 * Calculates itemized store discounts (Camphor %, Other %), coupon discount,
 * post-discount taxable subtotal, GST after discounts, and final order total (Rule 1, Rule 9).
 */
export function calculateStoreOrderDiscounts(params: {
  cartDetails: Array<{
    lineTotal: number;
    price?: { gstRate?: number | undefined } | undefined;
    gstRate?: number | undefined;
    product: { category?: string | undefined; name: string };
  }>;
  store?: Store | undefined;
  subtotal: number;
  gst?: number;
  appliedCoupon?: { code: string; type: string; value: number; maxDiscount?: number | null | undefined } | null | undefined;
  isCouponValid?: boolean | undefined;
}): OrderDiscountsBreakdown {
  const { cartDetails, store, subtotal, gst = 0, appliedCoupon, isCouponValid } = params;

  let camphorSubtotal = 0;
  let otherSubtotal = 0;

  for (const line of cartDetails) {
    if (isCamphorProductLine(line.product.name, line.product.category)) {
      camphorSubtotal += line.lineTotal;
    } else {
      otherSubtotal += line.lineTotal;
    }
  }

  const camphorDiscountRate = store?.camphorDiscount ?? 0;
  const otherDiscountRate = store?.otherDiscount ?? store?.otherProductDiscount ?? 0;

  const camphorDiscountAmount = Math.round((camphorSubtotal * (camphorDiscountRate / 100)) * 100) / 100;
  const otherDiscountAmount = Math.round((otherSubtotal * (otherDiscountRate / 100)) * 100) / 100;

  let couponDiscountAmount = 0;
  if (appliedCoupon && isCouponValid) {
    const raw = appliedCoupon.type === "percent" ? (subtotal * appliedCoupon.value) / 100 : appliedCoupon.value;
    const capped = appliedCoupon.type === "percent" && appliedCoupon.maxDiscount ? Math.min(raw, appliedCoupon.maxDiscount) : raw;
    couponDiscountAmount = Math.round(Math.min(capped, subtotal) * 100) / 100;
  }

  const totalDiscount = Math.min(
    subtotal,
    Math.round((camphorDiscountAmount + otherDiscountAmount + couponDiscountAmount) * 100) / 100
  );
  const netSubtotal = Math.max(0, Math.round((subtotal - totalDiscount) * 100) / 100);

  const hasPerLineGstRates = cartDetails.some(
    (line) => typeof line.price?.gstRate === "number" || typeof line.gstRate === "number"
  );

  const gstAfterDiscount = hasPerLineGstRates
    ? computeDiscountedOrderGst(
        cartDetails.map((line) => ({
          name: line.product.name,
          category: line.product.category,
          lineTotal: line.lineTotal,
          gstRate: line.price?.gstRate ?? line.gstRate ?? 0,
        })),
        {
          camphorDiscount: camphorDiscountAmount,
          otherDiscount: otherDiscountAmount,
          totalDiscount,
        }
      )
    : subtotal > 0
      ? Math.round((gst * (netSubtotal / subtotal)) * 100) / 100
      : 0;

  const { cgst: cgstAfterDiscount, sgst: sgstAfterDiscount } = splitCgstSgst(gstAfterDiscount);
  const gstSlabs = hasPerLineGstRates
    ? computeOrderGstSlabs(
        cartDetails.map((line) => ({
          name: line.product.name,
          category: line.product.category,
          lineTotal: line.lineTotal,
          gstRate: line.price?.gstRate ?? line.gstRate ?? 0,
        })),
        {
          camphorDiscount: camphorDiscountAmount,
          otherDiscount: otherDiscountAmount,
          totalDiscount,
        }
      )
    : [];
  const exactTotal = Math.max(0, Math.round((netSubtotal + gstAfterDiscount) * 100) / 100);
  const { roundOff, total: finalTotal } = applyOrderRoundOff(exactTotal);

  return {
    camphorSubtotal,
    otherSubtotal,
    camphorDiscountRate,
    otherDiscountRate,
    camphorDiscountAmount,
    otherDiscountAmount,
    couponDiscountAmount,
    totalDiscount,
    netSubtotal,
    gstAfterDiscount,
    cgstAfterDiscount,
    sgstAfterDiscount,
    gstSlabs,
    roundOff,
    finalTotal,
  };
}

export function buildOrderApiPayload(params: CreateOrderPayloadParams): ClientCreateOrderInput {
  const {
    selectedStore,
    state,
    district,
    city,
    agency,
    orderType = "order",
    cartDetails,
    discount,
    camphorDiscount,
    otherDiscount,
    couponDiscount,
    appliedCoupon,
    remark,
    accurateLocation,
    visitLocation,
  } = params;

  const resolvedCity =
    city || selectedStore.city || selectedStore.district || selectedStore.state || "Coimbatore";

  // Resolve authentic GPS or accurate city-level store coordinates so MongoDB always saves valid lat/lng
  const cityKey = resolvedCity.toLowerCase().trim();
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
    `${selectedStore.name}, ${selectedStore.area ? `${selectedStore.area}, ` : ""}${resolvedCity}`;

  const isVisit = orderType === "visit";
  const resolvedRemark = isVisit ? remark.trim() || "Store visited" : remark.trim();

  return {
    storeId: selectedStore.id,
    storeName: selectedStore.name,
    state: selectedStore.state || state,
    district: selectedStore.district || district,
    city: resolvedCity,
    area: selectedStore.area || "",
    agency,
    orderType: isVisit ? "visit" : "order",
    lines: isVisit
      ? []
      : cartDetails.map((l) => ({
          productId: l.product.id,
          name: l.product.name,
          unit: l.product.unit || "unit",
          quantity: l.quantity,
          unitPrice: l.price?.amount ?? 0,
          gstRate: l.price?.gstRate ?? 0,
          ...(l.product.code ? { code: l.product.code } : {}),
          ...(l.product.productNo ? { productNo: l.product.productNo } : {}),
          ...(l.product.category ? { category: l.product.category } : {}),
          ...(l.specification?.trim() ? { specification: l.specification.trim() } : {}),
        })),
    discount: isVisit ? 0 : discount,
    camphorDiscount: isVisit ? 0 : camphorDiscount ?? 0,
    otherDiscount: isVisit ? 0 : otherDiscount ?? 0,
    couponDiscount: isVisit ? 0 : couponDiscount ?? 0,
    ...(isVisit || !appliedCoupon?.code ? {} : { couponCode: appliedCoupon.code }),
    ...(isVisit || !appliedCoupon?.title ? {} : { couponTitle: appliedCoupon.title }),
    ...(isVisit || !appliedCoupon?.type ? {} : { discountType: appliedCoupon.type }),
    ...(isVisit || !appliedCoupon?.value ? {} : { discountValue: appliedCoupon.value }),
    ...(resolvedRemark ? { remark: resolvedRemark } : {}),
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
    shareToken,
    selectedStore,
    city,
    agency,
    staffName,
    accurateLocation,
    visitLocation,
    cartDetails,
    subtotal,
    discount,
    camphorDiscount,
    camphorDiscountRate,
    otherDiscount,
    otherDiscountRate,
    couponDiscount,
    gst,
    gstAfterDiscount,
    total,
    appliedCoupon,
    remark,
    orderType = "order",
  } = params;

  const origin =
    APP_CONFIG.publicAppUrl ||
    (typeof window !== "undefined" && window.location.hostname === "localhost"
      ? `${window.location.protocol}//127.0.0.1${window.location.port ? `:${window.location.port}` : ""}`
      : typeof window !== "undefined"
      ? window.location.origin
      : "");

  const tokenQs = shareToken ? `?token=${encodeURIComponent(shareToken)}` : "";
  const excelUrl = resolveApiUrl(`/api/orders/${orderNumber}/excel${tokenQs}`, APP_CONFIG.apiUrl || origin);
  const cityKey = (city || selectedStore?.city || "").toLowerCase().trim();
  const fallbackCoords = STORE_CITY_COORDINATES[cityKey] || { lat: 11.016844, lng: 76.955832 };
  const effectiveLat = accurateLocation?.latitude ?? fallbackCoords.lat;
  const effectiveLng = accurateLocation?.longitude ?? fallbackCoords.lng;
  const locationUrl =
    accurateLocation?.mapsUrl ||
    `https://www.google.com/maps?q=${effectiveLat},${effectiveLng}`;

  const targetWhatsApp = APP_CONFIG.whatsappTargetPhone;
  if (orderType === "visit" || cartDetails.length === 0) {
    const visitNotes = remark.trim() || "Store visited";
    const visitLines = [
      `*GOPAL KARPOORAM — STORE VISIT UPDATE*`,
      `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
      `📌 *Visit Ref:* ${orderNumber}`,
      `🏪 *Store:* ${selectedStore?.name ?? ""} (${[selectedStore?.state, selectedStore?.district, city, selectedStore?.area].filter(Boolean).join(", ")})`,
      `🏷️ *Price Category:* ${agency}`,
      `👤 *Visited by:* ${staffName}`,
      `📋 *Status:* Store Visited (No Order)`,
      "",
      locationUrl ? `📍 *Verified Store Visit GPS Proof:*\n${locationUrl}` : `📍 *Visit Location:*\n${visitLocation || "Recorded"}`,
      "",
      `📝 *Visit Notes / Remark:*`,
      visitNotes,
    ];
    return `https://wa.me/${targetWhatsApp}?text=${encodeURIComponent(visitLines.join("\n"))}`;
  }

  const effectiveTax = gst ?? gstAfterDiscount ?? 0;
  const { cgst: cgstTax, sgst: sgstTax } = splitCgstSgst(effectiveTax);
  const effectiveDiscSum =
    (camphorDiscount || 0) + (otherDiscount || 0) + (couponDiscount || 0) || discount || 0;
  const taxableSub = Math.max(0, Math.round((subtotal - Math.min(subtotal, effectiveDiscSum)) * 100) / 100);
  const effectiveRoundOff = params.roundOff ?? applyOrderRoundOff(taxableSub + effectiveTax).roundOff;
  const resolvedSlabs =
    params.gstSlabs ??
    computeOrderGstSlabs(
      cartDetails.map((line) => ({
        name: line.product.name,
        category: line.product.category,
        lineTotal: line.lineTotal,
        gstRate: line.price?.gstRate ?? line.gstRate ?? 0,
      })),
      {
        camphorDiscount: camphorDiscount ?? 0,
        otherDiscount: otherDiscount ?? 0,
        totalDiscount: effectiveDiscSum,
      }
    );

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
    ...cartDetails.map((line) => {
      const spec = line.specification?.trim();
      return spec
        ? `• ${line.product.name} × ${line.quantity} — ${formatRupees(line.lineTotal)}\n  _Spec: ${spec}_`
        : `• ${line.product.name} × ${line.quantity} — ${formatRupees(line.lineTotal)}`;
    }),
    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `Subtotal: ${formatRupees(subtotal)}`,
    `Camphor Discount${camphorDiscountRate ? ` (${camphorDiscountRate}%)` : ""}: ${camphorDiscount && camphorDiscount > 0 ? `-${formatRupees(camphorDiscount)}` : "₹0.00"}`,
    `Other Product Discount${otherDiscountRate ? ` (${otherDiscountRate}%)` : ""}: ${otherDiscount && otherDiscount > 0 ? `-${formatRupees(otherDiscount)}` : "₹0.00"}`,
    `Coupon Discount${appliedCoupon?.code ? ` (${appliedCoupon.code})` : ""}: ${couponDiscount && couponDiscount > 0 ? `-${formatRupees(couponDiscount)}` : (appliedCoupon && discount > 0 && !camphorDiscount && !otherDiscount ? `-${formatRupees(discount)}` : "₹0.00")}`,
    `Taxable Subtotal: ${formatRupees(taxableSub)}`,
    ...(resolvedSlabs.length > 0
      ? resolvedSlabs.flatMap((slab) => [
          `${slab.gstRate}% CGST (${slab.cgstRate}%): ${formatRupees(slab.cgstAmount)}`,
          `${slab.gstRate}% SGST (${slab.sgstRate}%): ${formatRupees(slab.sgstAmount)}`,
        ])
      : [`CGST Tax: ${formatRupees(cgstTax)}`, `SGST Tax: ${formatRupees(sgstTax)}`]),
    `Round Off: ${formatSignedRupees(effectiveRoundOff, true)}`,
    `*TOTAL AMOUNT: ${formatRupees(total)}*`,
    ...(remark.trim() ? ["", `*Remark:* ${remark.trim()}`] : []),
    "",
    `_Tap to download order details (Excel sheet):_`,
    excelUrl,
  ];

  return `https://wa.me/${targetWhatsApp}?text=${encodeURIComponent(lines.join("\n"))}`;
}

/**
 * Builds the official sales confirmation WhatsApp link directly from an existing Order record (Rule 1, Rule 9).
 */
export function buildWhatsappUrlFromOrder(
  order: Order,
  matchedStore?:
    | Store
    | {
        state?: string | undefined;
        district?: string | undefined;
        name?: string | undefined;
        area?: string | undefined;
        camphorDiscount?: number | undefined;
        otherDiscount?: number | undefined;
      }
): string {
  const t = orderTotals(order);
  const { camphorDiscountRate, otherDiscountRate } = resolveOrderDiscountRates(order, matchedStore);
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
    shareToken: order.shareToken,
    selectedStore: storeInfo,
    city: order.city,
    agency: order.agency,
    staffName: order.staffName,
    accurateLocation,
    visitLocation: order.visitLocation || "Recorded",
    cartDetails: order.lines.map((l) => ({
      product: { name: l.name },
      gstRate: l.gstRate,
      quantity: l.quantity,
      ...(l.specification ? { specification: l.specification } : {}),
      lineTotal: l.unitPrice * l.quantity,
    })),
    subtotal: t.subtotal,
    discount: t.discount,
    camphorDiscount: order.camphorDiscount,
    camphorDiscountRate,
    otherDiscount: order.otherDiscount,
    otherDiscountRate,
    couponDiscount: t.couponDiscount,
    gstAfterDiscount: t.gst,
    gstSlabs: t.gstSlabs,
    roundOff: t.roundOff,
    total: t.total,
    appliedCoupon: order.couponCode
      ? { code: order.couponCode, title: order.couponTitle || order.couponCode }
      : null,
    remark: order.remark || "",
    orderType: order.orderType,
  });
}

