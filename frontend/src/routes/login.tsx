import * as React from "react";
import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { LoginForm } from "@/components/auth/LoginForm";
import { useAuthStatus, useCurrentUser } from "@/hooks/useAuth";
import { useAuthStore } from "@/store/useAuthStore";

import { AuthLayout } from "@/components/layout/auth-layout";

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

  // If already logged in, redirect away from /login based on role
  React.useEffect(() => {
    if (isAuthenticated && user) {
      if (user.role === "marketing" || user.role !== "admin") {
        navigate({ to: "/", replace: true });
      } else if (search.redirect && !search.redirect.startsWith("/login")) {
        navigate({ to: search.redirect as any, replace: true });
      } else {
        navigate({ to: "/admin", replace: true });
      }
    }
  }, [isAuthenticated, user, search.redirect, navigate]);

  return (
    <AuthLayout title="Gopal Karpooram Logistics">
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
    </AuthLayout>
  );
}
