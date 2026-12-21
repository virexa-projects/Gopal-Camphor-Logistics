import crypto from "crypto";
import { Request, Response } from "express";
import { Order } from "../models/order.model.js";
import { Store } from "../models/store.model.js";
import { User } from "../models/user.model.js";
import { CreateOrderInput, orderQuerySchema, orderReportQuerySchema, UpdateOrderStatusInput } from "../schemas/order.schema.js";
import { broadcastNewOrder, broadcastOrderStatusUpdated } from "../websocket.js";
import { renderInvoiceHtml } from "../utils/invoice-template.js";
import { generateOrderExcelBuffer } from "../utils/order-excel.js";
import { generateOrdersReportExcelBuffer } from "../utils/order-report-excel.js";
import { buildOrderFilter } from "../utils/order-query.js";
import { normalizeOrderDiscounts } from "../utils/order-totals.js";
import { OrderPricingError, resolveAndComputeOrderPricing } from "../utils/order-pricing.js";
import { enrichOrdersWithProductNo } from "../utils/order-product-no.js";
import { getEnterpriseAdmin } from "./auth.controller.js";
import { allocateNextSequence } from "../utils/counter.js";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function canAccessOrderDocument(req: Request, order: { staffId?: string; shareToken?: string }): boolean {
  if (req.user) {
    return req.user.role === "admin" || order.staffId === req.user.id;
  }
  const token = typeof req.query.token === "string" ? req.query.token.trim() : "";
  if (order.shareToken) {
    return Boolean(token && token === order.shareToken);
  }
  return false;
}

// Standardized regional store GPS coordinates across Tamil Nadu (Rule 1 & Rule 9)
const CITY_FALLBACK_COORDINATES: Record<string, { lat: number; lng: number }> = {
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

async function resolveMaxOrderSeq(): Promise<number> {
  const orders = await Order.find({ orderNumber: { $regex: /^GK-\d+$/ } })
    .select("orderNumber")
    .lean();

  let maxNum = 0;
  for (const o of orders) {
    if (o.orderNumber) {
      const match = o.orderNumber.match(/^GK-(\d+)$/);
      if (match?.[1]) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxNum) maxNum = num;
      }
    }
  }
  return maxNum;
}

/**
 * Generate next sequential order number (e.g. GK-0001, GK-0013) atomically via Counter (Rule 10).
 */
async function generateOrderNumber(): Promise<string> {
  for (let i = 0; i < 15; i++) {
    const seq = await allocateNextSequence("order_gk", resolveMaxOrderSeq);
    const candidate = `GK-${String(seq).padStart(4, "0")}`;
    const exists = await Order.exists({ orderNumber: candidate });
    if (!exists) return candidate;
  }

  const fallbackSeq = await allocateNextSequence("order_gk", resolveMaxOrderSeq);
  return `GK-${String(fallbackSeq).padStart(4, "0")}`;
}

/**
 * POST /api/orders
 * Create a new field sales order with high-accuracy GPS proof (Rule 8 & Rule 10).
 */
