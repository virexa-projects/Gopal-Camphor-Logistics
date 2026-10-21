import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getPrices,
  getPriceFilterOptions,
  createPrice,
  updatePrice,
  deletePrice,
  batchSavePrices,
  type CreatePricePayload,
  type UpdatePricePayload,
  type BatchSavePricesPayload,
} from "@/lib/price-api";

export const PRICES_QUERY_KEY = ["prices"] as const;
export const PRICE_FILTER_OPTIONS_KEY = ["price-filter-options"] as const;

/**
 * Hook to fetch paginated and filtered prices list via TanStack Query (Rule 7 & Rule 10).
 */
export function usePricesQuery(params: {
  page?: number | undefined;
  limit?: number | undefined;
  search?: string | undefined;
  productId?: string | undefined;
  state?: string | undefined;
  district?: string | undefined;
  agency?: string | undefined;
} = {}) {
  return useQuery({
    queryKey: [...PRICES_QUERY_KEY, params],
    queryFn: () => getPrices(params),
    staleTime: 1000 * 30, // 30 seconds fresh cache
  });
}

/**
 * Hook to fetch price filter options (states, districts, agencies).
 */
export function usePriceFilterOptionsQuery() {
  return useQuery({
    queryKey: PRICE_FILTER_OPTIONS_KEY,
    queryFn: () => getPriceFilterOptions(),
    staleTime: 1000 * 60 * 5, // 5 minutes cache
  });
}

/**
 * Hook to create a single price rule.
 */
export function useCreatePriceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreatePricePayload) => createPrice(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PRICES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: PRICE_FILTER_OPTIONS_KEY });
    },
  });
}

/**
 * Hook to update a price rule.
 */
export function useUpdatePriceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdatePricePayload }) =>
      updatePrice(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PRICES_QUERY_KEY });
    },
  });
}

/**
 * Hook to delete a price rule.
 */
export function useDeletePriceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deletePrice(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PRICES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: PRICE_FILTER_OPTIONS_KEY });
    },
  });
}

/**
 * Hook to save batch price changes for a product.
 */
export function useBatchSavePricesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: BatchSavePricesPayload) => batchSavePrices(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PRICES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: PRICE_FILTER_OPTIONS_KEY });
    },
  });
}
