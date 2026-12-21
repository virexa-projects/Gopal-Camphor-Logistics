import { Request, Response } from "express";
import { Location, ILocation } from "../models/location.model.js";
import { broadcastCatalogUpdate } from "../websocket.js";
import { apiReadCache } from "../utils/read-cache.js";
import {
  createLocationSchema,
  updateLocationSchema,
  quickAddLocationSchema,
  bulkCreateLocationSchema,
  locationQuerySchema,
  type LocationQueryInput,
} from "../schemas/location.schema.js";
import {
  escapeRegex,
  dedupeCaseInsensitive,
} from "./location.helpers.js";

/**
 * GET /api/locations
 * Paginated list of master location records with search and filter (Rule 10: 1M+ scalability).
 */
export async function getLocations(req: Request, res: Response): Promise<void> {
  try {
    const parseResult = locationQuerySchema.safeParse(req.query);
    if (!parseResult.success) {
      res.status(400).json({
        success: false,
        message: "Invalid query parameters",
        errors: parseResult.error.format(),
      });
      return;
    }

    const { page, limit, state, district, search, active } = parseResult.data as LocationQueryInput;
    const filter: Record<string, unknown> = {};

    if (active === "true") {
      filter.active = true;
    } else if (active === "false") {
      filter.active = false;
    }

    if (state && state !== "All states" && state !== "All") {
      filter.state = state;
    }

    if (district && district !== "All districts" && district !== "All") {
      filter.district = district;
    }

    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const searchRegex = new RegExp(escaped, "i");
      filter.$or = [{ state: searchRegex }, { district: searchRegex }, { city: searchRegex }];
    }

    const skip = (page - 1) * limit;

    const [locations, total] = await Promise.all([
      Location.find(filter)
        .select("state district city active createdAt updatedAt")
        .sort({ state: 1, district: 1, city: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Location.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: locations.map((loc: any) => ({
        id: loc._id.toString(),
        state: loc.state,
        district: loc.district || "",
        city: loc.city || "",
        active: loc.active,
        createdAt: loc.createdAt,
        updatedAt: loc.updatedAt,
      })),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    console.error("[Location Controller] getLocations error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch master locations",
    });
  }
}

/**
 * GET /api/locations/tree
 * High-performance hierarchy of distinct States, Districts per State, and Cities per District.
 * Used by all dropdowns across the application (Rule 3 & Rule 10).
 */
export async function getLocationTree(_req: Request, res: Response): Promise<void> {
  try {
    const payload = await apiReadCache.getOrLoad("locations:tree", 10 * 60_000, async () => {
      const locations = await Location.find({ active: true })
        .select("state district city")
        .sort({ state: 1, district: 1, city: 1 })
        .lean();

      const statesSet = new Set<string>();
      const districtsSet = new Set<string>();
      const citiesSet = new Set<string>();
      const districtsByState: Record<string, string[]> = {};
      const citiesByDistrict: Record<string, string[]> = {};
      const citiesByState: Record<string, string[]> = {};

      // O(1) lowercase lookup sets prevent quadratic scans over 5,000+ master locations.
      const stateDistSeen = new Map<string, Set<string>>();
      const stateCitySeen = new Map<string, Set<string>>();
      const distCitySeen = new Map<string, Set<string>>();

      const pushUnique = (
        map: Record<string, string[]>,
        seenMap: Map<string, Set<string>>,
        key: string,
        value: string
      ) => {
        let seen = seenMap.get(key);
        if (!seen) {
          seen = new Set();
          seenMap.set(key, seen);
        }
        const lower = value.toLowerCase();
        if (!seen.has(lower)) {
          seen.add(lower);
          (map[key] ||= []).push(value);
        }
      };

      for (const loc of locations) {
        let state = loc.state?.trim() || "";
        if (state.replace(/[\s_-]+/g, "").toLowerCase() === "tamilnadu") {
          state = "Tamil Nadu";
        }
        const district = loc.district?.trim();
        const city = loc.city?.trim();

        if (state) {
          statesSet.add(state);
          if (!districtsByState[state]) districtsByState[state] = [];
          if (district) pushUnique(districtsByState, stateDistSeen, state, district);
          if (city) pushUnique(citiesByState, stateCitySeen, state, city);
        }

        if (district) {
          districtsSet.add(district);
          if (!citiesByDistrict[district]) citiesByDistrict[district] = [];
          if (city) pushUnique(citiesByDistrict, distCitySeen, district, city);
        }

        if (city) {
          citiesSet.add(city);
        }
      }

      return {
        success: true,
        data: {
          states: dedupeCaseInsensitive(Array.from(statesSet)),
          districts: dedupeCaseInsensitive(Array.from(districtsSet)),
          cities: dedupeCaseInsensitive(Array.from(citiesSet)),
          districtsByState,
          citiesByDistrict,
          citiesByState,
          totalLocations: locations.length,
        },
      };
    });

    res.json(payload);
  } catch (error) {
    console.error("[Location Controller] getLocationTree error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to load location hierarchy",
    });
  }
}

/**
 * POST /api/locations
 * Create a new master location entry (State, District, City).
 * If city contains comma-separated values (e.g. "Mattuthavani, Anna Nagar"),
 * all cities are automatically registered under that state and district.
 */
export async function createLocation(req: Request, res: Response): Promise<void> {
  try {
    const parseResult = createLocationSchema.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: parseResult.error.format(),
      });
      return;
    }

    const { state, district, city, active } = parseResult.data;

    // Check if city contains comma-separated names
    if (city && city.includes(",")) {
      const cityList = Array.from(
        new Set(
          city
            .split(",")
            .map((c) => c.trim())
            .filter(Boolean)
        )
      );

      if (cityList.length > 0) {
        const bulkOps = cityList.map((c) => ({
          updateOne: {
            filter: { state, district: district || null, city: c },
            update: {
              $set: { active: active ?? true },
              $setOnInsert: { state, district: district || null, city: c },
            },
            upsert: true,
          },
        }));

        await Location.bulkWrite(bulkOps);
        broadcastCatalogUpdate("LOCATIONS_UPDATED", { state, district });

        res.status(201).json({
          success: true,
          message: `Added ${cityList.length} locations to Master Location`,
          data: {
            state,
            district,
            cities: cityList,
            count: cityList.length,
          },
        });
        return;
      }
    }

    const existing = await Location.findOne({
      state,
      district: district || null,
      city: city || null,
    });

    if (existing) {
      res.status(409).json({
        success: false,
        message: `Location '${[state, district, city].filter(Boolean).join(" > ")}' already exists in master`,
        data: {
          id: existing._id.toString(),
          state: existing.state,
          district: existing.district,
          city: existing.city,
          active: existing.active,
        },
      });
      return;
    }

    const location = await Location.create({
      state,
      district: district || null,
      city: city || null,
      active: active ?? true,
    });

    broadcastCatalogUpdate("LOCATIONS_UPDATED", { state, district });

    res.status(201).json({
      success: true,
      message: "Location added to Master Location successfully",
      data: {
        id: location._id.toString(),
        state: location.state,
        district: location.district,
        city: location.city,
        active: location.active,
      },
    });
  } catch (error: any) {
    console.error("[Location Controller] createLocation error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to create location",
    });
  }
}