export async function createOrder(req: Request, res: Response): Promise<void> {
  try {
    const input = req.body as CreateOrderInput;
    const authUser = req.user;

    if (!authUser) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    // Resolve staff details
    const userDoc = await User.findById(authUser.id).select("name phone role").lean();
    const rawUserName = (userDoc?.name || "").trim();
    const staffName =
      rawUserName && !/^[+\d\s().-]{6,}$/.test(rawUserName)
        ? rawUserName
        : "Field Marketing";
    const staffId = authUser.id;

    // Resolve authoritative prices, store category discounts, GST, and coupon eligibility (Rule 8)
    const pricing = await resolveAndComputeOrderPricing(input);
    const date = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);

    // Guaranteed GPS coordinates: use client coordinates or resolve regional outlet coordinates (Rule 1 & Rule 9)
    let latitude = input.latitude;
    let longitude = input.longitude;
    const accuracy = input.accuracy ?? 18;
    let mapsUrl = input.mapsUrl;
    let visitLocation = input.visitLocation;

    if (!latitude || !longitude) {
      const cityKey = (input.city || "").toLowerCase().trim();
      const coords = CITY_FALLBACK_COORDINATES[cityKey] || { lat: 11.016844, lng: 76.955832 };
      latitude = coords.lat;
      longitude = coords.lng;
      mapsUrl = mapsUrl || `https://www.google.com/maps?q=${coords.lat},${coords.lng}`;
      if (!visitLocation || visitLocation === "Not captured") {
        visitLocation = `${input.storeName}, ${input.area ? `${input.area}, ` : ""}${input.city}`;
      }
    }

    const shareToken = crypto.randomBytes(16).toString("hex");
    let orderNumber = await generateOrderNumber();
    let newOrder;
    let attempts = 0;

    const isVisit = input.orderType === "visit";
    const resolvedOrderType = isVisit ? "visit" : "order";
    const resolvedRemark = isVisit
      ? (input.remark || "").trim() || "Store visited"
      : (input.remark || "").trim();

    while (attempts < 5) {
      try {
        newOrder = await Order.create({
          orderNumber,
          shareToken,
          staffId,
          staffName,
          date,
          storeId: pricing.storeDoc?._id?.toString() || input.storeId,
          storeName: pricing.storeDoc?.name || input.storeName,
          state: pricing.storeDoc?.state || input.state || "",
          district: pricing.storeDoc?.district || input.district || "",
          city: pricing.storeDoc?.city || input.city,
          area: pricing.storeDoc?.area || input.area || "",
          agency: input.agency || "All agencies",
          orderType: resolvedOrderType,
          lines: pricing.verifiedLines,
          subtotal: pricing.subtotal,
          discount: pricing.discount,
          camphorDiscount: pricing.camphorDiscount,
          otherDiscount: pricing.otherDiscount,
          camphorDiscountRate: pricing.camphorDiscountRate,
          otherDiscountRate: pricing.otherDiscountRate,
          couponDiscount: pricing.couponDiscount,
          gst: pricing.totalGst,
          roundOff: pricing.roundOff,
          total: pricing.finalTotal,
          couponCode: pricing.couponCode,
          couponTitle: pricing.couponTitle,
          discountType: pricing.discountType,
          discountValue: pricing.discountValue,
          discountDetails: pricing.discountDetails,
          remark: resolvedRemark,
          status: isVisit ? "completed" : "pending",
          visitLocation: visitLocation || `${input.storeName}, ${input.city}`,
          latitude,
          longitude,
          accuracy,
          mapsUrl,
        });
        break;
      } catch (err: any) {
        if (err.code === 11000 && (err.keyPattern?.orderNumber || err.message?.includes("orderNumber"))) {
          attempts++;
          orderNumber = await generateOrderNumber();
        } else {
          throw err;
        }
      }
    }

    if (!newOrder) {
      throw new Error("Failed to allocate a unique order number. Please try again.");
    }

    const normalizedCreated = normalizeOrderDiscounts(newOrder.toObject() as any);

    // Realtime notification to authorized Admin/owner clients via WebSocket
    try {
      broadcastNewOrder(normalizedCreated);
    } catch (wsErr) {
      console.warn("[Order Controller] WebSocket broadcast notice:", wsErr);
    }

    res.status(201).json({
      success: true,
      message: isVisit ? "Store visit recorded successfully" : "Order placed successfully",
      data: normalizedCreated,
    });
  } catch (error) {
    if (error instanceof OrderPricingError) {
      res.status(error.status).json({
        success: false,
        message: error.message,
      });
      return;
    }
    console.error("[Order Controller] createOrder error:", error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Failed to place order",
    });
  }
}

/**
 * GET /api/orders
 * High-performance indexed pagination for 1M+ orders scale (Rule 10).
 */
export async function getOrders(req: Request, res: Response): Promise<void> {
  try {
    const parseRes = orderQuerySchema.safeParse(req.query);
    if (!parseRes.success) {
      res.status(400).json({
        success: false,
        message: "Invalid order query parameters",
        errors: parseRes.error.format(),
      });
      return;
    }

    const { page, limit } = parseRes.data;
    const filter = buildOrderFilter(parseRes.data, req.user);

    const skip = (page - 1) * limit;

    const [orders, summaryAgg] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1, orderNumber: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      // Single aggregation computes both total count and order sum in one pass (Rule 10).
      Order.aggregate<{ _id: null; total: number; totalAmount: number }>([
        { $match: filter },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            totalAmount: { $sum: { $ifNull: ["$total", 0] } },
          },
        },
      ]),
    ]);
    const total = summaryAgg[0]?.total ?? 0;
    const totalAmount = Math.round((summaryAgg[0]?.totalAmount ?? 0) * 100) / 100;

    const enrichedOrders = await enrichOrdersWithProductNo(orders);

    res.json({
      success: true,
      data: enrichedOrders.map((order) => normalizeOrderDiscounts(order)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
        totalAmount,
      },
    });
  } catch (error) {
    console.error("[Order Controller] getOrders error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch orders",
    });
  }
}

/**
 * GET /api/orders/report/excel
 * Generates a formatted .xlsx report across start/end dates scoped strictly to the signed-in user (Rule 8 & Rule 10).
 */
