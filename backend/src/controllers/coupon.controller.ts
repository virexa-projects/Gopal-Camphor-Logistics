import { Request, Response } from "express";
import mongoose from "mongoose";
import { Coupon, ICoupon } from "../models/coupon.model.js";
import { broadcastCatalogUpdate } from "../websocket.js";
import { getTodayIstIso, round2 } from "../utils/order-pricing.js";
import { apiReadCache } from "../utils/read-cache.js";
import {
  CreateCouponInput,
  UpdateCouponInput,
  ValidateCouponInput,
  CouponQueryInput,
  couponQuerySchema,
} from "../schemas/coupon.schema.js";

/**
 * GET /api/coupons
 * List offers and coupons with high-performance indexing, search, and pagination (Rule 10).
 * Accessible to authenticated users (admin & marketing staff).
 */
export async function getCoupons(req: Request, res: Response): Promise<void> {
  try {
    const parseResult = couponQuerySchema.safeParse(req.query);
    if (!parseResult.success) {
      res.status(400).json({
        success: false,
        message: "Invalid query parameters",
        errors: parseResult.error.format(),
      });
      return;
    }

    const { page, limit, active, type, agency, search } = parseResult.data as CouponQueryInput & { type?: string };
    const filter: Record<string, unknown> = {};

    if (active === "true") {
      filter.active = true;
    } else if (active === "false") {
      filter.active = false;
    }

    if (type && type !== "all") {
      filter.type = type;
    }

    const andConditions: Record<string, unknown>[] = [];

    if (agency && agency !== "All agencies" && agency !== "All") {
      if (agency.toLowerCase() === "universal") {
        filter.agencies = { $size: 0 };
      } else {
        andConditions.push({ $or: [{ agencies: { $size: 0 } }, { agencies: agency }] });
      }
    }

    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const searchRegex = new RegExp(escaped, "i");
      andConditions.push({ $or: [{ code: searchRegex }, { title: searchRegex }] });
    }

    if (andConditions.length > 0) {
      filter.$and = andConditions;
    }

    const skip = (page - 1) * limit;
    const loadCouponsPayload = async () => {
      const [coupons, total] = await Promise.all([
        Coupon.find(filter)
          .select("code title minOrder maxOrder type value maxDiscount validFrom validTill agencies active createdAt updatedAt")
          .sort({ minOrder: 1, createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        Coupon.countDocuments(filter),
      ]);

      return {
        success: true,
        data: coupons.map((c: any) => ({
          id: c._id.toString(),
          code: c.code,
          title: c.title,
          minOrder: c.minOrder,
          maxOrder: c.maxOrder,
          type: c.type,
          value: c.value,
          maxDiscount: c.maxDiscount,
          validFrom: c.validFrom,
          validTill: c.validTill,
          agencies: c.agencies || [],
          active: c.active,
          createdAt: c.createdAt,
          updatedAt: c.updatedAt,
        })),
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit) || 1,
        },
      };
    };

    const payload = search
      ? await loadCouponsPayload()
      : await apiReadCache.getOrLoad(
          `coupons:list:${active || ""}:${type || ""}:${agency || ""}:${page}:${limit}`,
          60_000,
          loadCouponsPayload
        );

    res.json(payload);
  } catch (error) {
    console.error("[Coupon Controller] getCoupons error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve coupons",
    });
  }
}

/**
 * GET /api/coupons/:id
 * Retrieve a single coupon by ID or code.
 */
export async function getCouponById(req: Request, res: Response): Promise<void> {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] || "" : req.params.id || "";
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(id);
    const query = isObjectId ? { $or: [{ _id: id }, { code: id.toUpperCase() }] } : { code: id.toUpperCase() };

    const coupon = (await Coupon.findOne(query).lean()) as (ICoupon & { _id: any }) | null;
    if (!coupon) {
      res.status(404).json({ success: false, message: "Coupon not found" });
      return;
    }

    res.json({
      success: true,
      data: {
        id: (coupon as any)._id.toString(),
        code: coupon.code,
        title: coupon.title,
        minOrder: coupon.minOrder,
        maxOrder: coupon.maxOrder,
        type: coupon.type,
        value: coupon.value,
        maxDiscount: coupon.maxDiscount,
        validFrom: coupon.validFrom,
        validTill: coupon.validTill,
        agencies: coupon.agencies || [],
        active: coupon.active,
        createdAt: coupon.createdAt,
        updatedAt: coupon.updatedAt,
      },
    });
  } catch (error) {
    console.error("[Coupon Controller] getCouponById error:", error);
    res.status(500).json({ success: false, message: "Failed to retrieve coupon" });
  }
}

