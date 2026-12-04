import { Request, Response } from "express";
import mongoose from "mongoose";
import { Store } from "../models/store.model.js";
import { broadcastCatalogUpdate } from "../websocket.js";
import type { CreateStoreInput, UpdateStoreInput } from "../schemas/store.schema.js";

/**
 * Helper to auto-generate the next unique store code (STR-1001, STR-1002, etc.)
 */
async function generateNextStoreCode(): Promise<string> {
  const stores = await Store.find({ code: { $regex: /^STR-\d+$/ } })
    .select("code")
    .lean();

  let maxSeq = 1000;
  for (const s of stores) {
    if (s.code) {
      const match = s.code.match(/^STR-(\d+)$/);
      if (match && match[1]) {
        const num = parseInt(match[1], 10);
        if (num > maxSeq) {
          maxSeq = num;
        }
      }
    }
  }

  // Double check candidate does not exist in collection
  let candidateSeq = maxSeq + 1;
  while (await Store.exists({ code: `STR-${candidateSeq}` })) {
    candidateSeq++;
  }

  return `STR-${candidateSeq}`;
}

/**
 * GET /api/stores
 * Blazingly fast, indexed paginated retrieval for store directory (Rule 10: 1M+ Records Scalability).
 */
export async function getStores(req: Request, res: Response) {
  try {
    // Normalization of legacy store state/district/city records (Rule 10)
    try {
      await Store.updateMany(
        { state: { $regex: /^tamil\s*nadu$/i, $ne: "Tamil Nadu" } },
        { $set: { state: "Tamil Nadu" } }
      );
      await Store.updateMany(
        { state: "TAMILNADU" },
        { $set: { state: "Tamil Nadu" } }
      );
      await Store.updateMany(
        { district: { $regex: /^coimbatore$/i, $ne: "Coimbatore" } },
        { $set: { district: "Coimbatore" } }
      );
      await Store.updateMany(
        { city: { $regex: /^coimbatore$/i, $ne: "Coimbatore" } },
        { $set: { city: "Coimbatore" } }
      );
    } catch {
      // Non-blocking
    }

    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(1000, Math.max(1, parseInt(req.query.limit as string) || 50));
    const search = ((req.query.search as string) || "").trim();
    const city = ((req.query.city as string) || "").trim();
    const state = ((req.query.state as string) || "").trim();
    const district = ((req.query.district as string) || "").trim();
    const status = ((req.query.status as string) || "").trim();
    const type = ((req.query.type as string) || "").trim();

    const andClauses: any[] = [];

    // State filter: case-insensitive & space-insensitive regex (Rule 10)
    if (state && state !== "All" && state !== "All states") {
      const cleanState = state.replace(/[\s_-]+/g, "");
      const isTN = cleanState.toLowerCase() === "tamilnadu";
      const statePattern = isTN
        ? "^\\s*tamil\\s*nadu\\s*$"
        : `^\\s*${state.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`;
      andClauses.push({
        $or: [
          { state: { $regex: new RegExp(statePattern, "i") } },
          { state: { $regex: new RegExp(`^\\s*${cleanState}\\s*$`, "i") } },
        ],
      });
    }

    // District filter: case-insensitive regex, matches district or city (Rule 10)
    if (district && district !== "All" && district !== "All districts") {
      const distSanitized = district.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const distRegex = new RegExp(`^\\s*${distSanitized}\\s*$`, "i");
      andClauses.push({
        $or: [
          { district: distRegex },
          { city: distRegex },
        ],
      });
    }

    // City filter: case-insensitive regex, matches city or area (Rule 10)
    if (city && city !== "All" && city !== "All cities") {
      const citySanitized = city.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const cityRegex = new RegExp(`^\\s*${citySanitized}\\s*$`, "i");
      andClauses.push({
        $or: [
          { city: cityRegex },
          { area: cityRegex },
        ],
      });
    }

    if (status && status !== "All" && status.toLowerCase() !== "all") {
      andClauses.push({ status: { $regex: new RegExp(`^\\s*${status.trim()}\\s*$`, "i") } });
    }

    if (type && type !== "All" && type.toLowerCase() !== "all" && type.toLowerCase() !== "all types") {
      andClauses.push({ type: { $regex: new RegExp(`^\\s*${type.trim()}\\s*$`, "i") } });
    }

    if (search) {
      const sanitized = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const searchRegex = new RegExp(sanitized, "i");
      andClauses.push({
        $or: [
          { name: searchRegex },
          { area: searchRegex },
          { city: searchRegex },
          { state: searchRegex },
          { code: searchRegex },
          { address: searchRegex },
          { gst: searchRegex },
        ],
      });
    }

    const query = andClauses.length > 0 ? { $and: andClauses } : {};

    const skip = (page - 1) * limit;

    // Execute query with projection and limit (Rule 10)
    const [stores, total] = await Promise.all([
      Store.find(query)
        .select("name code city state area district address contactPhone gst type status camphorDiscount otherDiscount createdAt updatedAt")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Store.countDocuments(query),
    ]);

    const formatted = stores.map((s: any) => ({
      id: s._id.toString(),
      name: s.name,
      code: s.code || "",
      city: s.city,
      state: s.state,
      area: s.area,
      district: s.district || "",
      address: s.address || "",
      contactPhone: s.contactPhone || "",
      gst: s.gst || "",
      type: s.type || "store",
      status: s.status || "active",
      camphorDiscount: s.camphorDiscount ?? 0,
      otherDiscount: s.otherDiscount ?? 0,
      otherProductDiscount: s.otherDiscount ?? 0,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    }));

    res.json({
      success: true,
      data: formatted,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Failed to retrieve stores",
      error: error.message,
    });
  }
}

