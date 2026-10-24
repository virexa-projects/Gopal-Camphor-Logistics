import { Request, Response } from "express";
import { Location, ILocation } from "../models/location.model.js";
import { Store } from "../models/store.model.js";
import { Price } from "../models/price.model.js";
import { broadcastCatalogUpdate } from "../websocket.js";
import {
  createLocationSchema,
  updateLocationSchema,
  quickAddLocationSchema,
  bulkCreateLocationSchema,
  locationQuerySchema,
  type LocationQueryInput,
} from "../schemas/location.schema.js";

/**
 * Auto-seeds Location collection from existing Store and Price records
 * if Location master is empty. Ensures backward compatibility without manual entry.
 */
async function autoSeedLocationsIfEmpty(): Promise<void> {
  const count = await Location.estimatedDocumentCount();
  if (count > 0) return;

  try {
    const [stores, prices] = await Promise.all([
      Store.find().select("state district city").lean(),
      Price.find().select("state district").lean(),
    ]);

    const locationSet = new Map<string, { state: string; district: string | null; city: string | null }>();

    for (const s of stores) {
      if (s.state && s.state.trim()) {
        const state = s.state.trim();
        const district = s.district && s.district.trim() && s.district !== "All districts" ? s.district.trim() : null;
        const city = s.city && s.city.trim() && s.city !== "All cities" ? s.city.trim() : null;
        const key = `${state.toLowerCase()}|${(district || "").toLowerCase()}|${(city || "").toLowerCase()}`;
        if (!locationSet.has(key)) {
          locationSet.set(key, { state, district, city });
        }
      }
    }

    for (const p of prices) {
      if (p.state && p.state.trim() && p.state !== "All states") {
        const state = p.state.trim();
        const district = p.district && p.district.trim() && p.district !== "All districts" ? p.district.trim() : null;
        const key = `${state.toLowerCase()}|${(district || "").toLowerCase()}|`;
        if (!locationSet.has(key)) {
          locationSet.set(key, { state, district, city: null });
        }
      }
    }

    if (locationSet.size > 0) {
      const records = Array.from(locationSet.values()).map((loc) => ({
        ...loc,
        active: true,
      }));
      await Location.insertMany(records, { ordered: false }).catch(() => {});
    }
  } catch (err) {
    console.warn("[Location Controller] autoSeedLocations warning:", err);
  }
}

/**
 * GET /api/locations
 * Paginated list of master location records with search and filter (Rule 10: 1M+ scalability).
 */
export async function getLocations(req: Request, res: Response): Promise<void> {
  try {
    await autoSeedLocationsIfEmpty();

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
    await autoSeedLocationsIfEmpty();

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

    for (const loc of locations) {
      const state = loc.state?.trim();
      const district = loc.district?.trim();
      const city = loc.city?.trim();

      if (state) {
        statesSet.add(state);
        if (!districtsByState[state]) {
          districtsByState[state] = [];
        }
        if (district && !districtsByState[state].includes(district)) {
          districtsByState[state].push(district);
        }
        if (city) {
          if (!citiesByState[state]) {
            citiesByState[state] = [];
          }
          if (!citiesByState[state].includes(city)) {
            citiesByState[state].push(city);
          }
        }
      }

      if (district) {
        districtsSet.add(district);
        if (!citiesByDistrict[district]) {
          citiesByDistrict[district] = [];
        }
        if (city && !citiesByDistrict[district].includes(city)) {
          citiesByDistrict[district].push(city);
        }
      }

      if (city) {
        citiesSet.add(city);
      }
    }

    res.json({
      success: true,
      data: {
        states: Array.from(statesSet).sort(),
        districts: Array.from(districtsSet).sort(),
        cities: Array.from(citiesSet).sort(),
        districtsByState,
        citiesByDistrict,
        citiesByState,
        totalLocations: locations.length,
      },
    });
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
 * Upsert location entry when a user types a new State, District, or City in ANY dropdown
 * (Product pricing, store setup, etc.) so it immediately saves into Master Location.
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

    const { state, district, city } = parseResult.data;

    const location = await Location.findOneAndUpdate(
      {
        state,
        district: district || null,
        city: city || null,
      },
      {
        $setOnInsert: {
          state,
          district: district || null,
          city: city || null,
          active: true,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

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
    const { id } = req.params;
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
    const { id } = req.params;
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
