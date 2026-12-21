import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getAuthStatus,
  getCompanyProfile,
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
  updateUserProfile,
  changeUserPassword,
  uploadProfilePhoto,
} from "@/lib/api-client";
import { useAuthStore } from "@/store/useAuthStore";
import { canViewOrderHistory } from "@/lib/role-access";
import { useEffect } from "react";

export const AUTH_KEYS = {
  status: ["auth", "status"] as const,
  me: ["auth", "me"] as const,
  company: ["auth", "company"] as const,
};

/**
 * TanStack Query hook to check if user model has existing users and fetch company branding.
 */
export function useAuthStatus() {
  return useQuery({
    queryKey: AUTH_KEYS.status,
    queryFn: getAuthStatus,
    staleTime: 1000 * 60 * 5, // 5 minutes
    retry: 1,
  });
}

/**
 * Public company profile query (Rule 10).
 */
export function useCompanyQuery(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: AUTH_KEYS.company,
    queryFn: getCompanyProfile,
    enabled: options?.enabled ?? true,
    staleTime: 1000 * 60 * 5, // 5 minutes
    retry: 1,
  });
}

/**
 * Reactive hook to get current company branding (name, logo, tagline)
 * across both admin console and field sales screens.
 */
export function useCompanyInfo() {
  const user = useAuthStore((s) => s.user);
  const hasAdminBranding = Boolean(user?.role === "admin" && user?.companyName);
  const companyQuery = useCompanyQuery({ enabled: !hasAdminBranding });

  const company = companyQuery.data?.company;
  const companyLogo = (user?.role === "admin" && user?.photo) || company?.logo || user?.photo || "";
  const companyName = (user?.role === "admin" && user?.companyName) || company?.name || user?.companyName || "Gopal Karpooram";
  const companyTagline = (user?.role === "admin" && user?.tagline) || company?.tagline || user?.tagline || "Field sales";

  return { companyName, companyLogo, companyTagline, isLoading: companyQuery.isLoading };
}

/**
 * Hydrates current authenticated user from HTTP-only cookie.
 */
export function useCurrentUser(options?: { refetchOnMount?: boolean | "always" }) {
  const setUser = useAuthStore((s) => s.setUser);
  const setIsLoading = useAuthStore((s) => s.setIsLoading);

  const query = useQuery({
    queryKey: AUTH_KEYS.me,
    queryFn: getCurrentUser,
    staleTime: 1000 * 60 * 5, // 5 minutes
    retry: false,
    refetchOnMount: options?.refetchOnMount ?? true,
  });

  useEffect(() => {
    if (query.isSuccess && query.data?.user) {
      setUser(query.data.user);
    } else if (query.isError && !query.isFetching) {
      setUser(null);
    }
    setIsLoading(query.isLoading);
  }, [query.data, query.isSuccess, query.isError, query.isFetching, query.isLoading, setUser, setIsLoading]);

  return query;
}

/**
 * Mutation hook for user registration.
 */
export function useRegisterMutation() {
  const queryClient = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);

  return useMutation({
    mutationFn: registerUser,
    onSuccess: (data) => {
      if (data.user) {
        setUser(data.user);
        queryClient.setQueryData(AUTH_KEYS.me, { success: true, user: data.user });
      }
      queryClient.invalidateQueries({ queryKey: AUTH_KEYS.status });
    },
  });
}

/**
 * Mutation hook for user login.
 */
export function useLoginMutation() {
  const queryClient = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);

  return useMutation({
    mutationFn: loginUser,
    onSuccess: (data) => {
      if (data.user) {
        setUser(data.user);
        // Immediately sync TanStack Query cache with the logged in user so other routes don't read stale error state
        queryClient.setQueryData(AUTH_KEYS.me, { success: true, user: data.user });
      }
    },
  });
}

/**
 * Mutation hook for logout.
 */
export function useLogoutMutation() {
  const queryClient = useQueryClient();
  const clearUser = useAuthStore((s) => s.clearUser);

  return useMutation({
    mutationFn: logoutUser,
    onSettled: () => {
      clearUser();
      queryClient.setQueryData(AUTH_KEYS.me, null);
      queryClient.removeQueries({ queryKey: AUTH_KEYS.me });
    },
  });
}

/**
 * Mutation hook to update user profile (Name, Address, Photo).
 * Synchronously syncs TanStack Query cache and Zustand store.
 */
export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);

  return useMutation({
    mutationFn: updateUserProfile,
    onSuccess: (data) => {
      if (data.user) {
        setUser(data.user);
        queryClient.setQueryData(AUTH_KEYS.me, { success: true, user: data.user });
      }
      queryClient.invalidateQueries({ queryKey: AUTH_KEYS.company });
      queryClient.invalidateQueries({ queryKey: AUTH_KEYS.status });
    },
  });
}

/**
 * Mutation hook to change user password with current password verification.
 */
export function useChangePasswordMutation() {
  return useMutation({
    mutationFn: changeUserPassword,
  });
}

/**
 * Mutation hook to upload avatar photo (Sharp WebP).
 */
export function useUploadProfilePhotoMutation() {
  return useMutation({
    mutationFn: uploadProfilePhoto,
  });
}

/**
 * Hook to determine if current user is part of the marketing team (Rule 8: RBAC Security).
 */
export function useIsMarketing(): boolean {
  const user = useAuthStore((s) => s.user);
  if (!user) return false;
  return user.role === "marketing";
}

/**
 * Whether the signed-in user may open the Order history module.
 * Marketing staff are blocked (see `canViewOrderHistory` in lib/role-access).
 */
export function useCanViewOrderHistory(): boolean {
  const role = useAuthStore((s) => s.user?.role);
  return canViewOrderHistory(role);
}