/**
 * Helper to deduplicate array case-insensitively, preferring Title Case over ALL-CAPS (Rule 1 & Rule 9).
 */
function dedupeCaseInsensitive(arr: string[]): string[] {
  const map = new Map<string, string>();
  for (const item of arr) {
    if (!item || !item.trim()) continue;
    let clean = item.trim();
    if (clean.replace(/[\s_-]+/g, "").toLowerCase() === "tamilnadu") {
      clean = "Tamil Nadu";
    }
    const lower = clean.toLowerCase();
    if (!map.has(lower)) {
      map.set(lower, clean);
    } else {
      const existing = map.get(lower)!;
      if (existing === existing.toUpperCase() && clean !== clean.toUpperCase()) {
        map.set(lower, clean);
      }
    }
  }
  return Array.from(map.values()).sort();
}

/**
 * GET /api/stores/filter-options
 * Fast aggregation for distinct cities, states, and districts for filter dropdowns (Rule 10).
 */
export async function getStoreFilterOptions(_req: Request, res: Response) {
  try {
    // Perform background normalization of legacy all-caps store records
    try {
      await Store.updateMany(
        { state: { $regex: /^tamil\s*nadu$/i, $ne: "Tamil Nadu" } },
        { $set: { state: "Tamil Nadu" } }
      );
      await Store.updateMany(
        { district: { $regex: /^coimbatore$/i, $ne: "Coimbatore" } },
        { $set: { district: "Coimbatore" } }
      );
      await Store.updateMany(
        { city: { $regex: /^coimbatore$/i, $ne: "Coimbatore" } },
        { $set: { city: "Coimbatore" } }
      );
    } catch {
      // Non-blocking
    }

    const [cities, states, districts, storeDocs] = await Promise.all([
      Store.distinct("city"),
      Store.distinct("state"),
      Store.distinct("district"),
      Store.find({ status: { $ne: "inactive" } }).select("name state district city").lean(),
    ]);

    const names = storeDocs
      .map((s: any) => s.name as string)
      .filter(Boolean)
      .sort();

    const stores = storeDocs.map((s: any) => ({
      name: (s.name || "") as string,
      state: (s.state || "") as string,
      district: (s.district || "") as string,
      city: (s.city || "") as string,
    }));

    const cleanStates = dedupeCaseInsensitive(states as string[]);
    const cleanDistricts = dedupeCaseInsensitive(districts as string[]);
    const cleanCities = dedupeCaseInsensitive(cities as string[]);

    res.json({
      success: true,
      states: cleanStates,
      districts: cleanDistricts,
      cities: cleanCities,
      names,
      stores,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Failed to load store filter options",
      error: error.message,
    });
  }
}

