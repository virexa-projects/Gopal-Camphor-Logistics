import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  createOrder,
  getOrders,
  type ClientCreateOrderInput,
  type OrderItem,
} from "@/lib/order-api";
import { toast } from "sonner";

export const ORDERS_QUERY_KEY = ["orders"] as const;

/**
 * Hook to fetch paginated orders via TanStack Query (Rule 7 & Rule 10).
 */
export function useOrdersQuery(params: {
  page?: number | undefined;
  limit?: number | undefined;
  search?: string | undefined;
  storeId?: string | undefined;
  staffId?: string | undefined;
  city?: string | undefined;
  agency?: string | undefined;
  status?: string | undefined;
  from?: string | undefined;
  to?: string | undefined;
} = {}) {
  return useQuery({
    queryKey: [...ORDERS_QUERY_KEY, params],
    queryFn: () => getOrders(params),
    staleTime: 1000 * 30, // 30 seconds fresh cache
  });
}

/**
 * Hook to create a field sales order with Zod validation & TanStack Query mutation (Rule 7 & Rule 8).
 */
export function useCreateOrderMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: ClientCreateOrderInput) => createOrder(payload),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ORDERS_QUERY_KEY });
      toast.success(`Order ${response.data.orderNumber} placed successfully!`);
    },
    onError: (error: any) => {
      const msg = error?.message || "Failed to submit order to server";
      toast.error(msg);
    },
  });
}
