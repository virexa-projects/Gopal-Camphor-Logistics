import * as React from "react";
import { useRouterState } from "@tanstack/react-router";
import { LogOut, Menu } from "lucide-react";

interface HeaderProps {
  section?: string;
  roleLabel?: string;
  user?: { name?: string; role?: string } | null;
  onSignOut?: () => void;
  rightSlot?: React.ReactNode;
  onToggleMobileSidebar?: () => void;
}

/**
 * Reusable Header component for management views.
 * Provides sticky breadcrumb navigation, live authorization badges, and user status indicators.
 */
export function Header({
  section,
  roleLabel = "Authenticated Admin",
  user,
  onSignOut,
  rightSlot,
  onToggleMobileSidebar,
}: HeaderProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const activeSection = React.useMemo(() => {
    if (section) return section;
    if (pathname.includes("/pricing")) return "Pricing";
    if (pathname.includes("/offers")) return "Offers";
    if (pathname.includes("/stores")) return "Stores";
    if (pathname.includes("/team")) return "Team";
    if (pathname.includes("/orders")) return "Orders";
    if (pathname.includes("/expenses")) return "Expenses";
    return "Products";
  }, [section, pathname]);

  return (
    <header className="sticky top-0 z-20 flex min-h-[66px] items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur md:px-8">
      {/* Breadcrumbs & Mobile Menu Toggle */}
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3 text-sm">
        {onToggleMobileSidebar && (
          <button
            type="button"
            onClick={onToggleMobileSidebar}
            title="Open menu"
            aria-label="Open navigation menu"
            className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground xl:hidden cursor-pointer"
          >
            <Menu className="size-4" />
          </button>
        )}
        <span className="grid size-7 shrink-0 place-items-center rounded-md bg-primary text-[10px] font-bold text-primary-foreground xl:hidden">
          GK
        </span>
        <span className="hidden text-muted-foreground sm:inline">Admin setup</span>
        <span className="hidden text-muted-foreground/50 sm:inline">/</span>
        <span className="truncate font-semibold text-foreground">{activeSection}</span>
      </div>

      {/* Right User / Action Badges */}
      <div className="flex items-center gap-2 sm:gap-3">
        {rightSlot}
        <span className="hidden text-xs font-medium text-muted-foreground md:inline">
          {roleLabel}
        </span>
        <span className="grid size-8 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">
          {user?.name ? user.name.slice(0, 2).toUpperCase() : "GK"}
        </span>
        {onSignOut && (
          <button
            type="button"
            onClick={onSignOut}
            title="Sign out"
            aria-label="Sign out"
            className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
          >
            <LogOut className="size-3.5" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        )}
      </div>
    </header>
  );
}
