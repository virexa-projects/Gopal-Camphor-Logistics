import { useEffect, useState, useCallback, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { PRODUCTS_QUERY_KEY, PRODUCT_CATEGORIES_KEY } from "./useProducts";
import { STORES_QUERY_KEY, STORE_FILTER_OPTIONS_KEY } from "./useStores";
import { COUPONS_QUERY_KEY } from "./useCoupons";
import { LOCATION_TREE_QUERY_KEY } from "./useLocations";
import { toast } from "sonner";

/**
 * Standalone query invalidation for Order Desk data (Rule 1 & Rule 7).
 */
export async function invalidateOrderDeskQueries(queryClient: ReturnType<typeof useQueryClient>): Promise<void> {
  await Promise.allSettled([
    queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY, refetchType: "all" }),
    queryClient.invalidateQueries({ queryKey: PRODUCT_CATEGORIES_KEY, refetchType: "all" }),
    queryClient.invalidateQueries({ queryKey: STORES_QUERY_KEY, refetchType: "all" }),
    queryClient.invalidateQueries({ queryKey: STORE_FILTER_OPTIONS_KEY, refetchType: "all" }),
    queryClient.invalidateQueries({ queryKey: COUPONS_QUERY_KEY, refetchType: "all" }),
    queryClient.invalidateQueries({ queryKey: LOCATION_TREE_QUERY_KEY, refetchType: "all" }),
  ]);
}

const SYNC_COOLDOWN_MS = 5000;

/**
 * Synchronization hook for Order Desk (Rule 1, Rule 2, Rule 7).
 * Refreshes data on mount and when app returns to foreground, throttled with a 5s cooldown.
 */
export function useOrderDeskSync() {
  const queryClient = useQueryClient();
  const [isSyncing, setIsSyncing] = useState(false);
  const lastSyncRef = useRef(0);

  const syncAll = useCallback(
    async (showNotification = false) => {
      const now = Date.now();
      if (!showNotification && now - lastSyncRef.current < SYNC_COOLDOWN_MS) {
        return;
      }
      lastSyncRef.current = now;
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

  useEffect(() => {
    void syncAll(false);
  }, [syncAll]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void syncAll(false);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [syncAll]);

  return {
    isSyncing,
    syncNow: () => syncAll(true),
  };
}
