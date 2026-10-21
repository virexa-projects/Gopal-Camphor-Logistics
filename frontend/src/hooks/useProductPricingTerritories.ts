import * as React from "react";
import { useStoreLocations } from "@/hooks/useStoreLocations";
import {
  usePricesQuery,
  usePriceFilterOptionsQuery,
  useBatchSavePricesMutation,
} from "@/hooks/usePrices";
import {
  ALL_AGENCIES,
  ALL_DISTRICTS,
  type RegionalPrice,
} from "@/lib/workspace-data";
import type { diffPriceRows } from "@/lib/price-rows";
import { toast } from "sonner";

interface UseProductPricingTerritoriesOptions {
  overridePrices?: RegionalPrice[] | undefined;
  overrideStates?: string[] | undefined;
  overrideDistricts?: string[] | undefined;
  overrideAgencies?: string[] | undefined;
  onApplyOverride?:
    | ((
        changes: ReturnType<typeof diffPriceRows>,
        productName: string,
        targetProductId?: string | undefined
      ) => void)
    | undefined;
  onSyncLocal?:
    | {
        addPrice: (price: RegionalPrice) => void;
        updatePrice: (price: RegionalPrice) => void;
        deletePrice: (id: string) => void;
      }
    | undefined;
}

/**
 * Custom hook to integrate live Pricing API, dynamic Store DB locations, and batch saving (Rule 1, Rule 2, Rule 7, Rule 10).
 */
export function useProductPricingTerritories(options: UseProductPricingTerritoriesOptions = {}) {
  const { states: storeStates, districts: storeDistricts, storeNames } = useStoreLocations();
  const priceFilterOptionsQuery = usePriceFilterOptionsQuery();
  const pricesQuery = usePricesQuery({ limit: 1000 });
  const batchSaveMutation = useBatchSavePricesMutation();

  // Resolved dynamic states strictly from Store DB API (Rule 7 & Rule 10)
  const priceStates = React.useMemo(() => {
    if (storeStates.length > 0) {
      return Array.from(new Set(storeStates)).filter(Boolean).sort();
    }
    if (options.overrideStates && options.overrideStates.length > 0) {
      return options.overrideStates;
    }
    return [];
  }, [options.overrideStates, storeStates]);

  // Resolved dynamic districts strictly from Store DB API (Rule 7 & Rule 10)
  const priceDistricts = React.useMemo(() => {
    if (storeDistricts.length > 0) {
      return Array.from(new Set(storeDistricts))
        .filter((d) => d && d !== ALL_DISTRICTS)
        .sort();
    }
    if (options.overrideDistricts && options.overrideDistricts.length > 0) {
      return options.overrideDistricts;
    }
    return [];
  }, [options.overrideDistricts, storeDistricts]);

  // Resolved dynamic agencies from Store DB (Retail / Store outlets) + Price DB (Rule 7 & Rule 10)
  const priceAgencies = React.useMemo(() => {
    const fromPrices = (priceFilterOptionsQuery.data?.agencies || []).filter(
      (a) => a && a !== ALL_AGENCIES && a !== "Local retail store"
    );
    const combined = Array.from(new Set([...storeNames, ...fromPrices])).filter(
      (a) => Boolean(a && a !== ALL_AGENCIES && a !== "Local retail store")
    );
    if (combined.length > 0) {
      return combined.sort();
    }
    if (options.overrideAgencies && options.overrideAgencies.length > 0) {
      return options.overrideAgencies.filter(
        (a) => a && a !== ALL_AGENCIES && a !== "Local retail store"
      );
    }
    return [];
  }, [options.overrideAgencies, storeNames, priceFilterOptionsQuery.data?.agencies]);

  // Live prices mapped for ProductPricesPanel
  const prices: RegionalPrice[] = React.useMemo(() => {
    if (pricesQuery.data?.data && pricesQuery.data.data.length > 0) {
      return pricesQuery.data.data.map((p) => ({
        id: p.id,
        productId: p.productId,
        state: p.state,
        district: p.district || ALL_DISTRICTS,
        agency: p.agency || ALL_AGENCIES,
        amount: p.amount,
        gstRate: p.gstRate,
      }));
    }
    return options.overridePrices || [];
  }, [pricesQuery.data, options.overridePrices]);

  // Handle batch price changes via live API
  const handleApplyPriceChanges = React.useCallback(
    async (
      changes: ReturnType<typeof diffPriceRows>,
      productName: string,
      targetProductId?: string
    ) => {
      if (options.onApplyOverride) {
        options.onApplyOverride(changes, productName, targetProductId);
        return;
      }
      if (!targetProductId) return;

      try {
        await batchSaveMutation.mutateAsync({
          productId: targetProductId,
          added: changes.added.map((a) => ({
            state: a.state,
            district: a.district || ALL_DISTRICTS,
            agency: a.agency || ALL_AGENCIES,
            amount: Number(a.amount) || 0,
            gstRate: Number(a.gstRate) || 0,
          })),
          updated: changes.updated
            .filter((u): u is typeof u & { id: string } => Boolean(u.id))
            .map((u) => ({
              id: u.id,
              state: u.state,
              district: u.district || ALL_DISTRICTS,
              agency: u.agency || ALL_AGENCIES,
              amount: Number(u.amount) || 0,
              gstRate: Number(u.gstRate) || 0,
            })),
          deleted: changes.deleted.map((id) => ({
            id,
            state: "",
            amount: 0,
          })),
        });

        // Sync with local workspace if callback provided
        if (options.onSyncLocal) {
          changes.added.forEach((a) => {
            options.onSyncLocal?.addPrice({
              ...a,
              id: `gen-${Math.random().toString(36).slice(2)}`,
            });
          });
          changes.updated.forEach((u) => {
            options.onSyncLocal?.updatePrice(u);
          });
          changes.deleted.forEach(options.onSyncLocal.deletePrice);
        }

        toast.success(`Pricing updated for ${productName}`);
      } catch (err: any) {
        console.error("Batch save error:", err);
        toast.error(err?.message || "Failed to save price changes");
      }
    },
    [options.onApplyOverride, options.onSyncLocal, batchSaveMutation]
  );

  return {
    prices,
    priceStates,
    priceDistricts,
    priceAgencies,
    handleApplyPriceChanges,
    isSaving: batchSaveMutation.isPending,
  };
}
