import * as React from "react";
import { useStoreFilterOptionsQuery } from "./useStores";
import { useWorkspaceData } from "@/lib/workspace-data";

export interface StoreLocationsResult {
  states: string[];
  districts: string[];
  cities: string[];
  storeNames: string[];
  isLoading: boolean;
  isFetching: boolean;
  refetch: () => void;
}

/**
 * External shared library hook for dynamic State, City, and District listings (Rule 3).
 * Sourced directly from Store DB via GET /api/stores/filter-options with offline fallback.
 * Can be reused across Pricing, Stores, Orders, and any other screen requiring location master lists.
 */
export function useStoreLocations(): StoreLocationsResult {
  const filterQuery = useStoreFilterOptionsQuery();
  const ws = useWorkspaceData();

  const states = React.useMemo(() => {
    if (filterQuery.data?.states && filterQuery.data.states.length > 0) {
      return filterQuery.data.states;
    }
    const wsStates = ws.stores
      .map((s) => s.state)
      .filter((st): st is string => Boolean(st && st.trim()));
    return Array.from(new Set(wsStates)).sort();
  }, [filterQuery.data?.states, ws.stores]);

  const cities = React.useMemo(() => {
    if (filterQuery.data?.cities && filterQuery.data.cities.length > 0) {
      return filterQuery.data.cities;
    }
    const wsCities = ws.stores
      .map((s) => s.city)
      .filter((c): c is string => Boolean(c && c.trim()));
    return Array.from(new Set(wsCities)).sort();
  }, [filterQuery.data?.cities, ws.stores]);

  const districts = React.useMemo(() => {
    if (filterQuery.data?.districts && filterQuery.data.districts.length > 0) {
      return filterQuery.data.districts;
    }
    const wsDistricts = ws.stores
      .map((s) => s.district)
      .filter((d): d is string => Boolean(d && d.trim()));
    return Array.from(new Set(wsDistricts)).sort();
  }, [filterQuery.data?.districts, ws.stores]);

  const storeNames = React.useMemo(() => {
    if (filterQuery.data?.names && filterQuery.data.names.length > 0) {
      return filterQuery.data.names;
    }
    const wsNames = ws.stores
      .map((s) => s.name)
      .filter((n): n is string => Boolean(n && n.trim()));
    return Array.from(new Set(wsNames)).sort();
  }, [filterQuery.data?.names, ws.stores]);

  return {
    states,
    districts,
    cities,
    storeNames,
    isLoading: filterQuery.isLoading,
    isFetching: filterQuery.isFetching,
    refetch: () => {
      void filterQuery.refetch();
    },
  };
}