/**
 * POST /api/locations/bulk
 * Bulk add or upsert locations under a State and District.
 * Allows passing multiple cities (or none for state/district level) in one go (Rule 10).
 */
export async function bulkCreateLocations(req: Request, res: Response): Promise<void> {
  try {
    const parseResult = bulkCreateLocationSchema.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: parseResult.error.format(),
      });
      return;
    }

    const { state, district, cities, active } = parseResult.data;

    const cleanedCities = Array.from(
      new Set(
        (cities || [])
          .map((c) => c?.trim())
          .filter((c): c is string => Boolean(c))
      )
    );

    if (cleanedCities.length === 0) {
      // Upsert single entry with null city (e.g. State or State+District territory)
      const loc = await Location.findOneAndUpdate(
        { state, district: district || null, city: null },
        {
          $set: { active: active ?? true },
          $setOnInsert: { state, district: district || null, city: null },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );

      res.status(200).json({
        success: true,
        message: "Master location territory saved successfully",
        data: {
          id: loc._id.toString(),
          state: loc.state,
          district: loc.district,
          city: loc.city,
          active: loc.active,
        },
      });
      return;
    }

    const bulkOps = cleanedCities.map((cityName) => ({
      updateOne: {
        filter: { state, district: district || null, city: cityName },
        update: {
          $set: { active: active ?? true },
          $setOnInsert: { state, district: district || null, city: cityName },
        },
        upsert: true,
      },
    }));

    await Location.bulkWrite(bulkOps);
    broadcastCatalogUpdate("LOCATIONS_UPDATED", { state, district });

    res.status(200).json({
      success: true,
      message: `Successfully added ${cleanedCities.length} location${cleanedCities.length > 1 ? "s" : ""} to Master Location`,
      data: {
        state,
        district,
        cities: cleanedCities,
        count: cleanedCities.length,
      },
    });
  } catch (error: any) {
    console.error("[Location Controller] bulkCreateLocations error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to bulk register locations",
    });
  }
}




/**
 * POST /api/locations/quick-add
 * Intelligent deduplicating upsert for locations created from Stores or Pricing.
 * Prevents redundant blank records and enforces case-insensitive canonical matching (Rule 1, Rule 10).
 */
