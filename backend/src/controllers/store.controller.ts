import { Request, Response } from "express";
import mongoose from "mongoose";
import { Store } from "../models/store.model.js";
import { broadcastCatalogUpdate } from "../websocket.js";
import type { CreateStoreInput, UpdateStoreInput } from "../schemas/store.schema.js";
import { allocateNextSequence } from "../utils/counter.js";
import { apiReadCache } from "../utils/read-cache.js";

async function resolveMaxStoreSeq(): Promise<number> {
  const stores = await Store.find({ code: { $regex: /^STR-\d+$/ } })
    .select("code")
    .lean();

  let maxSeq = 1000;
  for (const s of stores) {
    if (s.code) {
      const match = s.code.match(/^STR-(\d+)$/);
      if (match?.[1]) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxSeq) maxSeq = num;
      }
    }
  }
  return maxSeq;
}

function formatStoreResponse(s: any) {
  return {
    id: s._id.toString(),
    name: s.name,
    code: s.code || "",
    city: s.city,
    state: s.state,
    area: s.area,
    district: s.district || "",
    address: s.address || "",
    contactPhone: s.contactPhone || "",
    contactPhone2: s.contactPhone2 || "",
    gst: s.gst || "",
    type: s.type || "store",
    status: s.status || "active",
    camphorDiscount: s.camphorDiscount ?? 0,
    otherDiscount: s.otherDiscount ?? 0,
    otherProductDiscount: s.otherDiscount ?? 0,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  };
}

/**
 * Helper to atomically generate the next unique store code (STR-1001, STR-1002, etc.) (Rule 10).
 */
async function generateNextStoreCode(): Promise<string> {
  for (let i = 0; i < 15; i++) {
    const seq = await allocateNextSequence("store_str", resolveMaxStoreSeq);
    const candidate = `STR-${seq}`;
    const exists = await Store.exists({ code: candidate });
    if (!exists) return candidate;
  }

  const fallbackSeq = await allocateNextSequence("store_str", resolveMaxStoreSeq);
  return `STR-${fallbackSeq}`;
}

/**
 * GET /api/stores
 * Blazingly fast, indexed paginated retrieval for store directory (Rule 10: 1M+ Records Scalability).
 */
export async function getStores(req: Request, res: Response) {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(1000, Math.max(1, parseInt(req.query.limit as string) || 50));
    const search = ((req.query.search as string) || "").trim();
    const city = ((req.query.city as string) || "").trim();
    const state = ((req.query.state as string) || "").trim();
    const district = ((req.query.district as string) || "").trim();
    const area = ((req.query.area as string) || "").trim();
    const status = ((req.query.status as string) || "").trim();
    const type = ((req.query.type as string) || "").trim();

    const andClauses: any[] = [];

    // State filter: case-insensitive & space-insensitive regex with full escaping (Rule 8 & Rule 10)
    if (state && state !== "All" && state !== "All states") {
      const cleanState = state.replace(/[\s_-]+/g, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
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

    // City filter: case-insensitive exact match on city only. Area now has its own
    // dedicated filter below, so city no longer falls back to matching area (Rule 10).
    if (city && city !== "All" && city !== "All cities") {
      const citySanitized = city.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      andClauses.push({ city: new RegExp(`^\\s*${citySanitized}\\s*$`, "i") });
    }

    // Area filter: case-insensitive exact match on the indexed `area` field (Rule 10).
    if (area && area !== "All" && area !== "All areas") {
      const areaSanitized = area.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      andClauses.push({ area: new RegExp(`^\\s*${areaSanitized}\\s*$`, "i") });
    }

    if (status && status !== "All" && status.toLowerCase() !== "all") {
      const statusEscaped = status.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      andClauses.push({ status: { $regex: new RegExp(`^\\s*${statusEscaped}\\s*$`, "i") } });
    }

    if (type && type !== "All" && type.toLowerCase() !== "all" && type.toLowerCase() !== "all types") {
      const typeEscaped = type.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      andClauses.push({ type: { $regex: new RegExp(`^\\s*${typeEscaped}\\s*$`, "i") } });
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
          { district: searchRegex },
          { code: searchRegex },
          { address: searchRegex },
          { gst: searchRegex },
          { contactPhone: searchRegex },
          { contactPhone2: searchRegex },
        ],
      });
    }

    const query = andClauses.length > 0 ? { $and: andClauses } : {};

    const skip = (page - 1) * limit;
    const loadStoresPayload = async () => {
      const [stores, total] = await Promise.all([
        Store.find(query)
          .select("name code city state area district address contactPhone contactPhone2 gst type status camphorDiscount otherDiscount createdAt updatedAt")
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        Store.countDocuments(query),
      ]);

      return {
        success: true,
        data: stores.map((s: any) => formatStoreResponse(s)),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1,
        },
      };
    };

    const payload = search
      ? await loadStoresPayload()
      : await apiReadCache.getOrLoad(
          `stores:list:${state}:${district}:${city}:${area}:${status}:${type}:${page}:${limit}`,
          60_000,
          loadStoresPayload
        );

    res.json(payload);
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
    const payload = await apiReadCache.getOrLoad("stores:filter-options", 5 * 60_000, async () => {
      // Single projected read replaces 5 redundant distinct + find queries (Rule 10).
      const storeDocs = await Store.find({})
        .select("name state district city area status")
        .lean();

      const cities: string[] = [];
      const states: string[] = [];
      const districts: string[] = [];
      const areas: string[] = [];
      const names: string[] = [];
      const stores: Array<{ name: string; state: string; district: string; city: string; area: string }> = [];

      for (const s of storeDocs as any[]) {
        if (s.city) cities.push(s.city);
        if (s.state) states.push(s.state);
        if (s.district) districts.push(s.district);
        if (s.area) areas.push(s.area);

        if (s.status !== "inactive") {
          if (s.name) names.push(s.name as string);
          stores.push({
            name: (s.name || "") as string,
            state: (s.state || "") as string,
            district: (s.district || "") as string,
            city: (s.city || "") as string,
            // Area is included so the admin Area dropdown can cascade from state/district/city.
            area: (s.area || "") as string,
          });
        }
      }

      names.sort();

      return {
        success: true,
        states: dedupeCaseInsensitive(states),
        districts: dedupeCaseInsensitive(districts),
        cities: dedupeCaseInsensitive(cities),
        areas: dedupeCaseInsensitive(areas),
        names,
        stores,
      };
    });

    res.json(payload);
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
      data: formatStoreResponse(store),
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
        contactPhone2: body.contactPhone2?.trim() || "",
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
          contactPhone2: body.contactPhone2?.trim() || "",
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
      data: formatStoreResponse(store),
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
      return res.status(404).json({
        success: false,
        message: "Store outlet not found",
      });
    }

    if (body.name !== undefined) store.name = body.name.trim();
    if (body.city !== undefined) store.city = body.city.trim();
    if (body.state !== undefined) store.state = body.state.trim();
    if (body.area !== undefined) store.area = body.area.trim();
    if (body.district !== undefined) store.district = body.district.trim();
    if (body.address !== undefined) store.address = body.address.trim();
    if (body.contactPhone !== undefined) store.contactPhone = body.contactPhone.trim();
    if (body.contactPhone2 !== undefined) store.contactPhone2 = body.contactPhone2.trim();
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
      data: formatStoreResponse(store),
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
      return res.status(404).json({
        success: false,
        message: "Store outlet not found",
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
