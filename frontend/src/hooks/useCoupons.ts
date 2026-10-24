import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getCouponsApi,
  getCouponByIdApi,
  createCouponApi,
  updateCouponApi,
  deleteCouponApi,
  validateCouponApi,
  type CreateCouponPayload,
  type UpdateCouponPayload,
  type ValidateCouponPayload,
} from "@/lib/coupon-api";
import { toast } from "sonner";

export const COUPONS_QUERY_KEY = ["coupons"] as const;

/**
 * Hook to fetch coupons/offers list via TanStack Query (Rule 7 & Rule 10).
 */
export function useCouponsQuery(params: {
  page?: number;
  limit?: number;
  active?: "true" | "false" | "all";
  type?: "percent" | "flat" | "all";
  agency?: string;
  search?: string;
} = {}) {
  return useQuery({
    queryKey: [...COUPONS_QUERY_KEY, params],
    queryFn: () => getCouponsApi(params),
    staleTime: 1000 * 60, // 1 minute fresh cache
  });
}

/**
 * Hook to fetch single coupon details.
 */
export function useCouponDetailQuery(id: string | null) {
  return useQuery({
    queryKey: [...COUPONS_QUERY_KEY, "detail", id],
    queryFn: () => (id ? getCouponByIdApi(id) : null),
    enabled: Boolean(id),
  });
}

/**
 * Hook for Admin to create a new coupon code (Rule 7 & Rule 8).
 */
export function useCreateCouponMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateCouponPayload) => createCouponApi(payload),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: COUPONS_QUERY_KEY });
      toast.success(`Coupon code '${response.data.code}' created successfully!`);
    },
    onError: (error: any) => {
      const msg = error?.message || "Failed to create coupon";
      toast.error(msg);
    },
  });
}

/**
 * Hook for Admin to update an existing coupon (Rule 7 & Rule 8).
 */
export function useUpdateCouponMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateCouponPayload }) =>
      updateCouponApi(id, payload),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: COUPONS_QUERY_KEY });
      toast.success(`Coupon '${response.data.code}' updated successfully!`);
    },
    onError: (error: any) => {
      const msg = error?.message || "Failed to update coupon";
      toast.error(msg);
    },
  });
}

/**
 * Hook for Admin to delete a coupon (Rule 7 & Rule 8).
 */
export function useDeleteCouponMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteCouponApi(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: COUPONS_QUERY_KEY });
      toast.success("Coupon deleted successfully");
    },
    onError: (error: any) => {
      const msg = error?.message || "Failed to delete coupon";
      toast.error(msg);
    },
  });
}

/**
 * Hook for marketing person to validate and apply coupon to discount total order amount (Rule 7).
 */
export function useValidateCouponMutation() {
  return useMutation({
    mutationFn: (payload: ValidateCouponPayload) => validateCouponApi(payload),
    onSuccess: (response) => {
      toast.success(`Applied coupon '${response.data.code}' — Saved ₹${response.data.discount.toLocaleString("en-IN")}!`);
    },
    onError: (error: any) => {
      const msg = error?.message || "Coupon is invalid or cannot be applied";
      toast.error(msg);
    },
  });
}
