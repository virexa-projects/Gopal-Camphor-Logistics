import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { deviceAdminApi, type DevicePolicy } from "@/lib/device-auth-api";

/**
 * TanStack Query hooks for the admin device-authorization dashboard (Rule 7).
 * All keys live under ["devices"] so one invalidation refreshes every tab + the sidebar badge.
 */
export const DEVICE_KEYS = {
  all: ["devices"] as const,
  requests: (status: string) => ["devices", "requests", status] as const,
  list: (status: string) => ["devices", "list", status] as const,
  audit: ["devices", "audit"] as const,
  pendingCount: ["devices", "pending-count"] as const,
  policy: ["devices", "policy"] as const,
};

export function useDeviceRequests(status: string) {
  return useInfiniteQuery({
    queryKey: DEVICE_KEYS.requests(status),
    queryFn: ({ pageParam }) => deviceAdminApi.requests(status, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useDeviceList(status: string) {
  return useInfiniteQuery({
    queryKey: DEVICE_KEYS.list(status),
    queryFn: ({ pageParam }) => deviceAdminApi.devices(status, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useDeviceAudit() {
  return useInfiniteQuery({
    queryKey: DEVICE_KEYS.audit,
    queryFn: ({ pageParam }) => deviceAdminApi.audit(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/** Sidebar badge. Realtime DEVICE_* events invalidate it; polling is a slow fallback. */
export function usePendingDeviceCount(enabled = true) {
  return useQuery({
    queryKey: DEVICE_KEYS.pendingCount,
    queryFn: deviceAdminApi.pendingCount,
    enabled,
    refetchInterval: 60_000,
    select: (d) => d.count,
  });
}

export function useDevicePolicy() {
  return useQuery({ queryKey: DEVICE_KEYS.policy, queryFn: deviceAdminApi.policy, select: (d) => d.policy });
}

function useDeviceMutation<TVars, TData>(fn: (vars: TVars) => Promise<TData>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: DEVICE_KEYS.all }),
  });
}

export const useApproveDevice = () => useDeviceMutation((id: string) => deviceAdminApi.approve(id));
export const useRejectDevice = () =>
  useDeviceMutation(({ id, reason }: { id: string; reason: string }) => deviceAdminApi.reject(id, reason));
export const useRevokeDevice = () =>
  useDeviceMutation(({ id, reason }: { id: string; reason: string }) => deviceAdminApi.revoke(id, reason));
export const useAuthorizeReplacement = () => useDeviceMutation((userId: string) => deviceAdminApi.authorizeReplacement(userId));
export const useUpdateDevicePolicy = () => useDeviceMutation((p: Partial<DevicePolicy>) => deviceAdminApi.updatePolicy(p));
