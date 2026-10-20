import { useEffect, useMemo, useRef, useState } from "react";
import {
  statesFromStores,
  districtsForState,
  citiesForDistrict,
  storeNamesForHierarchy,
  outletsForHierarchy,
} from "@/lib/store-selection";
import type { RegionalPrice, Store } from "@/lib/workspace-data";

interface UseOrderStoreSelectionOptions {
  stores: Store[];
  prices: RegionalPrice[];
  filterStates?: string[] | undefined;
  urlStoreId?: string | undefined;
  onSyncStoreId: (storeId?: string) => void;
}

/**
 * Custom hook to manage cascading hierarchical store selection and sync selected store
 * with URL search params (Rule 1, Rule 2, Rule 7 - Zero localStorage).
 */
export function useOrderStoreSelection({
  stores,
  prices,
  filterStates,
  urlStoreId,
  onSyncStoreId,
}: UseOrderStoreSelectionOptions) {
  // Track whether we are hydrating an existing store from the URL on initial mount/reload
  const isHydratingRef = useRef(Boolean(urlStoreId));

  const states = useMemo(() => {
    if (filterStates?.length) return filterStates;
    return statesFromStores(stores);
  }, [filterStates, stores]);
  const [state, setState] = useState("");

  const districts = useMemo(() => (state ? districtsForState(stores, state) : []), [stores, state]);
  const [district, setDistrict] = useState("");

  const cities = useMemo(
    () => (state && district ? citiesForDistrict(stores, state, district) : []),
    [stores, state, district],
  );
  const [city, setCity] = useState("");

  const storeNames = useMemo(
    () => (state && district && city ? storeNamesForHierarchy(stores, state, district, city) : []),
    [stores, state, district, city],
  );
  const [storeName, setStoreName] = useState("");

  const storeOutlets = useMemo(
    () => (state && district && city && storeName ? outletsForHierarchy(stores, state, district, city, storeName) : []),
    [stores, state, district, city, storeName],
  );
  const [storeId, setStoreId] = useState(() => urlStoreId || "");

  // Automatically auto-fill store address whenever storeName is chosen or store outlets update
  useEffect(() => {
    // Never wipe storeId while still hydrating initial store from URL
    if (isHydratingRef.current) return;

    if (storeName && storeOutlets.length > 0) {
      const exists = storeOutlets.some((outlet) => outlet.id === storeId);
      if (!exists) {
        const defaultOutlet = storeOutlets[0];
        if (defaultOutlet) {
          setStoreId(defaultOutlet.id);
          if (defaultOutlet.type) {
            setAgency(defaultOutlet.type.toLowerCase() === "store" ? "Store" : "Retail");
          }
        }
      }
    }
  }, [storeName, storeOutlets, storeId]);

  const selectedStore = useMemo(() => {
    if (!storeId) return undefined;
    return stores.find((store) => store.id === storeId) || storeOutlets.find((store) => store.id === storeId);
  }, [storeId, stores, storeOutlets]);

  // Agency options including "Retail", "Store", "All agencies" and custom price agencies
  const agencies = useMemo(() => {
    const list = new Set<string>(["Retail", "Store", "All agencies"]);
    for (const p of prices) if (p.agency) list.add(p.agency);
    return Array.from(list);
  }, [prices]);

  const [agency, setAgency] = useState("");

  // Read-only auto-assignment of Price List (Agency) strictly driven by outlet type
  useEffect(() => {
    if (!selectedStore?.type) {
      setAgency("");
      return;
    }
    const typeLower = selectedStore.type.toLowerCase();
    setAgency(typeLower === "store" ? "Store" : "Retail");
  }, [selectedStore?.id, selectedStore?.type]);

  // Hydrate store from URL search query (?storeId=...) on page reload (zero localStorage, Rule 7)
  useEffect(() => {
    if (!urlStoreId) {
      isHydratingRef.current = false;
      return;
    }

    if (stores.length > 0) {
      const matched = stores.find((s) => s.id === urlStoreId);
      if (matched) {
        if (matched.state) setState(matched.state);
        if (matched.district) setDistrict(matched.district);
        if (matched.city) setCity(matched.city);
        if (matched.name) setStoreName(matched.name);
        setStoreId(matched.id);
        if (matched.type) setAgency(matched.type.toLowerCase() === "store" ? "Store" : "Retail");
      }
      isHydratingRef.current = false;
    }
  }, [urlStoreId, stores]);

  // Sync selected storeId to URL search params so browser refresh preserves selected store without localStorage
  useEffect(() => {
    if (isHydratingRef.current) return;

    if (storeId !== (urlStoreId || "")) {
      onSyncStoreId(storeId || undefined);
    }
  }, [storeId, urlStoreId, onSyncStoreId]);

  const handleStateChange = (nextState: string) => {
    isHydratingRef.current = false;
    setState(nextState);
    setDistrict("");
    setCity("");
    setStoreName("");
    setStoreId("");
    setAgency("");
  };

  const handleDistrictChange = (nextDist: string) => {
    isHydratingRef.current = false;
    setDistrict(nextDist);
    setCity("");
    setStoreName("");
    setStoreId("");
    setAgency("");
  };

  const handleCityChange = (nextCity: string) => {
    isHydratingRef.current = false;
    setCity(nextCity);
    const availableStores = storeNamesForHierarchy(stores, state, district, nextCity);
    const singleStore = availableStores.length === 1 ? availableStores[0] : undefined;
    if (singleStore) {
      setStoreName(singleStore);
      const matching = outletsForHierarchy(stores, state, district, nextCity, singleStore);
      const first = matching[0];
      if (first) {
        setStoreId(first.id);
        if (first.type) {
          setAgency(first.type.toLowerCase() === "store" ? "Store" : "Retail");
        }
      }
    } else {
      setStoreName("");
      setStoreId("");
      setAgency("");
    }
  };

  const handleStoreNameChange = (nextStore: string) => {
    isHydratingRef.current = false;
    setStoreName(nextStore);
    const matching = outletsForHierarchy(stores, state, district, city, nextStore);
    const first = matching[0];
    if (first) {
      setStoreId(first.id);
      if (first.type) {
        setAgency(first.type.toLowerCase() === "store" ? "Store" : "Retail");
      }
    } else {
      setStoreId("");
      setAgency("");
    }
  };

  const handleStoreIdChange = (nextId: string) => {
    isHydratingRef.current = false;
    setStoreId(nextId);
    const matched = stores.find((s) => s.id === nextId) || storeOutlets.find((s) => s.id === nextId);
    if (matched) {
      if (matched.state) setState(matched.state);
      if (matched.district) setDistrict(matched.district);
      if (matched.city) setCity(matched.city);
      if (matched.name) setStoreName(matched.name);
      if (matched.type) {
        setAgency(matched.type.toLowerCase() === "store" ? "Store" : "Retail");
      }
    }
  };

  return {
    state,
    district,
    city,
    storeName,
    storeId,
    agency,
    states,
    districts,
    cities,
    storeNames,
    storeOutlets,
    selectedStore,
    agencies,
    onStateChange: handleStateChange,
    onDistrictChange: handleDistrictChange,
    onCityChange: handleCityChange,
    onStoreNameChange: handleStoreNameChange,
    onStoreIdChange: handleStoreIdChange,
    onAgencyChange: setAgency,
  };
}