export async function quickAddLocation(req: Request, res: Response): Promise<void> {
  try {
    const parseResult = quickAddLocationSchema.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({
        success: false,
        message: "Invalid location data",
        errors: parseResult.error.format(),
      });
      return;
    }

    const { state: rawState, district: rawDistrict, city: rawCity } = parseResult.data;
    const cleanState = rawState.trim();
    const cleanDistrict = rawDistrict?.trim() || null;
    const cleanCity = rawCity?.trim() || null;

    // 1. Resolve canonical casing from existing master records
    const stateRegex = new RegExp(`^${escapeRegex(cleanState)}$`, "i");
    const existingStateDoc = await Location.findOne({ state: stateRegex }).select("state").lean();
    const state = (existingStateDoc as any)?.state || cleanState;

    let district = cleanDistrict;
    if (cleanDistrict) {
      const distRegex = new RegExp(`^${escapeRegex(cleanDistrict)}$`, "i");
      const existingDistDoc = await Location.findOne({ state, district: distRegex }).select("district").lean();
      district = (existingDistDoc as any)?.district || cleanDistrict;
    }

    let city = cleanCity;
    if (cleanCity && district) {
      const cityRegex = new RegExp(`^${escapeRegex(cleanCity)}$`, "i");
      const existingCityDoc = await Location.findOne({ state, district, city: cityRegex }).select("city").lean();
      city = (existingCityDoc as any)?.city || cleanCity;
    }

    // 2. Prevent duplicate/redundant blank rows
    // If only state was passed, check if state already has any entries in DB
    if (!district && !city) {
      const stateExists = await Location.findOne({ state }).select("_id state district city active").lean();
      if (stateExists) {
        res.status(200).json({
          success: true,
          message: "State already registered in master",
          data: { id: (stateExists as any)._id.toString(), state: (stateExists as any).state, district: null, city: null, active: true },
        });
        return;
      }
    }

    // If state + district was passed (pricing sync), check if district already has any entries
    if (district && !city) {
      const distExists = await Location.findOne({ state, district }).select("_id state district city active").lean();
      if (distExists) {
        res.status(200).json({
          success: true,
          message: "District already registered in master",
          data: { id: (distExists as any)._id.toString(), state: (distExists as any).state, district: (distExists as any).district, city: null, active: true },
        });
        return;
      }
    }

    // 3. Upsert or upgrade placeholder record
    let location = await Location.findOne({ state, district, city });
    if (!location) {
      if (city) {
        const placeholder = await Location.findOne({ state, district, city: null });
        if (placeholder) {
          placeholder.city = city;
          await placeholder.save();
          location = placeholder;
        }
      }

      if (!location) {
        location = await Location.create({
          state,
          district: district || null,
          city: city || null,
          active: true,
        });
      }
    }

    broadcastCatalogUpdate("LOCATIONS_UPDATED", { state, district });

    res.status(200).json({
      success: true,
      message: "Location saved to Master Location",
      data: {
        id: location._id.toString(),
        state: location.state,
        district: location.district,
        city: location.city,
        active: location.active,
      },
    });
  } catch (error: any) {
    console.error("[Location Controller] quickAddLocation error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to quick-add location",
    });
  }
}

/**
 * PUT /api/locations/:id
 * Update an existing Master Location record.
 */
export async function updateLocation(req: Request, res: Response): Promise<void> {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] || "" : req.params.id || "";
    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      res.status(400).json({ success: false, message: "Invalid location ID" });
      return;
    }
    const parseResult = updateLocationSchema.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: parseResult.error.format(),
      });
      return;
    }

    const location = await Location.findById(id);
    if (!location) {
      res.status(404).json({
        success: false,
        message: "Location record not found",
      });
      return;
    }

    const updates = parseResult.data;
    if (updates.state !== undefined) location.state = updates.state;
    if (updates.district !== undefined) location.district = updates.district || null;
    if (updates.city !== undefined) location.city = updates.city || null;
    if (updates.active !== undefined) location.active = updates.active;

    await location.save();
    broadcastCatalogUpdate("LOCATIONS_UPDATED", { state: location.state, district: location.district });

    res.json({
      success: true,
      message: "Location updated successfully",
      data: {
        id: location._id.toString(),
        state: location.state,
        district: location.district,
        city: location.city,
        active: location.active,
      },
    });
  } catch (error: any) {
    console.error("[Location Controller] updateLocation error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to update location",
    });
  }
}

/**
 * DELETE /api/locations/:id
 * Delete a Master Location record.
 */
export async function deleteLocation(req: Request, res: Response): Promise<void> {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] || "" : req.params.id || "";
    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      res.status(400).json({ success: false, message: "Invalid location ID" });
      return;
    }
    const location = await Location.findByIdAndDelete(id);

    if (!location) {
      res.status(404).json({
        success: false,
        message: "Location not found",
      });
      return;
    }

    broadcastCatalogUpdate("LOCATIONS_UPDATED");

    res.json({
      success: true,
      message: "Location removed from Master Location",
    });
  } catch (error: any) {
    console.error("[Location Controller] deleteLocation error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to delete location",
    });
  }
}
