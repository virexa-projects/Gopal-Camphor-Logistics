import * as React from "react";
import { useStoreLocations, dedupeCaseInsensitive } from "./useStoreLocations";
import type { StoreItem, StoreFilterOptionsResponse } from "@/lib/store-api";

interface UseStoreFilterHierarchyProps {
  stateFilter: string;
  districtFilter: string;
  /** Optional: narrows the Area options to the selected city. */
  cityFilter?: string | undefined;
  stores: StoreItem[];
  filterOptionsData?:
    | StoreFilterOptionsResponse
    | {
        states?: string[] | undefined;
        districts?: string[] | undefined;
        cities?: string[] | undefined;
        areas?: string[] | undefined;
        stores?:
          | Array<{
              name: string;
              state: string;
              district: string;
              city: string;
              area?: string | undefined;
            }>
          | undefined;
      }
    | undefined;
}

/**
 * Custom hook to compute dynamic State, District, and City filter options (Rule 1, Rule 2, Rule 7).
 * - States: ONLY states that exist in the active store records (e.g. Tamil Nadu only, or Tamil Nadu + Kerala).
 * - Districts: If state selected, all districts for that state. If "All states", all districts for the active states in stores.
 * - Cities: If district selected, all cities for that district. If state selected, all cities for that state. Otherwise, all cities for active states.
 */
