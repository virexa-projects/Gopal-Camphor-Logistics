import type { OrderItem } from "@/lib/order-api";
import type { Order } from "@/lib/orders";

/**
 * Maps an API OrderItem record into the normalized client Order view model (Rule 1 & Rule 3).
 * Shared across admin orders table, staff order history, and CSV exports without `any` casts.
 */
export function mapOrderItemToOrder(o: OrderItem): Order {
  return {
    id: o.id || o._id || o.orderNumber,
    number: o.orderNumber,
    shareToken: o.shareToken,
    staffId: o.staffId,
    staffName: o.staffName,
    createdAt: o.createdAt || o.date,
    date: o.date,
    storeId: o.storeId,
    storeName: o.storeName,
    state: o.state,
    district: o.district,
    area: o.area || "",
    city: o.city,
    agency: o.agency,
    orderType: o.orderType,
    status: o.status || "pending",
    approvedBy: o.approvedBy,
    approvedAt: o.approvedAt,
    rejectionReason: o.rejectionReason,
    visitLocation: o.visitLocation,
    latitude: o.latitude,
    longitude: o.longitude,
    accuracy: o.accuracy,
    mapsUrl: o.mapsUrl,
    lines: o.lines.map((l) => ({
      productId: l.productId,
      code: l.code,
      productNo: l.productNo,
      name: l.name,
      unit: l.unit,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      gstRate: l.gstRate,
      ...(l.specification ? { specification: l.specification } : {}),
    })),
    couponCode: o.couponCode,
    couponTitle: o.couponTitle,
    discount: o.discount || 0,
    camphorDiscount: o.camphorDiscount || 0,
    otherDiscount: o.otherDiscount || 0,
    camphorDiscountRate: o.camphorDiscountRate,
    otherDiscountRate: o.otherDiscountRate,
    couponDiscount: o.couponDiscount || 0,
    roundOff: o.roundOff,
    remark: o.remark,
  };
}