/**
 * POST /api/coupons
 * Admin-only generation of a new offer/coupon code (Rule 8).
 */
export async function createCoupon(req: Request, res: Response): Promise<void> {
  try {
    const authUser = req.user;
    if (!authUser || authUser.role !== "admin") {
      res.status(403).json({ success: false, message: "Forbidden: Admin authorization required" });
      return;
    }

    const input = req.body as CreateCouponInput;
    const existing = await Coupon.findOne({ code: input.code }).lean();
    if (existing) {
      res.status(409).json({
        success: false,
        message: `Coupon code '${input.code}' already exists. Please choose a different code.`,
      });
      return;
    }

    const created = await Coupon.create(input);

    res.status(201).json({
      success: true,
      message: `Coupon '${input.code}' created successfully`,
      data: {
        id: created._id.toString(),
        code: created.code,
        title: created.title,
        minOrder: created.minOrder,
        maxOrder: created.maxOrder,
        type: created.type,
        value: created.value,
        maxDiscount: created.maxDiscount,
        validFrom: created.validFrom,
        validTill: created.validTill,
        agencies: created.agencies || [],
        active: created.active,
        createdAt: created.createdAt,
      },
    });

    try {
      broadcastCatalogUpdate("OFFERS_UPDATED");
    } catch {}
  } catch (error: any) {
    console.error("[Coupon Controller] createCoupon error:", error);
    if (error.code === 11000) {
      res.status(409).json({
        success: false,
        message: "A coupon with this code already exists.",
      });
      return;
    }
    res.status(500).json({
      success: false,
      message: "Failed to create coupon",
    });
  }
}

/**
 * PUT /api/coupons/:id
 * Admin-only update of an existing offer/coupon (Rule 8).
 */
export async function updateCoupon(req: Request, res: Response): Promise<void> {
  try {
    const authUser = req.user;
    if (!authUser || authUser.role !== "admin") {
      res.status(403).json({ success: false, message: "Forbidden: Admin authorization required" });
      return;
    }

    const id = Array.isArray(req.params.id) ? req.params.id[0] || "" : req.params.id || "";
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid coupon ID" });
      return;
    }
    const input = req.body as UpdateCouponInput;

    if (input.code) {
      const existingWithCode = await Coupon.findOne({
        code: input.code,
        _id: { $ne: id },
      }).lean();
      if (existingWithCode) {
        res.status(409).json({
          success: false,
          message: `Coupon code '${input.code}' is already used by another offer.`,
        });
        return;
      }
    }

    const updated = (await Coupon.findByIdAndUpdate(
      id,
      { $set: input },
      { new: true, runValidators: true }
    ).lean()) as (ICoupon & { _id: any }) | null;
    if (!updated) {
      res.status(404).json({ success: false, message: "Coupon not found" });
      return;
    }

    res.json({
      success: true,
      message: `Coupon '${updated.code}' updated successfully`,
      data: {
        id: (updated as any)._id.toString(),
        code: updated.code,
        title: updated.title,
        minOrder: updated.minOrder,
        maxOrder: updated.maxOrder,
        type: updated.type,
        value: updated.value,
        maxDiscount: updated.maxDiscount,
        validFrom: updated.validFrom,
        validTill: updated.validTill,
        agencies: updated.agencies || [],
        active: updated.active,
        updatedAt: updated.updatedAt,
      },
    });

    try {
      broadcastCatalogUpdate("OFFERS_UPDATED");
    } catch {}
  } catch (error) {
    console.error("[Coupon Controller] updateCoupon error:", error);
    res.status(500).json({ success: false, message: "Failed to update coupon" });
  }
}

/**
 * DELETE /api/coupons/:id
 * Admin-only removal of an offer/coupon (Rule 8).
 */
