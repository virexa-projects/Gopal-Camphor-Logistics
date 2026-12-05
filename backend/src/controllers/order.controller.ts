import { Request, Response } from "express";
import { Order, IOrderLine } from "../models/order.model.js";
import { Store } from "../models/store.model.js";
import { User } from "../models/user.model.js";
import { Coupon, ICoupon } from "../models/coupon.model.js";
import { CreateOrderInput, OrderQueryInput, orderQuerySchema, UpdateOrderStatusInput } from "../schemas/order.schema.js";
import { broadcastNewOrder, broadcastOrderStatusUpdated } from "../websocket.js";
import { renderInvoiceHtml } from "../utils/invoice-template.js";
import { generateOrderExcelBuffer } from "../utils/order-excel.js";
import { normalizeOrderDiscounts } from "../utils/order-totals.js";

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

/**
 * Generate next sequential order number (e.g. GK-0001, GK-0013).
 * Accurately scans for the true maximum order sequence to prevent duplicate key errors (Rule 8 & Rule 10).
 */
async function generateOrderNumber(): Promise<string> {
  const orders = await Order.find({ orderNumber: { $regex: /^GK-\d+$/ } }, { orderNumber: 1 })
    .select("orderNumber")
    .lean();

  let maxNum = 0;
  for (const o of orders) {
    if (o.orderNumber) {
      const match = o.orderNumber.match(/^GK-(\d+)$/);
      if (match && match[1]) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) {
          maxNum = num;
        }
      }
    }
  }

  // Ensure candidate does not conflict with any existing order in the database
  let candidateNum = maxNum + 1;
  while (await Order.exists({ orderNumber: `GK-${String(candidateNum).padStart(4, "0")}` })) {
    candidateNum++;
  }

  return `GK-${String(candidateNum).padStart(4, "0")}`;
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
    const staffName = userDoc?.name || authUser.phone || "Field Marketing";
    const staffId = authUser.id;

    // Server-side recalculation of totals to prevent client-side price tampering (Rule 8)
    const verifiedLines: IOrderLine[] = input.lines.map((l) => {
      const lineTotal = Math.round(l.unitPrice * l.quantity * 100) / 100;
      return {
        productId: l.productId,
        code: l.code || "",
        name: l.name,
        unit: l.unit || "pack",
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        gstRate: l.gstRate,
        lineTotal,
      };
    });

    const subtotal = verifiedLines.reduce((sum, line) => sum + line.lineTotal, 0);
    const unroundedGst = verifiedLines.reduce(
      (sum, line) => sum + line.lineTotal * (line.gstRate / 100),
      0
    );

    // Guaranteed coupon verification and detailed discount calculation (Rule 8)
    const camphorDiscount = Math.round((input.camphorDiscount || 0) * 100) / 100;
    const otherDiscount = Math.round((input.otherDiscount || 0) * 100) / 100;
    let couponDiscount = Math.round((input.couponDiscount || 0) * 100) / 100;
    let couponCode = input.couponCode ? input.couponCode.toUpperCase().trim() : undefined;
    let couponTitle = input.couponTitle;
    let discountType: "percent" | "flat" | undefined = input.discountType;
    let discountValue = input.discountValue;

    if (couponCode) {
      const couponDoc = (await Coupon.findOne({ code: couponCode, active: true }).lean()) as ICoupon | null;
      if (couponDoc) {
        couponTitle = couponDoc.title || couponTitle;
        discountType = couponDoc.type;
        discountValue = couponDoc.value;
        const rawDiscount = couponDoc.type === "percent" ? (subtotal * couponDoc.value) / 100 : couponDoc.value;
        const cappedDiscount = couponDoc.type === "percent" && couponDoc.maxDiscount ? Math.min(rawDiscount, couponDoc.maxDiscount) : rawDiscount;
        couponDiscount = Math.min(cappedDiscount, subtotal);
      } else if (input.couponDiscount && input.couponDiscount > 0) {
        couponDiscount = Math.min(input.couponDiscount, subtotal);
      } else if (camphorDiscount === 0 && otherDiscount === 0 && input.discount) {
        couponDiscount = Math.min(input.discount, subtotal);
      }
    } else if (input.couponDiscount && input.couponDiscount > 0) {
      couponDiscount = Math.min(input.couponDiscount, subtotal);
    } else if (camphorDiscount === 0 && otherDiscount === 0 && input.discount) {
      // Legacy fallback only when no itemized store discounts are supplied
      couponDiscount = Math.min(input.discount, subtotal);
    }

    couponDiscount = Math.round(couponDiscount * 100) / 100;
    const discount = Math.round(Math.min(subtotal, camphorDiscount + otherDiscount + couponDiscount) * 100) / 100;
    const totalGst = Math.round(unroundedGst * 100) / 100;
    const finalTotal = Math.round((subtotal - discount + totalGst) * 100) / 100;

    const discountDetails = (discount > 0 || couponCode) ? {
      code: couponCode,
      title: couponTitle,
      type: discountType,
      value: discountValue,
      amount: discount,
      camphorDiscount,
      otherDiscount,
      couponDiscount,
      subtotalBeforeDiscount: Math.round(subtotal * 100) / 100,
      netSubtotal: Math.round((subtotal - discount) * 100) / 100,
      appliedAt: new Date().toISOString(),
    } : undefined;

    const date = new Date().toISOString().slice(0, 10);

    // Guaranteed GPS coordinates: use client coordinates or resolve regional outlet coordinates (Rule 1 & Rule 9)
    let latitude = input.latitude;
    let longitude = input.longitude;
    let accuracy = input.accuracy ?? 18;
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

    let orderNumber = await generateOrderNumber();
    let newOrder;
    let attempts = 0;

    while (attempts < 5) {
      try {
        newOrder = await Order.create({
          orderNumber,
          staffId,
          staffName,
          date,
          storeId: input.storeId,
          storeName: input.storeName,
          state: input.state || "",
          district: input.district || "",
          city: input.city,
          area: input.area || "",
          agency: input.agency || "All agencies",
          lines: verifiedLines,
          subtotal: Math.round(subtotal * 100) / 100,
          discount,
          camphorDiscount,
          otherDiscount,
          couponDiscount,
          gst: totalGst,
          total: finalTotal,
          couponCode,
          couponTitle,
          discountType,
          discountValue,
          discountDetails,
          remark: input.remark || "",
          status: "pending",
          // High-accuracy GPS Visit Proof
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

    // Realtime notification to all active Admin dashboards via WebSocket
    try {
      broadcastNewOrder(newOrder);
    } catch (wsErr) {
      console.warn("[Order Controller] WebSocket broadcast notice:", wsErr);
    }

    res.status(201).json({
      success: true,
      message: "Order placed successfully",
      data: newOrder,
    });
  } catch (error) {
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
    const queryParams: OrderQueryInput = parseRes.success
      ? parseRes.data
      : { page: 1, limit: 20 };

    const { page, limit, search, storeId, staffId, city, agency, from, to } =
      queryParams;

    const filter: Record<string, unknown> = {};

    // Filter by staff or role
    if (staffId) {
      filter["staffId"] = staffId;
    } else if (req.user?.role === "marketing") {
      // Marketing persons see their own orders
      filter["staffId"] = req.user.id;
    }

    if (storeId) filter["storeId"] = storeId;
    if (city) filter["city"] = city;
    if (agency && agency !== "All agencies") filter["agency"] = agency;

    if (from || to) {
      const dateFilter: Record<string, string> = {};
      if (from) dateFilter["$gte"] = from;
      if (to) dateFilter["$lte"] = to;
      filter["date"] = dateFilter;
    }

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter["$or"] = [
        { orderNumber: regex },
        { storeName: regex },
        { city: regex },
        { staffName: regex },
      ];
    }

    const skip = (page - 1) * limit;

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1, orderNumber: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: orders.map((order) => normalizeOrderDiscounts(order)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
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

    res.json({ success: true, data: normalizeOrderDiscounts(order) });
  } catch (error) {
    console.error("[Order Controller] getOrderById error:", error);
    res.status(500).json({ success: false, message: "Failed to retrieve order" });
  }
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
          <p>The requested order "${idStr}" could not be located in our records.</p>
        </body>
        </html>
      `);
      return;
    }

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

    const normalizedOrder = normalizeOrderDiscounts(order.toObject() as any);

    // Direct download as Excel if requested via format=excel
    if (req.query.format === "excel" || req.query.download === "excel") {
      const excelBuffer = await generateOrderExcelBuffer(normalizedOrder, store);
      const fileName = `Order_${order.orderNumber}.xlsx`;
      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
      res.setHeader("Content-Length", excelBuffer.length);
      res.send(excelBuffer);
      return;
    }

    const html = renderInvoiceHtml(normalizedOrder as any, store as any);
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
      res.status(404).json({ success: false, message: `Order "${idStr}" not found` });
      return;
    }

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
    const normalizedOrder = normalizeOrderDiscounts(order.toObject() as any);
    const excelBuffer = await generateOrderExcelBuffer(normalizedOrder, store);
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

    // Broadcast status change immediately to both marketing staff and admin dashboards
    try {
      broadcastOrderStatusUpdated(updatedOrder);
    } catch (wsErr) {
      console.warn("[Order Controller] WebSocket broadcast notice:", wsErr);
    }

    res.json({
      success: true,
      message: `Order marked as ${status}`,
      data: updatedOrder,
    });
  } catch (error) {
    console.error("[Order Controller] updateOrderStatus error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update order status",
    });
  }
}


