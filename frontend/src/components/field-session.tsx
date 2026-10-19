import { useEffect } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ClipboardList, LogOut, Wallet } from "lucide-react";
import { useWorkspaceData, type StaffMember } from "@/lib/workspace-data";
import { useAuthStore } from "@/store/useAuthStore";
import { useQueryClient } from "@tanstack/react-query";
import { AUTH_KEYS, useCurrentUser, useLogoutMutation } from "@/hooks/useAuth";

/** Returns the signed-in staff member, supporting both real backend auth and workspace sessions. */
export function useRequireStaff(): StaffMember | null {
  const { sessionReady, currentStaff } = useWorkspaceData();
  const { user, isAuthenticated, isLoading } = useAuthStore();
  const navigate = useNavigate();
  useCurrentUser();

  useEffect(() => {
    if (!isLoading && sessionReady && !isAuthenticated && !currentStaff) {
      navigate({ to: "/login", replace: true });
    }
  }, [isLoading, sessionReady, isAuthenticated, currentStaff, navigate]);

  if (isAuthenticated && user) {
    return {
      id: user.id || "staff-user",
      name: user.name || "Field Marketing",
      email: `${user.phone}@gk.com`,
      phone: user.phone,
      password: "",
      role: "Marketing person",
      agency: "All agencies",
      permissions: ["Create orders", "View catalog", "Edit expenses"],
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
  const navigate = useNavigate();

  return async () => {
    // 1. Immediately clear workspace staff session
    signOut();
    // 2. Clear client-side Zustand auth state
    clearUser();
    // 3. Reset TanStack Query cache for me query so login page doesn't auto-redirect back
    queryClient.setQueryData(AUTH_KEYS.me, null);
    queryClient.removeQueries({ queryKey: AUTH_KEYS.me });

    // 4. Request backend to clear HTTP-only cookie
    try {
      await logoutMutation.mutateAsync();
    } catch {
      // Backend may be offline or already unauthenticated, continue cleanly
    } finally {
      clearUser();
      queryClient.setQueryData(AUTH_KEYS.me, null);
      queryClient.removeQueries({ queryKey: AUTH_KEYS.me });
      window.location.href = "/login";
    }
  };
}

/** Compact phone top-bar actions: switch between order and expenses, sign out. */
export function FieldMobileActions({ current = "order" }: { current?: "order" | "expenses" }) {
  const handleSignOut = useSignOut();
  const pill = "flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground";
  return (
    <div className="flex items-center gap-1.5">
      {current === "order" ? (
        <Link to="/expenses" className={pill}><Wallet className="size-3.5" /> Expenses</Link>
      ) : (
        <Link to="/" className={pill}><ClipboardList className="size-3.5" /> New order</Link>
      )}
      <button type="button" onClick={handleSignOut} aria-label="Sign out" title="Sign out" className="grid size-9 place-items-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground">
        <LogOut className="size-3.5" />
      </button>
    </div>
  );
}
