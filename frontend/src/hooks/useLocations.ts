import { keepPreviousData, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getLocationsApi,
  getLocationTreeApi,
  createLocationApi,
  bulkCreateLocationsApi,
  quickAddLocationApi,
  updateLocationApi,
  deleteLocationApi,
  type CreateLocationPayload,
  type BulkCreateLocationPayload,
  type QuickAddLocationPayload,
  type UpdateLocationPayload,
} from "@/lib/location-api";
import { toast } from "sonner";
import { STORE_FILTER_OPTIONS_KEY } from "./useStores";

export const LOCATIONS_QUERY_KEY = ["locations"] as const;
export const LOCATION_TREE_QUERY_KEY = ["locations", "tree"] as const;

/**
 * Hook to fetch paginated master locations list via TanStack Query (Rule 7 & Rule 10).
 */
export function useLocationsQuery(params: {
  page?: number | undefined;
  limit?: number | undefined;
  state?: string | undefined;
  district?: string | undefined;
  search?: string | undefined;
  active?: "true" | "false" | "all" | undefined;
} = {}) {
  return useQuery({
    queryKey: [...LOCATIONS_QUERY_KEY, params],
    queryFn: () => getLocationsApi(params),
    staleTime: 1000 * 60 * 3, // 3 minutes fresh cache
    placeholderData: keepPreviousData,
  });
}

/**
 * Hook to fetch the complete Master Location tree (States, Districts, Cities hierarchy).
 * Sourced by all dropdowns across Pricing, Stores, Orders, and Catalog (Rule 3).
 */
export function useLocationTreeQuery() {
  return useQuery({
    queryKey: LOCATION_TREE_QUERY_KEY,
    queryFn: () => getLocationTreeApi(),
    staleTime: 1000 * 60 * 10, // 10 minutes cache
  });
}

/**
 * Hook for Admin to create a single Master Location entry (Rule 7 & Rule 8).
 */
export function useCreateLocationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateLocationPayload) => createLocationApi(payload),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: LOCATIONS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: LOCATION_TREE_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: STORE_FILTER_OPTIONS_KEY });
      toast.success(response.message || "Location created successfully");
    },
    onError: (error: unknown) => {
      toast.error(error instanceof Error ? error.message : "Failed to create location");
    },
  });
}

/**
 * Hook for Admin to bulk create Master Locations (Multiple cities under State & District) (Rule 7 & Rule 10).
 */
export function useBulkCreateLocationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: BulkCreateLocationPayload) => bulkCreateLocationsApi(payload),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: LOCATIONS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: LOCATION_TREE_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: STORE_FILTER_OPTIONS_KEY });
      toast.success(response.message || "Locations added successfully");
    },
    onError: (error: unknown) => {
      toast.error(error instanceof Error ? error.message : "Failed to add locations");
    },
  });
}

/**
 * Hook to quick-add new State, District, or City from ANY creatable dropdown
 * in product pricing, store drawer, or order booking (Rule 7 & Rule 8).
 */
export function useQuickAddLocationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: QuickAddLocationPayload) => quickAddLocationApi(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: LOCATIONS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: LOCATION_TREE_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: STORE_FILTER_OPTIONS_KEY });
    },
    onError: (error: unknown) => {
      console.warn("[QuickAddLocation Error]", error);
    },
  });
}

/**
 * Hook for Admin to update an existing Master Location record.
 */
export function useUpdateLocationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateLocationPayload }) =>
      updateLocationApi(id, payload),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: LOCATIONS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: LOCATION_TREE_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: STORE_FILTER_OPTIONS_KEY });
      toast.success(response.message || "Location updated successfully");
    },
    onError: (error: unknown) => {
      toast.error(error instanceof Error ? error.message : "Failed to update location");
    },
  });
}

/**
 * Hook for Admin to delete a Master Location record.
 */
export function useDeleteLocationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteLocationApi(id),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: LOCATIONS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: LOCATION_TREE_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: STORE_FILTER_OPTIONS_KEY });
      toast.success(response.message || "Location removed");
    },
    onError: (error: unknown) => {
      toast.error(error instanceof Error ? error.message : "Failed to delete location");
    },
  });
}
