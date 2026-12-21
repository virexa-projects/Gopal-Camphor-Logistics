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
    queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY, refetchType: "active" }),
    queryClient.invalidateQueries({ queryKey: PRODUCT_CATEGORIES_KEY, refetchType: "active" }),
    queryClient.invalidateQueries({ queryKey: STORES_QUERY_KEY, refetchType: "active" }),
    queryClient.invalidateQueries({ queryKey: STORE_FILTER_OPTIONS_KEY, refetchType: "active" }),
    queryClient.invalidateQueries({ queryKey: COUPONS_QUERY_KEY, refetchType: "active" }),
    queryClient.invalidateQueries({ queryKey: LOCATION_TREE_QUERY_KEY, refetchType: "active" }),
  ]);
}

const VISIBILITY_SYNC_COOLDOWN_MS = 60_000;

/**
 * Synchronization hook for Order Desk (Rule 1, Rule 2, Rule 7).
 * Relies on TanStack Query staleTime and WebSocket updates on mount, refreshing
 * active queries when returning to foreground after a 60s cooldown or manual sync.
 */
export function useOrderDeskSync() {
  const queryClient = useQueryClient();
  const [isSyncing, setIsSyncing] = useState(false);
  const lastSyncRef = useRef(Date.now());

  const syncAll = useCallback(
    async (showNotification = false) => {
      const now = Date.now();
      if (!showNotification && now - lastSyncRef.current < VISIBILITY_SYNC_COOLDOWN_MS) {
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
