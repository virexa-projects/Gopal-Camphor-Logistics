import * as React from "react";
import { useStoreFilterOptionsQuery } from "./useStores";
import { useLocationTreeQuery, useQuickAddLocationMutation } from "./useLocations";

export interface StoreLocationsResult {
  states: string[];
  districts: string[];
  cities: string[];
  storeNames: string[];
  districtsByState: Record<string, string[]>;
  citiesByDistrict: Record<string, string[]>;
  citiesByState: Record<string, string[]>;
  quickAddLocation: (payload: { state: string; district?: string | null; city?: string | null }) => Promise<void>;
  isLoading: boolean;
  isFetching: boolean;
  refetch: () => void;
}

export function dedupeCaseInsensitive(arr: string[]): string[] {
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
 * Shared library hook for dynamic State, City, and District listings (Rule 3).
 * Sourced directly from Master Location DB (/api/locations/tree) and Store DB.
 * Allows instant quick-add to Master Location when typed into any creatable dropdown.
 */
export function useStoreLocations(): StoreLocationsResult {
  const locationTreeQuery = useLocationTreeQuery();
  const storeFilterQuery = useStoreFilterOptionsQuery();
  const quickAddMutation = useQuickAddLocationMutation();

  const states = React.useMemo(() => {
    const fromMaster = locationTreeQuery.data?.data?.states || [];
    const fromStores = storeFilterQuery.data?.states || [];
    return dedupeCaseInsensitive([...fromMaster, ...fromStores]);
  }, [locationTreeQuery.data?.data?.states, storeFilterQuery.data?.states]);

  const districts = React.useMemo(() => {
    const fromMaster = locationTreeQuery.data?.data?.districts || [];
    const fromStores = storeFilterQuery.data?.districts || [];
    return dedupeCaseInsensitive([...fromMaster, ...fromStores]);
  }, [locationTreeQuery.data?.data?.districts, storeFilterQuery.data?.districts]);

  const cities = React.useMemo(() => {
    const fromMaster = locationTreeQuery.data?.data?.cities || [];
    const fromStores = storeFilterQuery.data?.cities || [];
    return dedupeCaseInsensitive([...fromMaster, ...fromStores]);
  }, [locationTreeQuery.data?.data?.cities, storeFilterQuery.data?.cities]);

  const storeNames = React.useMemo(() => {
    return storeFilterQuery.data?.names || [];
  }, [storeFilterQuery.data?.names]);

  const districtsByState = React.useMemo(() => {
    return locationTreeQuery.data?.data?.districtsByState || {};
  }, [locationTreeQuery.data?.data?.districtsByState]);

  const citiesByDistrict = React.useMemo(() => {
    return locationTreeQuery.data?.data?.citiesByDistrict || {};
  }, [locationTreeQuery.data?.data?.citiesByDistrict]);

  const citiesByState = React.useMemo(() => {
    return locationTreeQuery.data?.data?.citiesByState || {};
  }, [locationTreeQuery.data?.data?.citiesByState]);

  const quickAddLocation = React.useCallback(
    async (payload: { state: string; district?: string | null; city?: string | null }) => {
      if (!payload.state || !payload.state.trim()) return;
      await quickAddMutation.mutateAsync({
        state: payload.state.trim(),
        district: payload.district?.trim() || null,
        city: payload.city?.trim() || null,
      });
    },
    [quickAddMutation]
  );

  return {
    states,
    districts,
    cities,
    storeNames,
    districtsByState,
    citiesByDistrict,
    citiesByState,
    quickAddLocation,
    isLoading: locationTreeQuery.isLoading || storeFilterQuery.isLoading,
    isFetching: locationTreeQuery.isFetching || storeFilterQuery.isFetching,
    refetch: () => {
      void locationTreeQuery.refetch();
      void storeFilterQuery.refetch();
    },
  };
}
