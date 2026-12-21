import { useEffect, useState } from "react";
import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useAuthStore } from "@/store/useAuthStore";
import { AUTH_KEYS, useCurrentUser } from "@/hooks/useAuth";
import { getCurrentUser } from "@/lib/api-client";
import { useSignOut } from "@/components/field-session";
import { Shield } from "lucide-react";
import { Sidebar, Header } from "@/components/layout";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/admin")({
  beforeLoad: async ({ context, location }) => {
    // 0. Skip SSR redirect: On the server (SSR), relative client-side cookie fetch cannot run.
    // Allow the initial HTML shell to render and let client-side hydrate the session.
    if (typeof window === "undefined") {
      return;
    }

    // Verify server session via cached TanStack query instead of trusting stale localStorage
    let serverUser = null;
    try {
      const data = await context.queryClient.ensureQueryData({
        queryKey: AUTH_KEYS.me,
        queryFn: getCurrentUser,
        staleTime: 1000 * 60 * 5,
        retry: false,
      });
      serverUser = data?.user;
      if (serverUser) {
        useAuthStore.getState().setUser(serverUser);
      } else {
        useAuthStore.getState().clearUser();
      }
    } catch {
      serverUser = null;
      useAuthStore.getState().clearUser();
    }

    // If not an authenticated admin, redirect cleanly to login with return path
    if (!serverUser || serverUser.role !== "admin") {
      throw redirect({
        to: "/login",
        search: { redirect: location.href },
      });
    }
  },
  head: () => ({
    meta: [
      { title: "Catalog & team setup | Gopal Karpooram" },
      { name: "description", content: "Set up products, outlet lists, regional agency pricing and field staff access." },
      { property: "og:title", content: "Catalog & team setup | Gopal Karpooram" },
      { property: "og:description", content: "Set up products, outlet lists, regional agency pricing and field staff access." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminLayout,
});

/**
 * Route component for /admin.
 * Acts as the top-level authorization boundary and responsive layout shell for all admin modules.
 * Renders Sidebar and Header, and injects route-specific views via TanStack Router <Outlet />.
 */
function AdminLayout() {
  const navigate = useNavigate();
  const { user, isAuthenticated, isLoading } = useAuthStore();
  const userQuery = useCurrentUser({ refetchOnMount: false });
  const handleSignOut = useSignOut();
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Combine auth sources (Zustand store + TanStack Query cache) to prevent race conditions on direct navigation
  const currentUser = user || userQuery.data?.user;
  const isUserAuthenticated = isAuthenticated || Boolean(userQuery.data?.user);

  // 1. Redirect unauthenticated users to /login without forcing a full browser reload
  useEffect(() => {
    if (!isLoading && !userQuery.isLoading && !userQuery.isFetching && !isUserAuthenticated) {
      navigate({ to: "/login", replace: true });
    }
  }, [isLoading, userQuery.isLoading, userQuery.isFetching, isUserAuthenticated, navigate]);

  // 2. Loading state while session verification completes via HTTP-only cookie
  if ((isLoading || userQuery.isLoading) && !currentUser) {
    return (
      <main className="grid min-h-screen place-items-center bg-background px-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-xs text-muted-foreground">Verifying admin authorization...</p>
        </div>
      </main>
    );
  }

  // 3. Unauthenticated state: show redirecting indicator while browser transitions to /login
  if (!isUserAuthenticated) {
    return (
      <main className="grid min-h-screen place-items-center bg-background px-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-xs text-muted-foreground">Redirecting to login...</p>
        </div>
      </main>
    );
  }

  // 4. Authenticated but non-admin role: show privileges required message
  if (currentUser?.role !== "admin") {
    return (
      <main className="grid min-h-screen place-items-center bg-background px-4">
        <div className="max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-xs">
          <div className="mx-auto grid size-12 place-items-center rounded-xl bg-destructive/10 text-destructive">
            <Shield className="size-6" />
          </div>
          <h1 className="font-display text-lg font-bold text-foreground">
            Admin Privileges Required
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            Your account ({currentUser?.phone}) has the '{currentUser?.role}' role. Only authenticated 'admin' accounts can view or edit catalog and team masters.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link
              to="/"
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
            >
              Return to Field Orders
            </Link>
            <button
              type="button"
              onClick={() => setShowSignOutConfirm(true)}
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-xs font-semibold text-foreground hover:bg-accent cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>

        {/* Confirmation dialog when unauthorized user wants to sign out */}
        <AlertDialog open={showSignOutConfirm} onOpenChange={setShowSignOutConfirm}>
          <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl p-5 sm:p-6">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-base font-semibold sm:text-lg">
                Are you sure you want to sign out?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-xs text-muted-foreground sm:text-sm">
                You will be signed out of your session and redirected to the login page.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="mt-3 flex flex-row justify-end gap-2 sm:gap-2">
              <AlertDialogCancel className="mt-0 cursor-pointer text-xs sm:text-sm">
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                disabled={isSigningOut}
                onClick={async (e) => {
                  e.preventDefault();
                  setIsSigningOut(true);
                  try {
                    await handleSignOut();
                  } finally {
                    setIsSigningOut(false);
                    setShowSignOutConfirm(false);
                  }
                }}
                className="bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive/90 cursor-pointer text-xs sm:text-sm"
              >
                {isSigningOut ? "Signing out..." : "Sign out"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </main>
    );
  }

  // 5. Authenticated Admin Shell: mounts Sidebar, Header, and child views via <Outlet />
  return (
    <>
      <main className="fixed inset-0 overflow-hidden bg-background text-foreground">
        <div className="mx-auto grid h-full max-w-[1660px] grid-cols-1 lg:grid-cols-[248px_minmax(0,1fr)] overflow-hidden">
          <Sidebar
            user={currentUser || null}
            onSignOut={() => setShowSignOutConfirm(true)}
            isMobileOpen={isMobileSidebarOpen}
            onCloseMobile={() => setIsMobileSidebarOpen(false)}
          />

          <div className="flex h-full flex-col min-w-0 overflow-hidden">
            <Header
              user={currentUser || null}
              onSignOut={() => setShowSignOutConfirm(true)}
              onToggleMobileSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
            />

            <div className="flex-1 overflow-y-auto no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
              <div className="mx-auto max-w-[1250px] px-4 pb-12 pt-7 md:px-8 md:pt-9">
                <Outlet />
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Admin Sign Out Confirmation Dialog */}
      <AlertDialog open={showSignOutConfirm} onOpenChange={setShowSignOutConfirm}>
        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl p-5 sm:p-6">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-semibold sm:text-lg">
              Are you sure you want to sign out?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground sm:text-sm">
              You will be signed out of your Admin session and redirected to the login page.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-3 flex flex-row justify-end gap-2 sm:gap-2">
            <AlertDialogCancel className="mt-0 cursor-pointer text-xs sm:text-sm">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isSigningOut}
              onClick={async (e) => {
                e.preventDefault();
                setIsSigningOut(true);
                try {
                  await handleSignOut();
                } finally {
                  setIsSigningOut(false);
                  setShowSignOutConfirm(false);
                }
              }}
              className="bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive/90 cursor-pointer text-xs sm:text-sm"
            >
              {isSigningOut ? "Signing out..." : "Sign out"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}