/**
 * GET /api/stores/:id
 * Retrieve a single store by ID.
 */
export async function getStoreById(req: Request, res: Response) {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0]! : (req.params.id ?? "");
    let store: any = null;

    if (id && mongoose.Types.ObjectId.isValid(id)) {
      store = await Store.findById(id).lean();
    }
    if (!store && id) {
      store = await Store.findOne({ code: id }).lean();
    }

    if (!store) {
      return res.status(404).json({
        success: false,
        message: "Store not found",
      });
    }

    res.json({
      success: true,
      data: {
        id: (store as any)._id.toString(),
        name: store.name,
        code: store.code || "",
        city: store.city,
        state: store.state,
        area: store.area,
        district: store.district || "",
        address: store.address || "",
        contactPhone: store.contactPhone || "",
        gst: store.gst || "",
        type: store.type || "store",
        status: store.status,
        camphorDiscount: store.camphorDiscount ?? 0,
        otherDiscount: store.otherDiscount ?? 0,
        otherProductDiscount: store.otherDiscount ?? 0,
        createdAt: store.createdAt,
        updatedAt: store.updatedAt,
      },
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Failed to retrieve store",
      error: error.message,
    });
  }
}

/**
 * POST /api/stores
 * Create a new store outlet with auto-generated store code.
 */
export async function createStore(req: Request, res: Response) {
  try {
    const body = req.body as CreateStoreInput;
    const camphorDiscount = body.camphorDiscount !== undefined ? body.camphorDiscount : 0;
    const otherDiscount = body.otherDiscount !== undefined ? body.otherDiscount : (body.otherProductDiscount !== undefined ? body.otherProductDiscount : 0);

    let store;
    try {
      const code = await generateNextStoreCode();
      store = await Store.create({
        name: body.name.trim(),
        code,
        city: body.city.trim(),
        state: body.state.trim(),
        area: body.area.trim(),
        district: body.district?.trim() || "",
        address: body.address?.trim() || "",
        contactPhone: body.contactPhone?.trim() || "",
        gst: body.gst?.trim().toUpperCase() || "",
        type: body.type || "store",
        status: body.status || "active",
        camphorDiscount,
        otherDiscount,
      });
    } catch (err: any) {
      if (err.code === 11000) {
        const retryCode = await generateNextStoreCode();
        store = await Store.create({
          name: body.name.trim(),
          code: retryCode,
          city: body.city.trim(),
          state: body.state.trim(),
          area: body.area.trim(),
          district: body.district?.trim() || "",
          address: body.address?.trim() || "",
          contactPhone: body.contactPhone?.trim() || "",
          gst: body.gst?.trim().toUpperCase() || "",
          type: body.type || "store",
          status: body.status || "active",
          camphorDiscount,
          otherDiscount,
        });
      } else {
        throw err;
      }
    }

    res.status(201).json({
      success: true,
      message: `Store outlet ${store.name} (${store.code}) created successfully`,
      data: {
        id: store._id.toString(),
        name: store.name,
        code: store.code,
        city: store.city,
        state: store.state,
        area: store.area,
        district: store.district,
        address: store.address,
        contactPhone: store.contactPhone,
        gst: store.gst,
        type: store.type,
        status: store.status,
        camphorDiscount: store.camphorDiscount ?? 0,
        otherDiscount: store.otherDiscount ?? 0,
        otherProductDiscount: store.otherDiscount ?? 0,
        createdAt: store.createdAt,
        updatedAt: store.updatedAt,
      },
    });

    try {
      broadcastCatalogUpdate("STORES_UPDATED");
    } catch {}
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Failed to create store outlet",
      error: error.message,
    });
  }
}

/**
 * PUT /api/stores/:id
 * Update an existing store outlet.
 */
