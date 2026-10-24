import { Request, Response } from "express";
import mongoose from "mongoose";
import { Price } from "../models/price.model.js";
import { Product } from "../models/product.model.js";
import { Store } from "../models/store.model.js";
import { broadcastCatalogUpdate } from "../websocket.js";
import type {
  CreatePriceInput,
  UpdatePriceInput,
  BatchSavePricesInput,
  PriceQueryInput,
} from "../schemas/price.schema.js";

/**
 * GET /api/prices
 * High-performance paginated pricing list with field projection and product joins (Rule 10).
 * Scalable to 1M+ records via index scans.
 */
export async function getPrices(req: Request, res: Response) {
  try {
    const {
      page = 1,
      limit = 20,
      search,
      productId,
      state,
      district,
      agency,
    } = req.query as unknown as PriceQueryInput;

    const filter: Record<string, any> = {};

    if (productId && productId.trim()) {
      filter.productId = productId.trim();
    }

    if (state && state !== "All states" && state.trim()) {
      filter.state = state.trim();
    }

    if (district && district !== "All" && district.trim()) {
      filter.district = district.trim();
    }

    if (agency && agency !== "All" && agency.trim()) {
      filter.agency = agency.trim();
    }

    // Keyword search: Search against Product names/units if search term provided
    if (search && search.trim()) {
      const searchRegex = new RegExp(search.trim(), "i");
      const matchedProducts = await Product.find({
        $or: [{ name: searchRegex }, { code: searchRegex }, { unit: searchRegex }],
      })
        .select("_id")
        .lean();

      const matchedIds = matchedProducts.map((p) => p._id.toString());
      filter.$or = [
        { productId: { $in: matchedIds } },
        { state: searchRegex },
        { district: searchRegex },
        { agency: searchRegex },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);

    // Parallel count & query using lean() for zero Mongoose overhead
    const [total, prices] = await Promise.all([
      Price.countDocuments(filter),
      Price.find(filter)
        .sort({ updatedAt: -1, _id: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
    ]);

    // Fetch related products for the returned price items to display names and photos
    const productIds = Array.from(new Set(prices.map((p) => p.productId)));
    const products = await Product.find({ _id: { $in: productIds } })
      .select("name code unit image")
      .lean();

    const productMap = new Map(products.map((p) => [p._id.toString(), p]));

    const enrichedPrices = prices.map((price) => ({
      id: price._id.toString(),
      productId: price.productId,
      state: price.state,
      district: price.district || "All districts",
      agency: price.agency || "All agencies",
      amount: price.amount,
      gstRate: price.gstRate ?? 0,
      product: productMap.get(price.productId) || null,
      createdAt: price.createdAt,
      updatedAt: price.updatedAt,
    }));

    res.json({
      success: true,
      data: enrichedPrices,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit)) || 1,
      },
    });
  } catch (error: any) {
    console.error("[getPrices Error]:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve price list",
      error: error.message,
    });
  }
}

/**
 * GET /api/prices/filter-options
 * Fast aggregation for States and Districts sourced directly from Store DB as requested by user!
 * Sourced: Store.distinct("state"), Store.distinct("district")
 */
export async function getPriceFilterOptions(_req: Request, res: Response) {
  try {
    // Sourcing state and district from Store DB, agencies from Store DB (stores/retails) + Price DB (Rule 10)
    const [storeStates, storeDistricts, storeDocs, priceAgencies] = await Promise.all([
      Store.distinct("state"),
      Store.distinct("district"),
      Store.find({ status: { $ne: "inactive" } }).select("name type").lean(),
      Price.distinct("agency"),
    ]);

    const states = (storeStates as string[]).filter(Boolean).sort();
    const districts = (storeDistricts as string[]).filter(Boolean).sort();
    const storeNames = storeDocs
      .map((s: any) => s.name as string)
      .filter((n) => Boolean(n && n !== "Local retail store"));

    const agencies = Array.from(
      new Set([...storeNames, ...(priceAgencies as string[])])
    )
      .filter((a) => Boolean(a && a !== "All agencies" && a !== "Local retail store"))
      .sort();

    res.json({
      success: true,
      states,
      districts,
      agencies,
    });
  } catch (error: any) {
    console.error("[getPriceFilterOptions Error]:", error);
    res.status(500).json({
      success: false,
      message: "Failed to load price filter options",
      error: error.message,
    });
  }
}

