import { create } from "zustand";
import type { AuthUser } from "@/lib/api-client";

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  hydrateFromStorage: () => void;
  setUser: (user: AuthUser | null) => void;
  setIsLoading: (loading: boolean) => void;
  clearUser: () => void;
}

const USER_STORAGE_KEY = "gk_auth_user";

function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

/**
 * Zustand global store for client-side auth state (Rule 7).
 * Uses SSR-matched initial state (`null`) and hydrates cached profile cleanly on client mount
 * to avoid React SSR hydration mismatches.
 */
export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  hydrateFromStorage: () => {
    const stored = getStoredUser();
    if (stored) {
      set({ user: stored, isAuthenticated: true, isLoading: false });
    } else {
      set({ isLoading: false });
    }
  },
  setUser: (user) => {
    try {
      if (typeof window !== "undefined") {
        if (user) {
          window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
        } else {
          window.localStorage.removeItem(USER_STORAGE_KEY);
        }
      }
    } catch {
      // Ignore localStorage errors
    }
    set({
      user,
      isAuthenticated: !!user,
      isLoading: false,
    });
  },
  setIsLoading: (isLoading) => set({ isLoading }),
  clearUser: () => {
    try {
      if (typeof window !== "undefined") {
        window.localStorage.removeItem(USER_STORAGE_KEY);
      }
    } catch {
      // Ignore localStorage errors
    }
    set({
      user: null,
      isAuthenticated: false,
      isLoading: false,
    });
  },
}));
