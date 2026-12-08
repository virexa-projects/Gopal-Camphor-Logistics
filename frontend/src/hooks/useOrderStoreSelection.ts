import { useEffect, useMemo, useRef, useState } from "react";
import {
  statesFromStores,
  districtsForState,
  citiesForDistrict,
  storeNamesForHierarchy,
  outletsForHierarchy,
} from "@/lib/store-selection";
import type { RegionalPrice, Store } from "@/lib/workspace-data";
import { matchLocationName } from "@/lib/price-resolver";

interface UseOrderStoreSelectionOptions {
  stores: Store[];
  prices?: RegionalPrice[];
  filterStates?: string[] | undefined;
  urlStoreId?: string | undefined;
  onSyncStoreId: (storeId?: string) => void;
  assignedState?: string | undefined;
  assignedDistrict?: string | undefined;
}

/**
 * Custom hook to manage cascading hierarchical store selection and sync selected store
 * with URL search params (Rule 1, Rule 2, Rule 7 - Zero localStorage).
 */
export function useOrderStoreSelection({
  stores,
  prices = [],
  filterStates,
  urlStoreId,
  onSyncStoreId,
  assignedState,
  assignedDistrict,
}: UseOrderStoreSelectionOptions) {
  // Track whether we are hydrating an existing store from the URL on initial mount/reload
  const isHydratingRef = useRef(Boolean(urlStoreId));

  const assignedStatesList = useMemo(() => {
    return (assignedState || "").split(",").map((s) => s.trim()).filter(Boolean);
  }, [assignedState]);

  const assignedDistrictsList = useMemo(() => {
    return (assignedDistrict || "").split(",").map((d) => d.trim()).filter(Boolean);
  }, [assignedDistrict]);

  const states = useMemo(() => {
    if (assignedStatesList.length > 0) return assignedStatesList;
    if (filterStates?.length) return filterStates;
    return statesFromStores(stores);
  }, [assignedStatesList, filterStates, stores]);
  const [state, setState] = useState(() => assignedStatesList[0] || assignedState || "");

  const districts = useMemo(() => {
    const rawDistricts = state ? districtsForState(stores, state) : [];
    if (assignedDistrictsList.length > 0) {
      const filtered = rawDistricts.filter((d) => assignedDistrictsList.some((ad) => matchLocationName(ad, d)));
      return filtered.length > 0 ? filtered : assignedDistrictsList;
    }
    return rawDistricts;
  }, [assignedDistrictsList, stores, state]);
  const [district, setDistrict] = useState(() => assignedDistrictsList[0] || assignedDistrict || "");

  // Sync assigned territory if user changes or completes profile (only when not loading store from URL)
  useEffect(() => {
    if (!urlStoreId && assignedStatesList.length > 0 && !assignedStatesList.some((s) => matchLocationName(s, state))) {
      setState(assignedStatesList[0] || "");
    }
  }, [assignedStatesList, state, urlStoreId]);

  useEffect(() => {
    if (!urlStoreId && assignedDistrictsList.length > 0 && !assignedDistrictsList.some((d) => matchLocationName(d, district))) {
      setDistrict(assignedDistrictsList[0] || "");
    }
  }, [assignedDistrictsList, district, urlStoreId]);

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

  const [storeId, setStoreId] = useState(() => urlStoreId || "");

  const storeOutlets = useMemo(() => {
    if (!storeName) return [];
    let list = outletsForHierarchy(stores, state, district, city, storeName);
    if (list.length === 0) {
      list = stores.filter((s) => s.name?.trim().toLowerCase() === storeName.trim().toLowerCase());
    }
    // If a storeId is selected and matches an existing store, guarantee it is included in storeOutlets
    if (storeId) {
      const active = stores.find((s) => s.id === storeId || (s as any).code === storeId);
      if (active && !list.some((o) => o.id === active.id)) {
        list = [active, ...list];
      }
    }
    return list;
  }, [stores, state, district, city, storeName, storeId]);

  const selectedStore = useMemo(() => {
    if (!storeId) return undefined;
    return stores.find((store) => store.id === storeId) || storeOutlets.find((store) => store.id === storeId);
  }, [storeId, stores, storeOutlets]);

  // Agency options including "Agency", "Store", "All agencies" and custom price agencies
  const agencies = useMemo(() => {
    const list = new Set<string>(["Agency", "Store", "All agencies"]);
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
    setAgency(typeLower === "store" ? "Store" : "Agency");
  }, [selectedStore?.id, selectedStore?.type]);

  // Hydrate store from URL search query (?storeId=...) on page reload (zero localStorage, Rule 7)
  useEffect(() => {
    if (!urlStoreId) {
      isHydratingRef.current = false;
      return;
    }

    if (stores.length > 0) {
      const matched = stores.find(
        (s) => s.id === urlStoreId || (s as any).code === urlStoreId || (s as any)._id === urlStoreId,
      );
      if (matched) {
        if (matched.state) setState(matched.state);
        if (matched.district) setDistrict(matched.district);
        if (matched.city) setCity(matched.city);
        if (matched.name) setStoreName(matched.name);
        setStoreId(matched.id);
        if (matched.type) setAgency(matched.type.toLowerCase() === "store" ? "Store" : "Agency");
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

    const availableDistricts = districtsForState(stores, nextState);
    if (availableDistricts.length === 1) {
      const autoDist = availableDistricts[0]!;
      setDistrict(autoDist);
      const availableCities = citiesForDistrict(stores, nextState, autoDist);
      if (availableCities.length === 1) {
        const autoCity = availableCities[0]!;
        setCity(autoCity);
        const availableStores = storeNamesForHierarchy(stores, nextState, autoDist, autoCity);
        if (availableStores.length === 1) {
          const autoStore = availableStores[0]!;
          setStoreName(autoStore);
          const outlets = outletsForHierarchy(stores, nextState, autoDist, autoCity, autoStore);
          const targetOutlet = outlets[0] || stores.find((s) => s.name?.trim().toLowerCase() === autoStore.trim().toLowerCase());
          if (targetOutlet) {
            setStoreId(targetOutlet.id);
            if (targetOutlet.type) {
              setAgency(targetOutlet.type.toLowerCase() === "store" ? "Store" : "Agency");
            }
            onSyncStoreId(targetOutlet.id);
            return;
          }
        }
      }
      setCity("");
      setStoreName("");
      setStoreId("");
      setAgency("");
      onSyncStoreId(undefined);
      return;
    }

    setDistrict("");
    setCity("");
    setStoreName("");
    setStoreId("");
    setAgency("");
    onSyncStoreId(undefined);
  };

  const handleDistrictChange = (nextDist: string) => {
    isHydratingRef.current = false;
    setDistrict(nextDist);

    const availableCities = citiesForDistrict(stores, state, nextDist);
    if (availableCities.length === 1) {
      const autoCity = availableCities[0]!;
      setCity(autoCity);
      const availableStores = storeNamesForHierarchy(stores, state, nextDist, autoCity);
      if (availableStores.length === 1) {
        const autoStore = availableStores[0]!;
        setStoreName(autoStore);
        const outlets = outletsForHierarchy(stores, state, nextDist, autoCity, autoStore);
        const targetOutlet = outlets[0] || stores.find((s) => s.name?.trim().toLowerCase() === autoStore.trim().toLowerCase());
        if (targetOutlet) {
          setStoreId(targetOutlet.id);
          if (targetOutlet.type) {
            setAgency(targetOutlet.type.toLowerCase() === "store" ? "Store" : "Agency");
          }
          onSyncStoreId(targetOutlet.id);
          return;
        }
      }
      setStoreName("");
      setStoreId("");
      setAgency("");
      onSyncStoreId(undefined);
      return;
    }

    setCity("");
    setStoreName("");
    setStoreId("");
    setAgency("");
    onSyncStoreId(undefined);
  };

  const handleCityChange = (nextCity: string) => {
    isHydratingRef.current = false;
    setCity(nextCity);

    // Auto-select store and address if single store available in this city
    const availableStores = storeNamesForHierarchy(stores, state, district, nextCity);
    if (availableStores.length === 1) {
      const autoStore = availableStores[0]!;
      setStoreName(autoStore);
      const outlets = outletsForHierarchy(stores, state, district, nextCity, autoStore);
      const targetOutlet = outlets[0] || stores.find((s) => s.name?.trim().toLowerCase() === autoStore.trim().toLowerCase());
      if (targetOutlet) {
        setStoreId(targetOutlet.id);
        if (targetOutlet.type) {
          setAgency(targetOutlet.type.toLowerCase() === "store" ? "Store" : "Agency");
        }
        onSyncStoreId(targetOutlet.id);
        return;
      }
    }

    setStoreName("");
    setStoreId("");
    setAgency("");
    onSyncStoreId(undefined);
  };

  const handleStoreNameChange = (nextStore: string) => {
    isHydratingRef.current = false;
    setStoreName(nextStore);

    if (!nextStore) {
      setStoreId("");
      setAgency("");
      onSyncStoreId(undefined);
      return;
    }

    // Automatically select the store's address / outlet
    const matchingOutlets = outletsForHierarchy(stores, state, district, city, nextStore);
    const targetOutlet =
      matchingOutlets[0] ||
      stores.find(
        (s) =>
          s.name?.trim().toLowerCase() === nextStore.trim().toLowerCase() &&
          (!city || s.city?.trim().toLowerCase() === city.trim().toLowerCase()),
      ) ||
      stores.find((s) => s.name?.trim().toLowerCase() === nextStore.trim().toLowerCase());

    if (targetOutlet) {
      setStoreId(targetOutlet.id);
      if (targetOutlet.type) {
        setAgency(targetOutlet.type.toLowerCase() === "store" ? "Store" : "Agency");
      }
      if (!state && targetOutlet.state) setState(targetOutlet.state);
      if (!district && targetOutlet.district) setDistrict(targetOutlet.district);
      if (!city && targetOutlet.city) setCity(targetOutlet.city);
      onSyncStoreId(targetOutlet.id);
    } else {
      setStoreId("");
      setAgency("");
      onSyncStoreId(undefined);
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
        setAgency(matched.type.toLowerCase() === "store" ? "Store" : "Agency");
      }
    }
    onSyncStoreId(nextId || undefined);
  };

  const resetSelection = () => {
    isHydratingRef.current = false;
    setState(assignedStatesList.length === 1 ? (assignedStatesList[0] || "") : "");
    setDistrict(assignedDistrictsList.length === 1 ? (assignedDistrictsList[0] || "") : "");
    setCity("");
    setStoreName("");
    setStoreId("");
    setAgency("");
    onSyncStoreId(undefined);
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
    resetSelection,
  };
}
