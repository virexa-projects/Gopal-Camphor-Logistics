import * as React from "react";
import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { LoginForm } from "@/components/auth/LoginForm";
import { useAuthStatus, useCurrentUser } from "@/hooks/useAuth";
import { useAuthStore } from "@/store/useAuthStore";
import { isFieldSalesPath } from "@/lib/field-route-guard";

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
  const { data: statusData } = useAuthStatus();
  useCurrentUser(); // Hydrate session from HTTP-only cookie

  // Only show first-time registration if status query explicitly confirms 0 admins in DB.
  // Defaults to false so the login form renders instantly on refresh with zero loading screen flicker.
  const isInitialSetup = statusData !== undefined && statusData?.hasAdmin === false;

  // If already logged in, redirect away from /login based on role
  React.useEffect(() => {
    if (isAuthenticated && user) {
      if (user.role === "marketing" || user.role !== "admin") {
        navigate({ to: "/", replace: true });
      } else if (
        search.redirect &&
        !search.redirect.startsWith("/login") &&
        !isFieldSalesPath(search.redirect)
      ) {
        navigate({ to: search.redirect as any, replace: true });
      } else {
        navigate({ to: "/admin", replace: true });
      }
    }
  }, [isAuthenticated, user, search.redirect, navigate]);

  return (
    <AuthLayout>
      {isInitialSetup ? (
        /* When NO admin exists in DB: Show Register directly */
        <RegisterForm isFirstUser={true} />
      ) : (
        /* Show Login directly without any blocking loading screen */
        <LoginForm redirectPath={search.redirect} />
      )}
    </AuthLayout>
  );
}
