import { useEffect, useState, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { PRODUCTS_QUERY_KEY, PRODUCT_CATEGORIES_KEY } from "./useProducts";
import { PRICES_QUERY_KEY, PRICE_FILTER_OPTIONS_KEY } from "./usePrices";
import { STORES_QUERY_KEY, STORE_FILTER_OPTIONS_KEY } from "./useStores";
import { COUPONS_QUERY_KEY } from "./useCoupons";
import { LOCATION_TREE_QUERY_KEY } from "./useLocations";
import { toast } from "sonner";

/**
 * Standalone query invalidation for Order Desk data (Rule 1 & Rule 7).
 * Invalidates all products, categories, prices, stores, offers, and locations.
 */
export async function invalidateOrderDeskQueries(queryClient: ReturnType<typeof useQueryClient>): Promise<void> {
  await Promise.allSettled([
    queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY, refetchType: "all" }),
    queryClient.invalidateQueries({ queryKey: PRODUCT_CATEGORIES_KEY, refetchType: "all" }),
    queryClient.invalidateQueries({ queryKey: PRICES_QUERY_KEY, refetchType: "all" }),
    queryClient.invalidateQueries({ queryKey: PRICE_FILTER_OPTIONS_KEY, refetchType: "all" }),
    queryClient.invalidateQueries({ queryKey: STORES_QUERY_KEY, refetchType: "all" }),
    queryClient.invalidateQueries({ queryKey: STORE_FILTER_OPTIONS_KEY, refetchType: "all" }),
    queryClient.invalidateQueries({ queryKey: COUPONS_QUERY_KEY, refetchType: "all" }),
    queryClient.invalidateQueries({ queryKey: LOCATION_TREE_QUERY_KEY, refetchType: "all" }),
  ]);
}

/**
 * Dedicated synchronization hook for Order Desk / (Rule 1, Rule 2, Rule 7).
 * Ensures that whenever marketing/sales staff navigate to or view http://localhost:5173/,
 * all products, prices, stores, offers, and territories are immediately re-fetched from MongoDB.
 */
export function useOrderDeskSync() {
  const queryClient = useQueryClient();
  const [isSyncing, setIsSyncing] = useState(false);

  const syncAll = useCallback(
    async (showNotification = false) => {
      try {
        setIsSyncing(true);
        await invalidateOrderDeskQueries(queryClient);
        if (showNotification) {
          toast.success("Catalog, prices and stores updated with latest server data.");
        }
      } catch (err) {
        console.warn("[OrderDeskSync] Background refresh notice:", err);
      } finally {
        setIsSyncing(false);
      }
    },
    [queryClient]
  );

  // 1. Trigger fresh fetch immediately whenever route / Order Desk is mounted
  useEffect(() => {
    void syncAll(false);
  }, [syncAll]);

  // 2. Trigger fresh fetch whenever field staff brings phone/tab back to active foreground
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void syncAll(false);
      }
    };
    window.addEventListener("focus", handleVisibility);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("focus", handleVisibility);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [syncAll]);

  return {
    isSyncing,
    syncNow: () => syncAll(true),
  };
}