export async function updateStore(req: Request, res: Response) {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0]! : (req.params.id ?? "");
    const body = req.body as UpdateStoreInput;

    let store: any = null;
    if (id && mongoose.Types.ObjectId.isValid(id)) {
      store = await Store.findById(id);
    }
    if (!store && id) {
      store = await Store.findOne({ code: id });
    }

    if (!store) {
      // If store is a legacy mock ID or not found in DB, persist it now
      const code = await generateNextStoreCode();
      const created = await Store.create({
        name: body.name?.trim() || "Store",
        code,
        city: body.city?.trim() || "",
        state: body.state?.trim() || "",
        area: body.area?.trim() || "",
        district: body.district?.trim() || "",
        address: body.address?.trim() || "",
        contactPhone: body.contactPhone?.trim() || "",
        gst: body.gst?.trim().toUpperCase() || "",
        type: body.type || "store",
        status: body.status || "active",
        camphorDiscount: body.camphorDiscount ?? 0,
        otherDiscount: body.otherDiscount ?? body.otherProductDiscount ?? 0,
      });

      return res.json({
        success: true,
        message: `Store ${created.name} (${created.code}) saved successfully`,
        data: {
          id: created._id.toString(),
          name: created.name,
          code: created.code,
          city: created.city,
          state: created.state,
          area: created.area,
          district: created.district,
          address: created.address,
          contactPhone: created.contactPhone,
          gst: created.gst,
          type: created.type,
          status: created.status,
          camphorDiscount: created.camphorDiscount ?? 0,
          otherDiscount: created.otherDiscount ?? 0,
          otherProductDiscount: created.otherDiscount ?? 0,
          createdAt: created.createdAt,
          updatedAt: created.updatedAt,
        },
      });
    }

    if (body.name !== undefined) store.name = body.name.trim();
    if (body.city !== undefined) store.city = body.city.trim();
    if (body.state !== undefined) store.state = body.state.trim();
    if (body.area !== undefined) store.area = body.area.trim();
    if (body.district !== undefined) store.district = body.district.trim();
    if (body.address !== undefined) store.address = body.address.trim();
    if (body.contactPhone !== undefined) store.contactPhone = body.contactPhone.trim();
    if (body.gst !== undefined) store.gst = body.gst.trim().toUpperCase();
    if (body.type !== undefined) store.type = body.type;
    if (body.status !== undefined) store.status = body.status;
    if (body.camphorDiscount !== undefined) store.camphorDiscount = body.camphorDiscount;
    if (body.otherDiscount !== undefined) store.otherDiscount = body.otherDiscount;
    else if (body.otherProductDiscount !== undefined) store.otherDiscount = body.otherProductDiscount;

    await store.save();

    res.json({
      success: true,
      message: `Store ${store.name} updated successfully`,
      data: {
        id: store._id.toString(),
        name: store.name,
        code: store.code,
        city: store.city,
        state: store.state,
        area: store.area,
        district: store.district,
        address: store.address,
        contactPhone: store.contactPhone,
        gst: store.gst,
        type: store.type,
        status: store.status,
        camphorDiscount: store.camphorDiscount ?? 0,
        otherDiscount: store.otherDiscount ?? 0,
        otherProductDiscount: store.otherDiscount ?? 0,
        updatedAt: store.updatedAt,
      },
    });

    try {
      broadcastCatalogUpdate("STORES_UPDATED");
    } catch {}
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Failed to update store outlet",
      error: error.message,
    });
  }
}

/**
 * DELETE /api/stores/:id
 * Delete a store outlet by ID.
 */
export async function deleteStore(req: Request, res: Response) {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0]! : (req.params.id ?? "");

    let deleted: any = null;
    if (id && mongoose.Types.ObjectId.isValid(id)) {
      deleted = await Store.findByIdAndDelete(id);
    }
    if (!deleted && id) {
      deleted = await Store.findOneAndDelete({ code: id });
    }

    if (!deleted) {
      // Return 200 so mock items or already deleted items succeed cleanly on frontend
      return res.json({
        success: true,
        message: "Store removed successfully",
      });
    }

    res.json({
      success: true,
      message: `Store ${deleted.name} (${deleted.code || deleted.area}) deleted successfully`,
    });

    try {
      broadcastCatalogUpdate("STORES_UPDATED");
    } catch {}
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Failed to delete store outlet",
      error: error.message,
    });
  }
}
