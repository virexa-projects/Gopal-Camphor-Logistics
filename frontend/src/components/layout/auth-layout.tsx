import * as React from "react";
import { useCompanyInfo } from "@/hooks/useAuth";

interface AuthLayoutProps {
  title?: string;
  logo?: string;
  subtitle?: string;
  children: React.ReactNode;
}

/**
 * Reusable authentication layout wrapper for sign-in, registration, and onboarding flows.
 * Provides consistent dynamic branding (logo, business name, tagline), responsive card layout, and centered alignment.
 */
export function AuthLayout({
  title,
  logo,
  subtitle,
  children,
}: AuthLayoutProps) {
  const { companyName, companyLogo, companyTagline } = useCompanyInfo();
  const displayTitle = title || companyName || "Gopal Karpooram";
  const displayLogo = logo !== undefined ? logo : companyLogo;
  const displaySubtitle = subtitle !== undefined ? subtitle : companyTagline;

  const [imgError, setImgError] = React.useState(false);

  React.useEffect(() => {
    setImgError(false);
  }, [displayLogo]);

  const initials =
    (displayTitle || "GK")
      .split(" ")
      .filter(Boolean)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "GK";

  return (
    <main className="grid min-h-dvh place-items-center bg-secondary/30 px-4 py-8 sm:py-12">
      <div className="w-full max-w-md">
        {/* Brand Header with Live Business Logo & Name */}
        <div className="mb-6 flex flex-col items-center text-center">
          {displayLogo && !imgError ? (
            <img
              src={displayLogo}
              alt={displayTitle}
              onError={() => setImgError(true)}
              className="size-16 rounded-2xl object-cover border border-border shadow-xs"
            />
          ) : (
            <div className="grid size-16 place-items-center rounded-2xl bg-primary text-xl font-bold text-primary-foreground shadow-xs">
              {initials}
            </div>
          )}
          <h1 className="mt-3.5 font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            {displayTitle}
          </h1>
          {displaySubtitle && (
            <p className="mt-1 text-xs text-muted-foreground max-w-xs">
              {displaySubtitle}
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
