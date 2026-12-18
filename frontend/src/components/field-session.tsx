import { useEffect } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ClipboardList, History, LogOut } from "lucide-react";
import { useWorkspaceData, type StaffMember } from "@/lib/workspace-data";
import { useAuthStore } from "@/store/useAuthStore";
import { useOrderCartStore } from "@/store/useOrderCartStore";
import { useQueryClient } from "@tanstack/react-query";
import { useCanViewOrderHistory, useCurrentUser, useLogoutMutation } from "@/hooks/useAuth";
import { resolveStaffDisplayName } from "@/lib/staff-display";

/** Returns the signed-in non-admin field staff member, blocking Admin accounts back to /admin. */
export function useRequireStaff(): StaffMember | null {
  const { sessionReady, currentStaff } = useWorkspaceData();
  const { user, isAuthenticated, isLoading } = useAuthStore();
  const navigate = useNavigate();
  useCurrentUser();

  const isAdminSession =
    user?.role === "admin" || (!user && currentStaff?.role === "Admin");

  useEffect(() => {
    if (isAdminSession) {
      navigate({ to: "/admin", replace: true });
      return;
    }
    if (!isLoading && sessionReady && !isAuthenticated && !currentStaff) {
      navigate({ to: "/login", replace: true });
    }
  }, [isAdminSession, isLoading, sessionReady, isAuthenticated, currentStaff, navigate]);

  // Never grant a field-sales session handle to an Admin user
  if (isAdminSession) {
    return null;
  }

  if (isAuthenticated && user) {
    const roleTitle =
      user.role === "marketing"
        ? "Marketing person"
        : (user.role || "Marketing person");

    const agencyLabel =
      ("agency" in user && typeof user.agency === "string" ? user.agency : "") ||
      (user.district ? `${user.district}, ${user.state || ""}` : "All agencies");

    return {
      id: user.id || "staff-user",
      name: resolveStaffDisplayName(user.name, user.phone, "Field Marketing"),
      email: user.email || `${user.phone}@gk.com`,
      phone: user.phone,
      password: "",
      role: roleTitle as StaffMember["role"],
      agency: agencyLabel,
      permissions: ["Create orders", "View catalog"],
      status: "Active",
    };
  }

  return sessionReady ? currentStaff : null;
}

export function useSignOut() {
  const { signOut } = useWorkspaceData();
  const logoutMutation = useLogoutMutation();
  const clearUser = useAuthStore((s) => s.clearUser);
  const queryClient = useQueryClient();

  return async () => {
    // 1. Immediately clear workspace staff session & per-user cart/receipt/GPS cache
    signOut();
    useOrderCartStore.getState().clearCart();
    useOrderCartStore.getState().setActiveStoreId(null);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem("gopal_camphor_order_cart_v1");
        window.sessionStorage.removeItem("gk-last-saved-order");
        window.sessionStorage.removeItem("gk_active_gps_location");
      } catch {
        // Ignore storage errors
      }
    }
    // 2. Clear client-side Zustand auth state
    clearUser();
    // 3. Clear all cached TanStack queries (including auth and admin queries)
    queryClient.clear();

    // 4. Request backend to clear HTTP-only cookie
    try {
      await logoutMutation.mutateAsync();
    } catch {
      // Backend may be offline or already unauthenticated, continue cleanly
    } finally {
      clearUser();
      useOrderCartStore.getState().clearCart();
      queryClient.clear();
      window.location.replace("/login");
    }
  };
}

/** Compact phone top-bar actions: switch between new order and history, sign out. */
export function FieldMobileActions({ current = "order" }: { current?: "order" | "history" }) {
  const handleSignOut = useSignOut();
  const canViewHistory = useCanViewOrderHistory();
  const pill = "flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground";
  return (
    <div className="flex items-center gap-1.5">
      {current === "order" ? (
        canViewHistory && <Link to="/orders" className={pill}><History className="size-3.5" /> Orders</Link>
      ) : (
        <Link to="/" className={pill}><ClipboardList className="size-3.5" /> New order</Link>
      )}
      <button type="button" onClick={handleSignOut} aria-label="Sign out" title="Sign out" className="grid size-9 place-items-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground">
        <LogOut className="size-3.5" />
      </button>
    </div>
  );
}
