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

const initialUser = getStoredUser();

/**
 * Zustand global store for client-side auth state (Rule 7).
 * Uses HTTP-only cookies on network layer — NO tokens or passwords in localStorage.
 * Non-sensitive user profile is cached locally to prevent flashes on Ctrl+R page refresh.
 */
export const useAuthStore = create<AuthState>((set) => ({
  user: initialUser,
  isAuthenticated: !!initialUser,
  isLoading: !initialUser,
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
