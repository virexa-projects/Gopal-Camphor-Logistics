import * as React from "react";

interface AuthLayoutProps {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
}

/**
 * Reusable authentication layout wrapper for sign-in, registration, and onboarding flows.
 * Provides consistent branding, responsive card layout, and centered alignment.
 */
export function AuthLayout({
  title = "Gopal Karpooram Logistics",
  subtitle,
  children,
}: AuthLayoutProps) {
  return (
    <main className="grid min-h-dvh place-items-center bg-secondary/30 px-4 py-8 sm:py-12">
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="grid size-12 place-items-center rounded-xl bg-primary text-base font-bold text-primary-foreground shadow-sm">
            GK
          </div>
          <h1 className="mt-3 font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-1 text-xs text-muted-foreground max-w-xs">
              {subtitle}
            </p>
          )}
        </div>

        {/* Auth Card Shell */}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
          {children}
        </div>
      </div>
    </main>
  );
}
