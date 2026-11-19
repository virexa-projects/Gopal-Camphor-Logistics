import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getStores,
  getStoreFilterOptions,
  createStore,
  updateStore,
  deleteStore,
  importStores,
  type CreateStorePayload,
  type UpdateStorePayload,
} from "@/lib/store-api";

export const STORES_QUERY_KEY = ["stores"] as const;
export const STORE_FILTER_OPTIONS_KEY = ["store-filter-options"] as const;

/**
 * Hook to fetch paginated and filtered store list via TanStack Query (Rule 7).
 */
export function useStoresQuery(params: {
  page?: number | undefined;
  limit?: number | undefined;
  search?: string | undefined;
  city?: string | undefined;
  state?: string | undefined;
  district?: string | undefined;
  type?: string | undefined;
  status?: string | undefined;
} = {}) {
  return useQuery({
    queryKey: [...STORES_QUERY_KEY, params],
    queryFn: () => getStores(params),
    staleTime: 1000 * 30, // 30 seconds cache
  });
}

/**
 * Hook to fetch distinct filter options for cities and states.
 */
export function useStoreFilterOptionsQuery() {
  return useQuery({
    queryKey: STORE_FILTER_OPTIONS_KEY,
    queryFn: () => getStoreFilterOptions(),
    staleTime: 1000 * 60 * 5, // 5 minutes cache
  });
}

/**
 * Hook to create a new store outlet.
 */
export function useCreateStoreMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateStorePayload) => createStore(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: STORES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: STORE_FILTER_OPTIONS_KEY });
    },
  });
}

/**
 * Hook to update store details.
 */
export function useUpdateStoreMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateStorePayload }) =>
      updateStore(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: STORES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: STORE_FILTER_OPTIONS_KEY });
    },
  });
}

/**
 * Hook to delete a store outlet.
 */
export function useDeleteStoreMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteStore(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: STORES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: STORE_FILTER_OPTIONS_KEY });
    },
  });
}

/**
 * Hook to import stores spreadsheet (Rule 1 & Rule 7).
 */
export function useImportStoresMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => importStores(file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: STORES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: STORE_FILTER_OPTIONS_KEY });
    },
  });
}