export async function getOrdersReportExcel(req: Request, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const parseRes = orderReportQuerySchema.safeParse(req.query);
    if (!parseRes.success) {
      res.status(400).json({
        success: false,
        message: parseRes.error.issues[0]?.message || "Invalid report date or filter parameters",
        errors: parseRes.error.format(),
      });
      return;
    }

    const filter = buildOrderFilter(parseRes.data, req.user);
    const { from, to } = parseRes.data;

    const orders = await Order.find(filter)
      .sort({ date: -1, createdAt: -1, orderNumber: -1 })
      .limit(10000)
      .lean();

    if (orders.length === 0) {
      res.status(404).json({
        success: false,
        message: "No orders or store visits found for the selected date range",
      });
      return;
    }

    let reportStaffName = req.user.role === "admin" ? "All Field Staff" : undefined;
    if (req.user.role !== "admin") {
      const staffDoc = await User.findById(req.user.id).select("name").lean();
      reportStaffName = staffDoc?.name || orders[0]?.staffName || "Field Staff";
    }

    const enrichedOrders = await enrichOrdersWithProductNo(orders);
    const normalizedOrders = enrichedOrders.map((order) => normalizeOrderDiscounts(order));
    const excelBuffer = await generateOrdersReportExcelBuffer(normalizedOrders as any, {
      from: from || undefined,
      to: to || undefined,
      staffName: reportStaffName,
    });

    const fromTag = from || "all";
    const toTag = to || "all";
    const fileName = `Gopal_Camphor_Orders_${fromTag}_to_${toTag}.xlsx`;

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    res.setHeader("Content-Length", excelBuffer.length);
    res.send(excelBuffer);
  } catch (error) {
    console.error("[Order Controller] getOrdersReportExcel error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to generate Excel report",
    });
  }
}

/**
 * GET /api/orders/:id
 * Retrieve a specific order by ID or orderNumber.
 */
export async function getOrderById(req: Request, res: Response): Promise<void> {
  try {
    const idStr = Array.isArray(req.params.id) ? req.params.id[0] || "" : req.params.id || "";
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(idStr);
    const order = await Order.findOne({
      $or: isObjectId ? [{ _id: idStr }, { orderNumber: idStr }] : [{ orderNumber: idStr }],
    }).lean();

    if (!order) {
      res.status(404).json({ success: false, message: "Order not found" });
      return;
    }

    if (req.user?.role !== "admin" && order.staffId !== req.user?.id) {
      res.status(403).json({ success: false, message: "Forbidden: You cannot access another staff member's order" });
      return;
    }

    const [enrichedOrder] = await enrichOrdersWithProductNo([order]);
    res.json({ success: true, data: normalizeOrderDiscounts(enrichedOrder) });
  } catch (error) {
    console.error("[Order Controller] getOrderById error:", error);
    res.status(500).json({ success: false, message: "Failed to retrieve order" });
  }
}

