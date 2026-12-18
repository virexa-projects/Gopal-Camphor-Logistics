import type { Store } from "@/lib/workspace-data";

/** Returns distinct sorted states present in the stores list. */
export function statesFromStores(stores: Store[]): string[] {
  const set = new Set<string>();
  for (const s of stores) {
    if (s.state?.trim()) set.add(s.state.trim());
  }
  return Array.from(set).sort();
}

/** Returns distinct sorted districts for a given state. */
export function districtsForState(stores: Store[], state: string): string[] {
  const set = new Set<string>();
  const targetState = state.trim().toLowerCase();
  for (const s of stores) {
    if (s.state?.trim().toLowerCase() === targetState && s.district?.trim()) {
      set.add(s.district.trim());
    }
  }
  return Array.from(set).sort();
}

/** Returns distinct sorted cities for a given state and optional district. */
export function citiesForDistrict(stores: Store[], state: string, district?: string): string[] {
  const set = new Set<string>();
  const targetState = state.trim().toLowerCase();
  const targetDistrict = district?.trim().toLowerCase();

  for (const s of stores) {
    if (s.state?.trim().toLowerCase() !== targetState) continue;
    if (targetDistrict && s.district?.trim().toLowerCase() !== targetDistrict) continue;
    if (s.city?.trim()) set.add(s.city.trim());
  }
  return Array.from(set).sort();
}

/** Returns distinct sorted non-empty areas/localities for a given state, district, and city. */
export function areasForCity(
  stores: Store[],
  state: string,
  district?: string,
  city?: string,
): string[] {
  const set = new Set<string>();
  const targetState = state.trim().toLowerCase();
  const targetDistrict = district?.trim().toLowerCase();
  const targetCity = city?.trim().toLowerCase();

  for (const s of stores) {
    if (targetState && s.state?.trim().toLowerCase() !== targetState) continue;
    if (targetDistrict && s.district?.trim().toLowerCase() !== targetDistrict) continue;
    if (targetCity && s.city?.trim().toLowerCase() !== targetCity) continue;
    if (s.area?.trim()) set.add(s.area.trim());
  }
  return Array.from(set).sort();
}

/** Returns distinct store names for a given hierarchy (State, District, City, optional Area). */
export function storeNamesForHierarchy(
  stores: Store[],
  state: string,
  district?: string,
  city?: string,
  area?: string,
): string[] {
  const set = new Set<string>();
  const targetState = state.trim().toLowerCase();
  const targetDistrict = district?.trim().toLowerCase();
  const targetCity = city?.trim().toLowerCase();
  const targetArea = area?.trim().toLowerCase();

  for (const s of stores) {
    if (targetState && s.state?.trim().toLowerCase() !== targetState) continue;
    if (targetDistrict && s.district?.trim().toLowerCase() !== targetDistrict) continue;
    if (targetCity && s.city?.trim().toLowerCase() !== targetCity) continue;
    if (targetArea && s.area?.trim().toLowerCase() !== targetArea) continue;
    if (s.name?.trim()) set.add(s.name.trim());
  }
  return Array.from(set).sort();
}

/** Returns specific outlets/addresses matching state, district, city, store name, and optional area. */
export function outletsForHierarchy(
  stores: Store[],
  state: string,
  district: string | undefined,
  city: string,
  storeName: string,
  area?: string,
): Store[] {
  if (!storeName) return [];
  const targetState = state.trim().toLowerCase();
  const targetDistrict = district?.trim().toLowerCase();
  const targetCity = city.trim().toLowerCase();
  const targetStore = storeName.trim().toLowerCase();
  const targetArea = area?.trim().toLowerCase();

  return stores.filter((s) => {
    if (targetState && s.state?.trim().toLowerCase() !== targetState) return false;
    if (targetDistrict && s.district?.trim().toLowerCase() !== targetDistrict) return false;
    if (targetCity && s.city?.trim().toLowerCase() !== targetCity) return false;
    if (targetArea && s.area?.trim().toLowerCase() !== targetArea) return false;
    return s.name.trim().toLowerCase() === targetStore;
  });
}

/** Legacy helpers kept for backwards compatibility and tests */
export function storeNamesForCity(stores: Store[], city: string): string[] {
  return Array.from(new Set(stores.filter((store) => store.city === city).map((store) => store.name)));
}

export function outletsForStore(stores: Store[], city: string, storeName: string): Store[] {
  return stores.filter((store) => store.city === city && store.name === storeName);
}