export async function deleteCoupon(req: Request, res: Response): Promise<void> {
  try {
    const authUser = req.user;
    if (!authUser || authUser.role !== "admin") {
      res.status(403).json({ success: false, message: "Forbidden: Admin authorization required" });
      return;
    }

    const id = Array.isArray(req.params.id) ? req.params.id[0] || "" : req.params.id || "";
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid coupon ID" });
      return;
    }
    const deleted = (await Coupon.findByIdAndDelete(id).lean()) as (ICoupon & { _id: any }) | null;
    if (!deleted) {
      res.status(404).json({ success: false, message: "Coupon not found" });
      return;
    }

    res.json({
      success: true,
      message: `Coupon '${deleted.code}' deleted successfully`,
    });

    try {
      broadcastCatalogUpdate("OFFERS_UPDATED");
    } catch {}
  } catch (error) {
    console.error("[Coupon Controller] deleteCoupon error:", error);
    res.status(500).json({ success: false, message: "Failed to delete coupon" });
  }
}

/**
 * POST /api/coupons/validate
 * Validates a coupon for marketing staff when placing an order and computes exact discount.
 */
export async function validateCoupon(req: Request, res: Response): Promise<void> {
  try {
    const { code, subtotal, agency } = req.body as ValidateCouponInput;

    const coupon = (await Coupon.findOne({ code: code.toUpperCase() }).lean()) as (ICoupon & { _id: any }) | null;
    if (!coupon) {
      res.status(404).json({
        success: false,
        message: `Coupon '${code}' is invalid or does not exist.`,
      });
      return;
    }

    if (!coupon.active) {
      res.status(400).json({
        success: false,
        message: `Coupon '${coupon.code}' is currently inactive.`,
      });
      return;
    }

    const todayIso = getTodayIstIso();
    if (coupon.validFrom && todayIso < coupon.validFrom) {
      res.status(400).json({
        success: false,
        message: `Coupon '${coupon.code}' is only valid starting ${coupon.validFrom}.`,
      });
      return;
    }

    if (coupon.validTill && todayIso > coupon.validTill) {
      res.status(400).json({
        success: false,
        message: `Coupon '${coupon.code}' expired on ${coupon.validTill}.`,
      });
      return;
    }

    if (subtotal < coupon.minOrder) {
      res.status(400).json({
        success: false,
        message: `Order subtotal ₹${subtotal.toLocaleString("en-IN")} is below minimum required ₹${coupon.minOrder.toLocaleString("en-IN")}.`,
      });
      return;
    }

    if (coupon.maxOrder != null && subtotal > coupon.maxOrder) {
      res.status(400).json({
        success: false,
        message: `Order subtotal ₹${subtotal.toLocaleString("en-IN")} exceeds maximum eligible ₹${coupon.maxOrder.toLocaleString("en-IN")} for this coupon.`,
      });
      return;
    }

    if (coupon.agencies?.length > 0 && (!agency || !coupon.agencies.includes(agency))) {
      res.status(400).json({
        success: false,
        message: `Coupon '${coupon.code}' is not applicable for this agency.`,
      });
      return;
    }

    // Compute discount (matches server createOrder rounding and honors maxDiscount === 0)
    let discount = 0;
    if (coupon.type === "percent") {
      const raw = (subtotal * coupon.value) / 100;
      discount = coupon.maxDiscount != null ? Math.min(raw, coupon.maxDiscount) : raw;
    } else {
      discount = coupon.value;
    }
    discount = round2(Math.max(0, Math.min(discount, subtotal)));

    res.json({
      success: true,
      message: `Coupon '${coupon.code}' applied successfully!`,
      data: {
        code: coupon.code,
        title: coupon.title,
        discount,
        subtotal,
        discountedSubtotal: Math.max(0, round2(subtotal - discount)),
        coupon: {
          id: (coupon as any)._id.toString(),
          code: coupon.code,
          title: coupon.title,
          type: coupon.type,
          value: coupon.value,
          minOrder: coupon.minOrder,
          maxOrder: coupon.maxOrder,
          maxDiscount: coupon.maxDiscount,
        },
      },
    });
  } catch (error) {
    console.error("[Coupon Controller] validateCoupon error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to validate coupon",
    });
  }
}
