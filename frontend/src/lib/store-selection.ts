import type { Store } from "@/lib/workspace-data";

export function storeNamesForCity(stores: Store[], city: string) {
  return Array.from(new Set(stores.filter((store) => store.city === city).map((store) => store.name)));
}

export function outletsForStore(stores: Store[], city: string, storeName: string) {
  return stores.filter((store) => store.city === city && store.name === storeName);
}