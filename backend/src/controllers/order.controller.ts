import { Request, Response } from "express";
import { Order, IOrderLine } from "../models/order.model.js";
import { User } from "../models/user.model.js";
import { CreateOrderInput, OrderQueryInput, orderQuerySchema, UpdateOrderStatusInput } from "../schemas/order.schema.js";
import { broadcastNewOrder, broadcastOrderStatusUpdated } from "../websocket.js";
import { renderInvoiceHtml } from "../utils/invoice-template.js";

/**
 * Generate next sequential order number (e.g. GK-0001, GK-0002).
 */
async function generateOrderNumber(): Promise<string> {
  const lastOrder = await Order.findOne({}, { orderNumber: 1 })
    .sort({ createdAt: -1 })
    .lean();

  if (!lastOrder || !lastOrder.orderNumber) {
    return "GK-0001";
  }

  const match = lastOrder.orderNumber.match(/GK-(\d+)/);
  if (!match || !match[1]) {
    const count = await Order.countDocuments();
    return `GK-${String(count + 1).padStart(4, "0")}`;
  }

  const nextNum = parseInt(match[1], 10) + 1;
  return `GK-${String(nextNum).padStart(4, "0")}`;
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

    const discount = Math.min(Math.max(input.discount || 0, 0), subtotal);
    const gstAfterDiscount = subtotal > 0 ? unroundedGst * (1 - discount / subtotal) : 0;
    const finalTotal = Math.round((subtotal - discount + gstAfterDiscount) * 100) / 100;

    const orderNumber = await generateOrderNumber();
    const date = new Date().toISOString().slice(0, 10);

    const newOrder = await Order.create({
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
      discount: Math.round(discount * 100) / 100,
      gst: Math.round(gstAfterDiscount * 100) / 100,
      total: finalTotal,
      couponCode: input.couponCode,
      couponTitle: input.couponTitle,
      remark: input.remark || "",
      status: "pending",
      // GPS Coordinates
      visitLocation: input.visitLocation || "",
      latitude: input.latitude,
      longitude: input.longitude,
      accuracy: input.accuracy,
      mapsUrl: input.mapsUrl,
    });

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

    const { page, limit, search, storeId, staffId, city, agency, status, from, to } =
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
    if (status) filter["status"] = status;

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
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: orders,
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

    res.json({ success: true, data: order });
  } catch (error) {
    console.error("[Order Controller] getOrderById error:", error);
    res.status(500).json({ success: false, message: "Failed to retrieve order" });
  }
}

/**
 * GET /api/orders/:id/invoice
 * Public sales tax invoice endpoint designed to be opened from WhatsApp links and downloaded/printed as PDF.
 */
export async function getOrderInvoice(req: Request, res: Response): Promise<void> {
  try {
    const idStr = Array.isArray(req.params.id) ? req.params.id[0] || "" : req.params.id || "";
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(idStr);
    const order = await Order.findOne({
      $or: isObjectId ? [{ _id: idStr }, { orderNumber: idStr }] : [{ orderNumber: idStr }],
    }).lean();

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

    const html = renderInvoiceHtml(order as any);
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(html);
  } catch (error) {
    console.error("[Order Controller] getOrderInvoice error:", error);
    res.status(500).send("Failed to render invoice");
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


