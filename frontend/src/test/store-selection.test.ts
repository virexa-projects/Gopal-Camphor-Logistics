import { describe, expect, it } from "vitest";
import {
  outletsForStore,
  storeNamesForCity,
  statesFromStores,
  districtsForState,
  citiesForDistrict,
  storeNamesForHierarchy,
  outletsForHierarchy,
} from "@/lib/store-selection";
import type { Store } from "@/lib/workspace-data";

const stores: Store[] = [
  { id: "peelamedu", name: "DMart", city: "Coimbatore", district: "Coimbatore", state: "Tamil Nadu", area: "Peelamedu", address: "Peelamedu, Coimbatore" },
  { id: "north", name: "DMart", city: "Coimbatore", district: "Coimbatore", state: "Tamil Nadu", area: "North", address: "North, Coimbatore" },
  { id: "chennai", name: "DMart", city: "Chennai", district: "Chennai", state: "Tamil Nadu", area: "Velachery", address: "Velachery, Chennai" },
  { id: "other", name: "Other store", city: "Coimbatore", district: "Coimbatore", state: "Tamil Nadu", area: "Central", address: "Central, Coimbatore" },
  { id: "bengaluru", name: "Nilgiris", city: "Bengaluru", district: "Bengaluru Urban", state: "Karnataka", area: "Indiranagar", address: "Indiranagar, Bengaluru" },
];

describe("store hierarchy selection", () => {
  it("extracts distinct sorted states", () => {
    expect(statesFromStores(stores)).toEqual(["Karnataka", "Tamil Nadu"]);
  });

  it("extracts distinct sorted districts for a state", () => {
    expect(districtsForState(stores, "Tamil Nadu")).toEqual(["Chennai", "Coimbatore"]);
    expect(districtsForState(stores, "Karnataka")).toEqual(["Bengaluru Urban"]);
  });

  it("extracts distinct sorted cities for a district and state", () => {
    expect(citiesForDistrict(stores, "Tamil Nadu", "Coimbatore")).toEqual(["Coimbatore"]);
    expect(citiesForDistrict(stores, "Karnataka", "Bengaluru Urban")).toEqual(["Bengaluru"]);
  });

  it("extracts store names matching hierarchy", () => {
    expect(storeNamesForHierarchy(stores, "Tamil Nadu", "Coimbatore", "Coimbatore")).toEqual(["DMart", "Other store"]);
  });

  it("offers outlets for selected store name in hierarchy", () => {
    expect(outletsForHierarchy(stores, "Tamil Nadu", "Coimbatore", "Coimbatore", "DMart").map((s) => s.id)).toEqual(["peelamedu", "north"]);
  });
});

describe("store then address selection (legacy)", () => {
  it("shows a store name once even when it has multiple addresses", () => {
    expect(storeNamesForCity(stores, "Coimbatore")).toEqual(["DMart", "Other store"]);
  });
  it("offers only addresses belonging to the selected store and city", () => {
    expect(outletsForStore(stores, "Coimbatore", "DMart").map((store) => store.id)).toEqual(["peelamedu", "north"]);
  });
  it("does not offer addresses before a store is selected", () => {
    expect(outletsForStore(stores, "Coimbatore", "")).toEqual([]);
  });
});