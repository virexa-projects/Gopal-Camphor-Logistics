import * as React from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Package,
  Settings2,
  TicketPercent,
  Store,
  UsersRound,
  ClipboardList,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type AdminSection = "Products" | "Pricing" | "Offers" | "Stores" | "Team" | "Expenses" | "Orders";

export interface NavGroupItem {
  label: AdminSection;
  href: string;
  icon: LucideIcon;
}

export interface NavGroup {
  label: string;
  items: readonly NavGroupItem[];
}

export const ADMIN_NAV_GROUPS: readonly NavGroup[] = [
  {
    label: "Catalog",
    items: [
      { label: "Products", href: "/admin/products", icon: Package },
      { label: "Pricing", href: "/admin/pricing", icon: Settings2 },
      { label: "Offers", href: "/admin/offers", icon: TicketPercent },
    ],
  },
  {
    label: "Field team",
    items: [
      { label: "Stores", href: "/admin/stores", icon: Store },
      { label: "Team", href: "/admin/team", icon: UsersRound },
      { label: "Orders", href: "/admin/orders", icon: ClipboardList },
      { label: "Expenses", href: "/admin/expenses", icon: Wallet },
    ],
  },
] as const;

interface SidebarProps {
  section?: AdminSection;
  onSelectSection?: (section: AdminSection) => void;
  user: { name?: string; phone: string; role?: string } | null;
  onSignOut: () => void;
}

/**
 * Reusable Sidebar component for Admin and Management interfaces.
 * Provides consistent navigation hierarchy, active route indicators,
 * and authenticated user profile controls (Rule 3: Reusable components only).
 */
export function Sidebar({ section, onSelectSection, user, onSignOut }: SidebarProps) {
  return (
    <aside className="border-b border-sidebar-border bg-sidebar px-4 py-5 xl:sticky xl:top-0 xl:flex xl:h-screen xl:flex-col xl:border-b-0 xl:border-r xl:px-3">
      {/* Brand Logo Header */}
      <Link to="/" className="flex items-center gap-3 rounded-lg px-2 py-1 transition-colors hover:bg-muted/60">
        <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground shadow-xs">
          <span className="font-display text-sm font-bold">GK</span>
        </span>
        <span className="min-w-0">
          <span className="block truncate font-display text-[14px] font-bold">Gopal Karpooram</span>
          <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Admin setup
          </span>
        </span>
      </Link>

      {/* Nav Group List with direct URL routing */}
      <nav aria-label="Admin sections" className="mt-8 flex flex-wrap gap-x-2 gap-y-4 xl:mt-9 xl:block">
        {ADMIN_NAV_GROUPS.map((group) => (
          <div key={group.label} className="xl:mb-7 xl:last:mb-0">
            <p className="mb-2 hidden px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground/70 xl:block">
              {group.label}
            </p>
            <div className="flex flex-wrap gap-2 xl:flex-col xl:gap-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.label}
                    to={item.href}
                    onClick={() => onSelectSection?.(item.label)}
                    className="relative flex h-10 items-center gap-3 rounded-lg px-3 text-[13px] font-medium outline-none transition-colors text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring"
                    activeProps={{
                      className:
                        "relative flex h-10 items-center gap-3 rounded-lg px-3 text-[13px] font-medium outline-none transition-colors bg-primary/10 text-primary font-semibold focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                    }}
                  >
                    {({ isActive }) => {
                      const isCurrent = isActive || section === item.label;
                      return (
                        <>
                          {isCurrent && (
                            <span
                              aria-hidden="true"
                              className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary"
                            />
                          )}
                          <Icon className="size-4 shrink-0" />
                          <span>{item.label}</span>
                        </>
                      );
                    }}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer Navigation & Profile Pill */}
      <div className="mt-8 border-t border-sidebar-border pt-4 xl:mt-auto">
        <Link
          to="/"
          className="flex h-10 items-center gap-2.5 rounded-lg px-3 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft className="size-4 shrink-0" /> Back to order entry
        </Link>

        <div className="mt-3 flex items-center justify-between rounded-lg bg-muted/60 px-3 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">
              GK
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[11px] font-semibold">{user?.name || "Admin"}</span>
              <span className="block truncate text-[10px] text-muted-foreground">{user?.phone}</span>
            </span>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="text-[11px] font-medium text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </div>
    </aside>
  );
}
