import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getAuthStatus,
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
} from "@/lib/api-client";
import { useAuthStore } from "@/store/useAuthStore";
import { useEffect } from "react";

export const AUTH_KEYS = {
  status: ["auth", "status"] as const,
  me: ["auth", "me"] as const,
};

/**
 * TanStack Query hook to check if user model has existing users.
 * When count is 0, user model is empty and registration is mandatory.
 */
export function useAuthStatus() {
  return useQuery({
    queryKey: AUTH_KEYS.status,
    queryFn: getAuthStatus,
    staleTime: 1000 * 30, // 30 seconds
    retry: 1,
  });
}

/**
 * Hydrates current authenticated user from HTTP-only cookie.
 */
export function useCurrentUser() {
  const setUser = useAuthStore((s) => s.setUser);
  const setIsLoading = useAuthStore((s) => s.setIsLoading);

  const query = useQuery({
    queryKey: AUTH_KEYS.me,
    queryFn: getCurrentUser,
    staleTime: 1000 * 60 * 5, // 5 minutes
    retry: false,
  });

  useEffect(() => {
    if (query.isSuccess && query.data?.user) {
      setUser(query.data.user);
    } else if (query.isError) {
      setUser(null);
    }
    setIsLoading(query.isLoading);
  }, [query.data, query.isSuccess, query.isError, query.isLoading, setUser, setIsLoading]);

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
      }
      // Invalidate status and user queries
      queryClient.invalidateQueries({ queryKey: AUTH_KEYS.status });
      queryClient.invalidateQueries({ queryKey: AUTH_KEYS.me });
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
      }
      queryClient.invalidateQueries({ queryKey: AUTH_KEYS.me });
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
    onSuccess: () => {
      clearUser();
      queryClient.setQueryData(AUTH_KEYS.me, null);
      queryClient.invalidateQueries({ queryKey: AUTH_KEYS.me });
    },
  });
}
