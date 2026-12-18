import { Request, Response } from "express";
import { orderReportQuerySchema } from "../schemas/order.schema.js";
import { buildOrderFilter } from "../utils/order-query.js";
import { fetchDashboardAnalytics } from "../utils/order-analytics.js";

/**
 * GET /api/orders/analytics
 * Admin-only aggregated KPI, trend, city, product, and staff analytics endpoint (Rule 8 & Rule 10).
 */
export async function getOrderDashboardAnalytics(req: Request, res: Response): Promise<void> {
  try {
    if (!req.user || req.user.role !== "admin") {
      res.status(403).json({
        success: false,
        message: "Forbidden: Admin authorization required",
      });
      return;
    }

    const parseRes = orderReportQuerySchema.safeParse(req.query);
    if (!parseRes.success) {
      res.status(400).json({
        success: false,
        message: parseRes.error.issues[0]?.message || "Invalid analytics filter parameters",
        errors: parseRes.error.format(),
      });
      return;
    }

    const filter = buildOrderFilter(parseRes.data, req.user);
    const data = await fetchDashboardAnalytics(filter, {
      from: parseRes.data.from || undefined,
      to: parseRes.data.to || undefined,
    });

    res.json({ success: true, data });
  } catch (error) {
    console.error("[Order Analytics Controller] getOrderDashboardAnalytics error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to load dashboard analytics",
    });
  }
}

