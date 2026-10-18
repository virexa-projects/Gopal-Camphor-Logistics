import * as React from "react";
import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { LoginForm } from "@/components/auth/LoginForm";
import { useAuthStatus, useCurrentUser } from "@/hooks/useAuth";
import { useAuthStore } from "@/store/useAuthStore";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
    const redirect = typeof search["redirect"] === "string" ? search["redirect"] : undefined;
    return redirect ? { redirect } : {};
  },
  head: () => ({
    meta: [
      { title: "Sign In | Gopal Karpooram" },
      {
        name: "description",
        content: "Secure role-based authentication portal for Gopal Karpooram Logistics and Field Sales.",
      },
      { property: "og:title", content: "Sign In | Gopal Karpooram" },
      { property: "og:type", content: "website" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const search = useSearch({ from: "/login" });
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthStore();
  const { data: statusData, isLoading: isStatusLoading } = useAuthStatus();
  useCurrentUser(); // Hydrate session from HTTP-only cookie

  // Check if an admin already exists in the database
  const hasAdmin = statusData?.hasAdmin ?? false;
  const isInitialSetup = !isStatusLoading && !hasAdmin;

  // If already logged in, redirect away from /login
  React.useEffect(() => {
    if (isAuthenticated && user) {
      if (search.redirect) {
        navigate({ to: search.redirect as any, replace: true });
      } else if (user.role === "admin") {
        navigate({ to: "/admin", replace: true });
      } else {
        navigate({ to: "/", replace: true });
      }
    }
  }, [isAuthenticated, user, search.redirect, navigate]);

  return (
    <main className="grid min-h-dvh place-items-center bg-secondary/30 px-4 py-8 sm:py-12">
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="grid size-12 place-items-center rounded-xl bg-primary text-base font-bold text-primary-foreground shadow-sm">
            GK
          </div>
          <h1 className="mt-3 font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Gopal Karpooram Logistics
          </h1>
        </div>

        {/* Auth Card Container */}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
          {/* Status Loading */}
          {isStatusLoading ? (
            <div className="py-12 text-center text-xs text-muted-foreground">
              <div className="mx-auto mb-3 size-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              Verifying system status...
            </div>
          ) : isInitialSetup ? (
            /* When NO admin exists in DB: Show Register directly */
            <RegisterForm isFirstUser={true} />
          ) : (
            /* When admin already exists in DB: Register tab is HIDDEN; Show Login only */
            <LoginForm redirectPath={search.redirect} />
          )}
        </div>
      </div>
    </main>
  );
}