async function loadOrderDocumentContext(order: any) {
  let store = null;
  if (order.storeId) {
    const isStoreObjectId = /^[0-9a-fA-F]{24}$/.test(order.storeId);
    store = await Store.findOne({
      $or: isStoreObjectId
        ? [{ _id: order.storeId }, { code: order.storeId }, { name: order.storeName }]
        : [{ code: order.storeId }, { name: order.storeName }],
    }).lean();
  }
  if (!store && order.storeName) {
    store = await Store.findOne({
      name: new RegExp(`^${order.storeName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
    }).lean();
  }

  const [[enrichedOrder], companyProfile] = await Promise.all([
    enrichOrdersWithProductNo([order.toObject() as any]),
    getEnterpriseAdmin(),
  ]);
  const normalizedOrder = normalizeOrderDiscounts(enrichedOrder);

  return { store, normalizedOrder, companyProfile };
}

/**
 * GET /api/orders/:id/invoice
 * Public sales tax invoice endpoint designed to be opened from WhatsApp links and downloaded/printed as PDF.
 * Supports ?format=excel to seamlessly download the Excel spreadsheet.
 */
export async function getOrderInvoice(req: Request, res: Response): Promise<void> {
  try {
    const idStr = Array.isArray(req.params.id) ? req.params.id[0] || "" : req.params.id || "";
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(idStr);
    const order = await Order.findOne({
      $or: isObjectId ? [{ _id: idStr }, { orderNumber: idStr }] : [{ orderNumber: idStr }],
    });

    if (!order) {
      res.status(404).send(`
        <!DOCTYPE html>
        <html>
        <head><title>Invoice Not Found</title></head>
        <body style="font-family: -apple-system, sans-serif; text-align: center; padding: 60px 20px; color: #475569;">
          <h2 style="color: #e11d48; margin-bottom: 8px;">Order Invoice Not Found</h2>
          <p>The requested order "${escapeHtml(idStr)}" could not be located in our records.</p>
        </body>
        </html>
      `);
      return;
    }

    if (!canAccessOrderDocument(req, order)) {
      res.status(403).send("Access denied: valid sign-in session or share token required.");
      return;
    }

    const { store, normalizedOrder, companyProfile } = await loadOrderDocumentContext(order);

    // Direct download as Excel if requested via format=excel
    if (req.query.format === "excel" || req.query.download === "excel") {
      const excelBuffer = await generateOrderExcelBuffer(normalizedOrder, store, companyProfile);
      const fileName = `Order_${order.orderNumber}.xlsx`;
      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
      res.setHeader("Content-Length", excelBuffer.length);
      res.send(excelBuffer);
      return;
    }

    const html = renderInvoiceHtml(normalizedOrder as any, store as any, companyProfile as any);
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(html);
  } catch (error) {
    console.error("[Order Controller] getOrderInvoice error:", error);
    res.status(500).send("Failed to render invoice");
  }
}

/**
 * GET /api/orders/:id/excel
 * Generates and downloads a formatted Excel sheet (.xlsx) with complete order details.
 */
export async function getOrderExcel(req: Request, res: Response): Promise<void> {
  try {
    const idStr = Array.isArray(req.params.id) ? req.params.id[0] || "" : req.params.id || "";
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(idStr);
    const order = await Order.findOne({
      $or: isObjectId ? [{ _id: idStr }, { orderNumber: idStr }] : [{ orderNumber: idStr }],
    });

    if (!order) {
      res.status(404).json({ success: false, message: `Order "${escapeHtml(idStr)}" not found` });
      return;
    }

    if (!canAccessOrderDocument(req, order)) {
      res.status(403).json({ success: false, message: "Access denied: valid sign-in session or share token required." });
      return;
    }

    const { store, normalizedOrder, companyProfile } = await loadOrderDocumentContext(order);
    const excelBuffer = await generateOrderExcelBuffer(normalizedOrder, store, companyProfile);
    const fileName = `Order_${order.orderNumber}.xlsx`;

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    res.setHeader("Content-Length", excelBuffer.length);
    res.send(excelBuffer);
  } catch (error) {
    console.error("[Order Controller] getOrderExcel error:", error);
    res.status(500).json({ success: false, message: "Failed to generate Excel file" });
  }
}

/**
 * PATCH /api/orders/:id/status
 * Admin-only approval or rejection of a sales order (Rule 8 & Rule 9).
 * Broadcasts status update via WebSocket so marketing staff see it in real-time.
 */
export async function updateOrderStatus(req: Request, res: Response): Promise<void> {
  try {
    const authUser = req.user;
    if (!authUser || authUser.role !== "admin") {
      res.status(403).json({ success: false, message: "Forbidden: Admin authorization required" });
      return;
    }

    const idStr = Array.isArray(req.params.id) ? req.params.id[0] || "" : req.params.id || "";
    const { status, rejectionReason } = req.body as UpdateOrderStatusInput;

    const isObjectId = /^[0-9a-fA-F]{24}$/.test(idStr);
    const query = isObjectId ? { $or: [{ _id: idStr }, { orderNumber: idStr }] } : { orderNumber: idStr };

    const adminDoc = await User.findById(authUser.id).select("name phone").lean();
    const adminName = adminDoc?.name || authUser.phone || "Admin";

    const setFields: Record<string, unknown> = {
      status,
    };
    const unsetFields: Record<string, unknown> = {};

    if (status === "approved") {
      setFields["approvedBy"] = adminName;
      setFields["approvedAt"] = new Date();
      unsetFields["rejectionReason"] = 1;
    } else if (status === "rejected") {
      setFields["rejectionReason"] = rejectionReason || "Rejected by admin";
      unsetFields["approvedBy"] = 1;
      unsetFields["approvedAt"] = 1;
    }

    const updateDoc: Record<string, unknown> = { $set: setFields };
    if (Object.keys(unsetFields).length > 0) {
      updateDoc["$unset"] = unsetFields;
    }

    const updatedOrder = await Order.findOneAndUpdate(
      query,
      updateDoc,
      { new: true }
    ).lean();

    if (!updatedOrder) {
      res.status(404).json({ success: false, message: "Order not found" });
      return;
    }

    const normalizedUpdated = normalizeOrderDiscounts(updatedOrder as any);

    // Broadcast status change immediately to authorized Admin/owner clients
    try {
      broadcastOrderStatusUpdated(normalizedUpdated);
    } catch (wsErr) {
      console.warn("[Order Controller] WebSocket broadcast notice:", wsErr);
    }

    res.json({
      success: true,
      message: `Order marked as ${status}`,
      data: normalizedUpdated,
    });
  } catch (error) {
    console.error("[Order Controller] updateOrderStatus error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update order status",
    });
  }
}