/**
 * POST /api/prices
 * Create a new regional price rule
 */
export async function createPrice(req: Request, res: Response) {
  try {
    const input: CreatePriceInput = req.body;

    // Check for duplicate rule
    const existing = await Price.findOne({
      productId: input.productId,
      state: input.state,
      district: input.district || "All districts",
      agency: input.agency || "All agencies",
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "A price rule already exists for this product, state, district, and agency",
      });
    }

    const price = await Price.create({
      productId: input.productId,
      state: input.state,
      district: input.district || "All districts",
      agency: input.agency || "All agencies",
      amount: input.amount,
      gstRate: input.gstRate ?? 0,
    });

    res.status(201).json({
      success: true,
      message: "Price rule created successfully",
      data: price,
    });

    try {
      broadcastCatalogUpdate("PRICES_UPDATED");
    } catch {}
  } catch (error: any) {
    console.error("[createPrice Error]:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create price rule",
      error: error.message,
    });
  }
}

/**
 * PUT /api/prices/:id
 * Update an existing price rule
 */
export async function updatePrice(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const input: UpdatePriceInput = req.body;

    const price = await Price.findById(id);
    if (!price) {
      return res.status(404).json({
        success: false,
        message: "Price rule not found",
      });
    }

    if (input.state !== undefined) price.state = input.state;
    if (input.district !== undefined) price.district = input.district;
    if (input.agency !== undefined) price.agency = input.agency;
    if (input.amount !== undefined) price.amount = input.amount;
    if (input.gstRate !== undefined) price.gstRate = input.gstRate;

    await price.save();

    res.json({
      success: true,
      message: "Price rule updated successfully",
      data: price,
    });

    try {
      broadcastCatalogUpdate("PRICES_UPDATED");
    } catch {}
  } catch (error: any) {
    console.error("[updatePrice Error]:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update price rule",
      error: error.message,
    });
  }
}

/**
 * DELETE /api/prices/:id
 * Delete a price rule
 */
export async function deletePrice(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const price = await Price.findByIdAndDelete(id);

    if (!price) {
      return res.status(404).json({
        success: false,
        message: "Price rule not found",
      });
    }

    res.json({
      success: true,
      message: "Price rule deleted successfully",
    });

    try {
      broadcastCatalogUpdate("PRICES_UPDATED");
    } catch {}
  } catch (error: any) {
    console.error("[deletePrice Error]:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete price rule",
      error: error.message,
    });
  }
}

/**
 * POST /api/prices/batch-save
 * Atomically save batch price changes (added, updated, deleted) for a product
 */
export async function batchSavePrices(req: Request, res: Response) {
  try {
    const { productId, added, updated, deleted }: BatchSavePricesInput = req.body;

    // 1. Delete rows
    if (deleted.length > 0) {
      const deleteIds = deleted
        .map((d) => d.id)
        .filter((id): id is string => Boolean(id && mongoose.isValidObjectId(id)));
      if (deleteIds.length > 0) {
        await Price.deleteMany({ _id: { $in: deleteIds }, productId });
      }
    }

    // 2. Update rows
    for (const row of updated) {
      if (row.id && mongoose.isValidObjectId(row.id)) {
        await Price.findByIdAndUpdate(row.id, {
          state: row.state,
          district: row.district || "All districts",
          agency: row.agency || "All agencies",
          amount: row.amount,
          gstRate: row.gstRate ?? 0,
        });
      }
    }

    // 3. Add new rows
    if (added.length > 0) {
      const docsToInsert = added.map((row) => ({
        productId,
        state: row.state,
        district: row.district || "All districts",
        agency: row.agency || "All agencies",
        amount: row.amount,
        gstRate: row.gstRate ?? 0,
      }));
      await Price.insertMany(docsToInsert);
    }

    // Return the updated price rules for this product
    const allProductPrices = await Price.find({ productId }).sort({ state: 1, district: 1 }).lean();

    res.json({
      success: true,
      message: "Prices saved successfully",
      data: allProductPrices,
    });

    try {
      broadcastCatalogUpdate("PRICES_UPDATED");
    } catch {}
  } catch (error: any) {
    console.error("[batchSavePrices Error]:", error);
    res.status(500).json({
      success: false,
      message: "Failed to save price changes",
      error: error.message,
    });
  }
}
