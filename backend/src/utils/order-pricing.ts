import { Coupon, type ICoupon } from "../models/coupon.model.js";
import { Store } from "../models/store.model.js";
import { Product } from "../models/product.model.js";
import type { IOrderLine } from "../models/order.model.js";
import type { CreateOrderInput } from "../schemas/order.schema.js";
import { applyOrderRoundOff, computeDiscountedOrderGst, isCamphorOrderLine } from "./order-totals.js";

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Returns today's date string (YYYY-MM-DD) in IST (UTC+05:30).
 */
export function getTodayIstIso(): string {
  const istMs = Date.now() + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

export { isCamphorOrderLine };

export class OrderPricingError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export interface ComputedOrderPricing {
  verifiedLines: IOrderLine[];
  subtotal: number;
  discount: number;
  camphorDiscount: number;
  otherDiscount: number;
  camphorDiscountRate: number;
  otherDiscountRate: number;
  couponDiscount: number;
  totalGst: number;
  roundOff: number;
  finalTotal: number;
  couponCode?: string | undefined;
  couponTitle?: string | undefined;
  discountType?: "percent" | "flat" | undefined;
  discountValue?: number | undefined;
  discountDetails?: {
    code?: string | undefined;
    title?: string | undefined;
    type?: "percent" | "flat" | undefined;
    value?: number | undefined;
    amount: number;
    camphorDiscount: number;
    otherDiscount: number;
    camphorDiscountRate: number;
    otherDiscountRate: number;
    couponDiscount: number;
    subtotalBeforeDiscount: number;
    netSubtotal: number;
    appliedAt: string;
  } | undefined;
  storeDoc: any | null;
}

/**
 * Resolves authoritative product prices, GST rates, store category discounts,
 * and coupon eligibility strictly from MongoDB on the server (Rule 8).
 */
export async function resolveAndComputeOrderPricing(
  input: CreateOrderInput
): Promise<ComputedOrderPricing> {
  const isStoreObjectId = /^[0-9a-fA-F]{24}$/.test(input.storeId);
  const storeDoc = await Store.findOne({
    $or: isStoreObjectId ? [{ _id: input.storeId }, { code: input.storeId }] : [{ code: input.storeId }],
  }).lean();

  // Store Visit (No Order) carries no product items or financial totals
  if (input.orderType === "visit") {
    return {
      verifiedLines: [],
      subtotal: 0,
      discount: 0,
      camphorDiscount: 0,
      otherDiscount: 0,
      camphorDiscountRate: 0,
      otherDiscountRate: 0,
      couponDiscount: 0,
      totalGst: 0,
      roundOff: 0,
      finalTotal: 0,
      storeDoc,
    };
  }

  const objectProductIds = input.lines
    .map((l) => l.productId)
    .filter((id) => /^[0-9a-fA-F]{24}$/.test(id));
  const codeCandidates = input.lines.map((l) => l.code).filter(Boolean) as string[];

  const productDocs = await Product.find({
    $or: [
      ...(objectProductIds.length > 0 ? [{ _id: { $in: objectProductIds } }] : []),
      ...(codeCandidates.length > 0 ? [{ code: { $in: codeCandidates } }] : []),
    ],
  })
    .select("name code productNo category unit pack basicRate gstRate active")
    .lean();

  const byId = new Map(productDocs.map((p: any) => [p._id.toString(), p]));
  const byCode = new Map(productDocs.filter((p: any) => p.code).map((p: any) => [p.code, p]));

  const verifiedLines: IOrderLine[] = input.lines.map((l) => {
    const dbProduct: any = byId.get(l.productId) || (l.code ? byCode.get(l.code) : undefined);

    if (!dbProduct && /^[0-9a-fA-F]{24}$/.test(l.productId)) {
      throw new OrderPricingError(`Product "${l.name}" no longer exists in the catalog.`, 400);
    }
    if (dbProduct && dbProduct.active === false) {
      throw new OrderPricingError(`Product "${dbProduct.name}" is currently unavailable.`, 400);
    }

    const unitPrice = dbProduct ? Number(dbProduct.basicRate) || 0 : l.unitPrice;
    const gstRate = dbProduct ? Number(dbProduct.gstRate) || 0 : l.gstRate;
    const qty = Math.round(l.quantity * 10) / 10;
    const lineTotal = round2(unitPrice * qty);

    return {
      productId: dbProduct ? dbProduct._id.toString() : l.productId,
      code: dbProduct?.code || l.code || "",
      productNo: dbProduct?.productNo || l.productNo || "",
      category: dbProduct?.category || l.category || "",
      name: dbProduct?.name || l.name,
      unit: dbProduct?.unit || dbProduct?.pack || l.unit || "pack",
      quantity: qty,
      unitPrice,
      gstRate,
      lineTotal,
      specification: (l.specification || "").trim(),
    };
  });

  const subtotal = round2(verifiedLines.reduce((sum, line) => sum + line.lineTotal, 0));

  // Compute store category discounts strictly from authoritative DB store master
  let camphorSubtotal = 0;
  let otherSubtotal = 0;
  for (const line of verifiedLines) {
    if (isCamphorOrderLine(line.name, line.category)) {
      camphorSubtotal += line.lineTotal;
    } else {
      otherSubtotal += line.lineTotal;
    }
  }

  const camphorRate = Math.max(0, Math.min(100, Number((storeDoc as any)?.camphorDiscount) || 0));
  const otherRate = Math.max(0, Math.min(100, Number((storeDoc as any)?.otherDiscount) || 0));
  const camphorDiscount = round2((camphorSubtotal * camphorRate) / 100);
  const otherDiscount = round2((otherSubtotal * otherRate) / 100);

  // Strictly validate promo coupon against DB rules if supplied
  let couponDiscount = 0;
  let couponCode = input.couponCode ? input.couponCode.toUpperCase().trim() : undefined;
  let couponTitle: string | undefined;
  let discountType: "percent" | "flat" | undefined;
  let discountValue: number | undefined;

  if (couponCode) {
    const couponDoc = (await Coupon.findOne({ code: couponCode, active: true }).lean()) as ICoupon | null;
    if (!couponDoc) {
      throw new OrderPricingError(`Coupon '${couponCode}' is invalid or inactive.`, 400);
    }

    const todayIst = getTodayIstIso();
    if (couponDoc.validFrom && todayIst < couponDoc.validFrom) {
      throw new OrderPricingError(`Coupon '${couponDoc.code}' is valid starting ${couponDoc.validFrom}.`, 400);
    }
    if (couponDoc.validTill && todayIst > couponDoc.validTill) {
      throw new OrderPricingError(`Coupon '${couponDoc.code}' expired on ${couponDoc.validTill}.`, 400);
    }
    if (subtotal < couponDoc.minOrder) {
      throw new OrderPricingError(
        `Order subtotal does not meet the minimum ₹${couponDoc.minOrder} required for coupon '${couponDoc.code}'.`,
        400
      );
    }
    if (couponDoc.maxOrder != null && subtotal > couponDoc.maxOrder) {
      throw new OrderPricingError(
        `Order subtotal exceeds maximum eligible ₹${couponDoc.maxOrder} for coupon '${couponDoc.code}'.`,
        400
      );
    }
    if (couponDoc.agencies?.length > 0 && (!input.agency || !couponDoc.agencies.includes(input.agency))) {
      throw new OrderPricingError(`Coupon '${couponDoc.code}' is not valid for agency '${input.agency}'.`, 400);
    }

    couponTitle = couponDoc.title;
    discountType = couponDoc.type;
    discountValue = couponDoc.value;

    const rawDiscount = couponDoc.type === "percent" ? (subtotal * couponDoc.value) / 100 : couponDoc.value;
    const cappedDiscount =
      couponDoc.type === "percent" && couponDoc.maxDiscount != null
        ? Math.min(rawDiscount, couponDoc.maxDiscount)
        : rawDiscount;
    couponDiscount = round2(Math.max(0, Math.min(cappedDiscount, subtotal)));
  }

  const discount = round2(Math.min(subtotal, camphorDiscount + otherDiscount + couponDiscount));
  const totalGst = computeDiscountedOrderGst(verifiedLines, camphorDiscount, otherDiscount, discount);
  const preRoundTotal = Math.max(0, round2(subtotal - discount + totalGst));
  const { roundOff, total: finalTotal } = applyOrderRoundOff(preRoundTotal);

  const discountDetails =
    discount > 0 || couponCode
      ? {
          code: couponCode,
          title: couponTitle,
          type: discountType,
          value: discountValue,
          amount: discount,
          camphorDiscount,
          otherDiscount,
          camphorDiscountRate: camphorRate,
          otherDiscountRate: otherRate,
          couponDiscount,
          subtotalBeforeDiscount: subtotal,
          netSubtotal: Math.max(0, round2(subtotal - discount)),
          appliedAt: new Date().toISOString(),
        }
      : undefined;

  return {
    verifiedLines,
    subtotal,
    discount,
    camphorDiscount,
    otherDiscount,
    camphorDiscountRate: camphorRate,
    otherDiscountRate: otherRate,
    couponDiscount,
    totalGst,
    roundOff,
    finalTotal,
    couponCode,
    couponTitle,
    discountType,
    discountValue,
    discountDetails,
    storeDoc,
  };
}