export function useStoreFilterHierarchy({
  stateFilter,
  districtFilter,
  cityFilter = "All cities",
  stores,
  filterOptionsData,
}: UseStoreFilterHierarchyProps) {
  const {
    districtsByState,
    citiesByDistrict,
    citiesByState,
    districts: locationDistricts,
    cities: locationCities,
  } = useStoreLocations();

  const allMasterStores = React.useMemo(
    () => filterOptionsData?.stores || [],
    [filterOptionsData?.stores]
  );

  // 1. Available States: ONLY list the states that exist in the stores table / store records (Rule 1 & Rule 9)
  const availableStates = React.useMemo(() => {
    const fromQuery = filterOptionsData?.states || [];
    const fromMaster = allMasterStores.map((s) => s.state);
    const fromCurrent = stores.map((s) => s.state);
    return dedupeCaseInsensitive([...fromQuery, ...fromMaster, ...fromCurrent]);
  }, [filterOptionsData?.states, allMasterStores, stores]);

  // 2. Available Districts: List all districts for the active states present in the stores
  const availableDistricts = React.useMemo(() => {
    if (stateFilter !== "All states") {
      const stateKey =
        Object.keys(districtsByState).find(
          (k) => k.toLowerCase() === stateFilter.toLowerCase()
        ) || stateFilter;
      const masterDists = districtsByState[stateKey] || [];
      const storeDists = allMasterStores
        .filter((s) => s.state?.toLowerCase() === stateFilter.toLowerCase())
        .map((s) => s.district || s.city || "");
      const currentDists = stores
        .filter((s) => s.state?.toLowerCase() === stateFilter.toLowerCase())
        .map((s) => s.district || s.city || "");

      const combined = dedupeCaseInsensitive([...masterDists, ...storeDists, ...currentDists]);
      return combined.length > 0 ? combined : dedupeCaseInsensitive(locationDistricts);
    }

    const allDistsForActiveStates: string[] = [];
    const statesToConsider =
      availableStates.length > 0 ? availableStates : Object.keys(districtsByState);
    for (const st of statesToConsider) {
      const stateKey =
        Object.keys(districtsByState).find((k) => k.toLowerCase() === st.toLowerCase()) || st;
      allDistsForActiveStates.push(...(districtsByState[stateKey] || []));
    }
    const fromQuery = filterOptionsData?.districts || [];
    const fromMaster = allMasterStores.map((s) => s.district || s.city || "");
    const fromCurrent = stores.map((s) => s.district || s.city || "");
    const combined = dedupeCaseInsensitive([
      ...allDistsForActiveStates,
      ...fromQuery,
      ...fromMaster,
      ...fromCurrent,
    ]);
    return combined.length > 0 ? combined : dedupeCaseInsensitive(locationDistricts);
  }, [
    stateFilter,
    availableStates,
    districtsByState,
    filterOptionsData?.districts,
    allMasterStores,
    stores,
    locationDistricts,
  ]);

  // 3. Available Cities: List all cities for selected district / active states
  const availableCities = React.useMemo(() => {
    if (districtFilter !== "All districts") {
      const distKey =
        Object.keys(citiesByDistrict).find(
          (k) => k.toLowerCase() === districtFilter.toLowerCase()
        ) || districtFilter;
      const masterCities = citiesByDistrict[distKey] || [];
      const storeCities = allMasterStores
        .filter(
          (s) =>
            s.district?.toLowerCase() === districtFilter.toLowerCase() ||
            s.city?.toLowerCase() === districtFilter.toLowerCase()
        )
        .map((s) => s.city);
      const currentCities = stores
        .filter(
          (s) =>
            s.district?.toLowerCase() === districtFilter.toLowerCase() ||
            s.city?.toLowerCase() === districtFilter.toLowerCase()
        )
        .map((s) => s.city);
      const combined = dedupeCaseInsensitive([...masterCities, ...storeCities, ...currentCities]);
      return combined.length > 0 ? combined : dedupeCaseInsensitive(locationCities);
    }

    if (stateFilter !== "All states") {
      const stateKey =
        Object.keys(citiesByState).find(
          (k) => k.toLowerCase() === stateFilter.toLowerCase()
        ) || stateFilter;
      const masterCities = citiesByState[stateKey] || [];
      const storeCities = allMasterStores
        .filter((s) => s.state?.toLowerCase() === stateFilter.toLowerCase())
        .map((s) => s.city);
      const currentCities = stores
        .filter((s) => s.state?.toLowerCase() === stateFilter.toLowerCase())
        .map((s) => s.city);
      const combined = dedupeCaseInsensitive([...masterCities, ...storeCities, ...currentCities]);
      return combined.length > 0 ? combined : dedupeCaseInsensitive(locationCities);
    }

    const allCitiesForActiveStates: string[] = [];
    const statesToConsider =
      availableStates.length > 0 ? availableStates : Object.keys(citiesByState);
    for (const st of statesToConsider) {
      const stateKey =
        Object.keys(citiesByState).find((k) => k.toLowerCase() === st.toLowerCase()) || st;
      allCitiesForActiveStates.push(...(citiesByState[stateKey] || []));
    }
    const fromQuery = filterOptionsData?.cities || [];
    const fromMaster = allMasterStores.map((s) => s.city);
    const fromCurrent = stores.map((s) => s.city);
    const combined = dedupeCaseInsensitive([
      ...allCitiesForActiveStates,
      ...fromQuery,
      ...fromMaster,
      ...fromCurrent,
    ]);
    return combined.length > 0 ? combined : dedupeCaseInsensitive(locationCities);
  }, [
    districtFilter,
    stateFilter,
    availableStates,
    citiesByDistrict,
    citiesByState,
    filterOptionsData?.cities,
    allMasterStores,
    stores,
    locationCities,
  ]);

  // 4. Available Areas: areas only live on store records (there is no area master),
  // so derive them from the filter-options store list plus the current page, narrowed
  // by whichever of state / district / city is selected. With nothing selected, fall
  // back to the server's full distinct area list.
  const availableAreas = React.useMemo(() => {
    const eq = (a: string | undefined, b: string) =>
      (a || "").trim().toLowerCase() === b.trim().toLowerCase();
    const matches = (s: { state?: string; district?: string; city?: string }) =>
      (stateFilter === "All states" || eq(s.state, stateFilter)) &&
      (districtFilter === "All districts" || eq(s.district, districtFilter) || eq(s.city, districtFilter)) &&
      (cityFilter === "All cities" || eq(s.city, cityFilter));

    const noneSelected =
      stateFilter === "All states" && districtFilter === "All districts" && cityFilter === "All cities";
    const fromQuery = noneSelected ? filterOptionsData?.areas || [] : [];
    const fromMaster = allMasterStores.filter(matches).map((s) => s.area || "");
    const fromCurrent = stores.filter(matches).map((s) => s.area || "");
    return dedupeCaseInsensitive([...fromQuery, ...fromMaster, ...fromCurrent]);
  }, [stateFilter, districtFilter, cityFilter, filterOptionsData?.areas, allMasterStores, stores]);

  return {
    availableStates,
    availableDistricts,
    availableCities,
    availableAreas,
  };
}
