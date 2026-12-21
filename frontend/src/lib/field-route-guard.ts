import { redirect } from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/store/useAuthStore";
import { AUTH_KEYS } from "@/hooks/useAuth";
import { getCurrentUser } from "@/lib/api-client";
import { canViewOrderHistory } from "@/lib/role-access";

const FIELD_SALES_PATHS = new Set(["/", "/orders", "/account"]);

/**
 * Returns true when a URL or pathname targets a field-sales-only route.
 */
export function isFieldSalesPath(target?: string): boolean {
  if (!target) return false;
  try {
    const pathname = new URL(target, "http://localhost").pathname;
    return FIELD_SALES_PATHS.has(pathname);
  } catch {
    const pathname = target.split("?")[0]?.split("#")[0] || "";
    return FIELD_SALES_PATHS.has(pathname);
  }
}

/**
 * Resolves the post-login destination cleanly and synchronously:
 *  - Field-sales roles always land on "/".
 *  - Admin users land on a safe relative admin path, jumping straight to
 *    "/admin/dashboard" when targeting "/admin" or missing a redirect path so
 *    sign-in never bounces through an intermediate redirect route.
 */
export function resolvePostLoginRedirect(
  user?: { role?: string | null } | null,
  redirectPath?: string
): string {
  if (!user || user.role !== "admin") {
    return "/";
  }
  if (!redirectPath) {
    return "/admin/dashboard";
  }
  try {
    const base = typeof window !== "undefined" ? window.location.origin : "http://localhost";
    const parsed = new URL(redirectPath, base);
    if (
      /^https?:\/\//i.test(redirectPath) &&
      typeof window !== "undefined" &&
      parsed.origin !== window.location.origin
    ) {
      return "/admin/dashboard";
    }
    if (parsed.pathname.startsWith("/login") || isFieldSalesPath(parsed.pathname)) {
      return "/admin/dashboard";
    }
    if (parsed.pathname === "/admin" || parsed.pathname === "/admin/") {
      return "/admin/dashboard";
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}` || "/admin/dashboard";
  } catch {
    return "/admin/dashboard";
  }
}

/**
 * TanStack Router `beforeLoad` guard for field-sales routes (/, /orders, /account).
 * Immediately redirects authenticated Admin users away from field-sales views to /admin/dashboard.
 */
export async function redirectAdminFromFieldRoute(context?: {
  queryClient?: QueryClient;
}): Promise<void> {
  // Skip during SSR: HTTP-only auth cookie resides on the browser client
  if (typeof window === "undefined") {
    return;
  }

  const clientUser = useAuthStore.getState().user;
  if (clientUser) {
    if (clientUser.role === "admin") {
      throw redirect({ to: "/admin/dashboard", replace: true });
    }
    return;
  }

  if (!context?.queryClient) {
    return;
  }

  let serverUser = null;
  try {
    const data = await context.queryClient.ensureQueryData({
      queryKey: AUTH_KEYS.me,
      queryFn: getCurrentUser,
      staleTime: 1000 * 60 * 5,
      retry: false,
    });
    serverUser = data?.user ?? null;
    if (serverUser) {
      useAuthStore.getState().setUser(serverUser);
    }
  } catch {
    serverUser = null;
  }

  if (serverUser?.role === "admin") {
    throw redirect({ to: "/admin/dashboard", replace: true });
  }
}

/**
 * `beforeLoad` guard for /orders (Order history module).
 * Runs the admin redirect first, then sends marketing staff back to the
 * new-order screen because they are not allowed into Order history.
 */
export async function guardOrderHistoryRoute(context?: {
  queryClient?: QueryClient;
}): Promise<void> {
  await redirectAdminFromFieldRoute(context);
  if (typeof window === "undefined") return;
  // redirectAdminFromFieldRoute hydrates the store from /auth/me when needed
  const role = useAuthStore.getState().user?.role;
  if (!canViewOrderHistory(role)) {
    throw redirect({ to: "/", replace: true });
  }
}
