import { createFileRoute, Link, useNavigate, Outlet } from "@tanstack/react-router";
import { useAuthStore } from "@/store/useAuthStore";
import { useCurrentUser, useLogoutMutation } from "@/hooks/useAuth";
import { Shield } from "lucide-react";
import { Sidebar, Header } from "@/components/layout";

export const Route = createFileRoute("/admin")({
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
  const logoutMutation = useLogoutMutation();
  useCurrentUser();

  // 1. Loading state while session verification completes via HTTP-only cookie
  if (isLoading) {
    return (
      <main className="grid min-h-screen place-items-center bg-background px-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-xs text-muted-foreground">Verifying admin authorization...</p>
        </div>
      </main>
    );
  }

  // 2. Access restriction: only authenticated users with the 'admin' role can enter
  if (!isAuthenticated || user?.role !== "admin") {
    return (
      <main className="grid min-h-screen place-items-center bg-background px-4">
        <div className="max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-xs">
          <div className="mx-auto grid size-12 place-items-center rounded-xl bg-destructive/10 text-destructive">
            <Shield className="size-6" />
          </div>
          <h1 className="mt-4 font-display text-lg font-bold text-foreground">
            {!isAuthenticated ? "Admin Authentication Required" : "Admin Privileges Required"}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {!isAuthenticated
              ? "You must sign in with an authenticated Admin account to access the management panel."
              : `Your account (${user?.phone}) has the '${user?.role}' role. Only authenticated 'admin' accounts can view or edit catalog and team masters.`}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {!isAuthenticated ? (
              <Link
                to="/login"
                search={{ redirect: "/admin" }}
                className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
              >
                Sign in to Admin
              </Link>
            ) : (
              <>
                <Link
                  to="/"
                  className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
                >
                  Return to Field Orders
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    logoutMutation.mutate(undefined, {
                      onSuccess: () => navigate({ to: "/login", search: { redirect: "/admin" } }),
                    });
                  }}
                  className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-xs font-semibold text-foreground hover:bg-accent"
                >
                  Sign Out
                </button>
              </>
            )}
          </div>
        </div>
      </main>
    );
  }

  // 3. Authenticated Admin Shell: mounts Sidebar, Header, and child views via <Outlet />
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto grid min-h-screen max-w-[1660px] grid-cols-1 xl:grid-cols-[248px_minmax(0,1fr)]">
        <Sidebar
          user={user}
          onSignOut={() => {
            logoutMutation.mutate(undefined, {
              onSuccess: () => navigate({ to: "/login", search: { redirect: "/admin" } }),
            });
          }}
        />

        <div className="min-w-0">
          <Header user={user} />

          <div className="mx-auto max-w-[1250px] px-4 pb-12 pt-7 md:px-8 md:pt-9">
            <Outlet />
          </div>
        </div>
      </div>
    </main>
  );
}