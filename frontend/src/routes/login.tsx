import * as React from "react";
import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { LoginForm } from "@/components/auth/LoginForm";
import { useAuthStatus, useCurrentUser } from "@/hooks/useAuth";
import { useAuthStore } from "@/store/useAuthStore";
import { resolvePostLoginRedirect } from "@/lib/field-route-guard";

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
  // Avoid re-fetching /api/auth/me when just redirected from a route guard that already checked it
  useCurrentUser({ refetchOnMount: false });
  const didRedirectRef = React.useRef(false);
  const markFormRedirected = React.useCallback(() => {
    didRedirectRef.current = true;
  }, []);

  // Only show first-time registration if status query explicitly confirms 0 admins in DB.
  // Defaults to false so the login form renders instantly on refresh with zero loading screen flicker.
  const isInitialSetup = statusData !== undefined && statusData?.hasAdmin === false;

  // If already logged in when landing on /login, redirect away once based on role.
  // Active form logins set didRedirectRef via onSuccess before navigating to avoid double transitions.
  React.useEffect(() => {
    if (isAuthenticated && user && !didRedirectRef.current) {
      didRedirectRef.current = true;
      navigate({ to: resolvePostLoginRedirect(user, search.redirect) as never, replace: true });
    }
  }, [isAuthenticated, user, search.redirect, navigate]);

  return (
    <AuthLayout>
      {isInitialSetup ? (
        /* When NO admin exists in DB: Show Register directly */
        <RegisterForm isFirstUser={true} onSuccess={markFormRedirected} />
      ) : (
        /* Show Login directly without any blocking loading screen */
        <LoginForm redirectPath={search.redirect} onSuccess={markFormRedirected} />
      )}
    </AuthLayout>
  );
}
