import { create } from "zustand";
import type { AuthUser } from "@/lib/api-client";

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setUser: (user: AuthUser | null) => void;
  setIsLoading: (loading: boolean) => void;
  clearUser: () => void;
}

/**
 * Zustand global store for client-side auth state (Rule 7).
 * Uses HTTP-only cookies on network layer — NO tokens or passwords in localStorage.
 */
export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  setUser: (user) =>
    set({
      user,
      isAuthenticated: !!user,
      isLoading: false,
    }),
  setIsLoading: (isLoading) => set({ isLoading }),
  clearUser: () =>
    set({
      user: null,
      isAuthenticated: false,
      isLoading: false,
    }),
}));
