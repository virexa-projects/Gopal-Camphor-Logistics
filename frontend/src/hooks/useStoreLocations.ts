import * as React from "react";
import { useStoreFilterOptionsQuery } from "./useStores";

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
 * Sourced directly from Store DB via GET /api/stores/filter-options.
 * Can be reused across Pricing, Stores, Orders, and any other screen requiring location master lists.
 */
export function useStoreLocations(): StoreLocationsResult {
  const filterQuery = useStoreFilterOptionsQuery();

  const states = React.useMemo(() => {
    return filterQuery.data?.states || [];
  }, [filterQuery.data?.states]);

  const cities = React.useMemo(() => {
    return filterQuery.data?.cities || [];
  }, [filterQuery.data?.cities]);

  const districts = React.useMemo(() => {
    return filterQuery.data?.districts || [];
  }, [filterQuery.data?.districts]);

  const storeNames = React.useMemo(() => {
    return filterQuery.data?.names || [];
  }, [filterQuery.data?.names]);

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
