import { keepPreviousData, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  createOrder,
  getOrders,
  getOrderDashboardAnalytics,
  updateOrderStatus,
  type ClientCreateOrderInput,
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
  store?: string | undefined;
  staffId?: string | undefined;
  city?: string | undefined;
  agency?: string | undefined;
  status?: string | undefined;
  from?: string | undefined;
  to?: string | undefined;
} = {}, options?: { enabled?: boolean | undefined }) {
  return useQuery({
    queryKey: [...ORDERS_QUERY_KEY, params],
    queryFn: () => getOrders(params),
    enabled: options?.enabled ?? true,
    staleTime: 1000 * 20, // 20 seconds cache (WebSocket notifies on new/updated orders)
    placeholderData: keepPreviousData,
  });
}

/**
 * Hook to fetch aggregated Admin Dashboard analytics via TanStack Query (Rule 7 & Rule 10).
 */
export function useOrderDashboardAnalyticsQuery(
  params: { from?: string | undefined; to?: string | undefined } = {}
) {
  return useQuery({
    queryKey: [...ORDERS_QUERY_KEY, "analytics", params],
    queryFn: () => getOrderDashboardAnalytics(params),
    staleTime: 1000 * 30,
    placeholderData: keepPreviousData,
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
    onError: (error: Error) => {
      const msg = error?.message || "Failed to submit order to server";
      toast.error(msg);
    },
  });
}

/**
 * Hook to update order status (Accept / Reject) with reason note (Rule 7 & Rule 8).
 */
export function useUpdateOrderStatusMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      status,
      rejectionReason,
    }: {
      id: string;
      status: "approved" | "rejected" | "pending";
      rejectionReason?: string;
    }) => updateOrderStatus(id, status, rejectionReason),
    onSuccess: (response, variables) => {
      queryClient.invalidateQueries({ queryKey: ORDERS_QUERY_KEY });
      if (variables.status === "approved") {
        toast.success(`Order ${response.data?.orderNumber || "GK"} accepted & approved!`);
      } else if (variables.status === "rejected") {
        toast.error(`Order ${response.data?.orderNumber || "GK"} rejected`);
      } else {
        toast.info(`Order status updated`);
      }
    },
    onError: (error: Error) => {
      const msg = error?.message || "Failed to update order status";
      toast.error(msg);
    },
  });
}

