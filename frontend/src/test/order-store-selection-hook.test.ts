import { describe, expect, it, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useOrderStoreSelection } from "@/hooks/useOrderStoreSelection";
import type { Store, RegionalPrice } from "@/lib/workspace-data";

const sampleStores: Store[] = [
  {
    id: "6ad59f62c59cdcb052ffb8cc",
    name: "Murugan Stores",
    city: "Tiruppur",
    district: "Tiruppur",
    state: "Tamil Nadu",
    area: "Mannarai",
    address: "Mannarai, Tiruppur",
    type: "retail",
  },
  {
    id: "store-2",
    name: "Saravana Store",
    city: "Coimbatore",
    district: "Coimbatore",
    state: "Tamil Nadu",
    area: "Gandhipuram",
    address: "Gandhipuram, Coimbatore",
    type: "store",
  },
];

const samplePrices: RegionalPrice[] = [
  { id: "p1", productId: "camphor-1", state: "Tamil Nadu", agency: "Retail", amount: 100, gstRate: 5 },
];

describe("useOrderStoreSelection hydration on refresh", () => {
  it("initializes storeId from urlStoreId without immediately clearing the URL", () => {
    const onSyncStoreId = vi.fn();

    // Initial render where stores are not yet loaded (stores: [])
    const { result, rerender } = renderHook(
      ({ stores, urlStoreId }) =>
        useOrderStoreSelection({
          stores,
          prices: samplePrices,
          urlStoreId,
          onSyncStoreId,
        }),
      {
        initialProps: {
          stores: [] as Store[],
          urlStoreId: "6ad59f62c59cdcb052ffb8cc",
        },
      },
    );

    // Should retain initial storeId and NOT call onSyncStoreId(undefined)
    expect(result.current.storeId).toBe("6ad59f62c59cdcb052ffb8cc");
    expect(onSyncStoreId).not.toHaveBeenCalled();

    // Rerender when stores load from API
    rerender({
      stores: sampleStores,
      urlStoreId: "6ad59f62c59cdcb052ffb8cc",
    });

    // Should hydrate hierarchy details without wiping URL
    expect(result.current.storeId).toBe("6ad59f62c59cdcb052ffb8cc");
    expect(result.current.state).toBe("Tamil Nadu");
    expect(result.current.district).toBe("Tiruppur");
    expect(result.current.city).toBe("Tiruppur");
    expect(result.current.storeName).toBe("Murugan Stores");
    expect(result.current.agency).toBe("Retail");
    expect(onSyncStoreId).not.toHaveBeenCalled();
  });

  it("updates URL when user manually switches store", () => {
    const onSyncStoreId = vi.fn();

    const { result } = renderHook(() =>
      useOrderStoreSelection({
        stores: sampleStores,
        prices: samplePrices,
        urlStoreId: undefined,
        onSyncStoreId,
      }),
    );

    act(() => {
      result.current.onStoreIdChange("store-2");
    });

    expect(result.current.storeId).toBe("store-2");
    expect(result.current.agency).toBe("Store");
    expect(onSyncStoreId).toHaveBeenCalledWith("store-2");
  });
});
