import { Location } from "../models/location.model.js";
import { Store } from "../models/store.model.js";
import { Price } from "../models/price.model.js";

/**
 * Escapes regex special characters for safe case-insensitive lookup (Rule 1, Rule 9).
 */
export function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Auto-seeds Location collection from existing Store and Price records
 * if Location master is empty. Ensures backward compatibility without manual entry.
 */
export async function autoSeedLocationsIfEmpty(): Promise<void> {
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
