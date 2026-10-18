import { describe, expect, it } from "vitest";
import { outletsForStore, storeNamesForCity } from "@/lib/store-selection";
import type { Store } from "@/lib/workspace-data";

const stores: Store[] = [
  { id: "peelamedu", name: "DMart", city: "Coimbatore", state: "Tamil Nadu", area: "Peelamedu", address: "Peelamedu, Coimbatore" },
  { id: "north", name: "DMart", city: "Coimbatore", state: "Tamil Nadu", area: "North", address: "North, Coimbatore" },
  { id: "chennai", name: "DMart", city: "Chennai", state: "Tamil Nadu", area: "Velachery", address: "Velachery, Chennai" },
  { id: "other", name: "Other store", city: "Coimbatore", state: "Tamil Nadu", area: "Central", address: "Central, Coimbatore" },
];

describe("store then address selection", () => {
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