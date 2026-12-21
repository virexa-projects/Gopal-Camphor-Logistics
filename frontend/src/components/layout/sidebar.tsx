import * as React from "react";
import { Link } from "@tanstack/react-router";
import {
  Building2,
  LayoutDashboard,
  Package,
  TicketPercent,
  Store,
  UsersRound,
  ClipboardList,
  UserCircle,
  MapPin,
  ShieldCheck,
  X,
  type LucideIcon,
} from "lucide-react";

import { useCompanyInfo } from "@/hooks/useAuth";
import { usePendingDeviceCount } from "@/hooks/useDeviceAdmin";
import { SafeImage } from "@/components/ui/safe-image";

export type AdminSection =
  | "Dashboard"
  | "Products"
  | "Offers"
  | "Stores"
  | "Locations"
  | "Team"
  | "Orders"
  | "Devices"
  | "Company Profile";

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
    label: "Overview",
    items: [
      { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "Catalog",
    items: [
      { label: "Products", href: "/admin/products", icon: Package },
      { label: "Offers", href: "/admin/offers", icon: TicketPercent },
    ],
  },
  {
    label: "Field team",
    items: [
      { label: "Stores", href: "/admin/stores", icon: Store },
      { label: "Locations", href: "/admin/locations", icon: MapPin },
      { label: "Team", href: "/admin/team", icon: UsersRound },
      { label: "Orders", href: "/admin/orders", icon: ClipboardList },
    ],
  },
  {
    label: "Security",
    items: [
      { label: "Devices", href: "/admin/devices", icon: ShieldCheck },
    ],
  },
  {
    label: "Account",
    items: [
      { label: "Company Profile", href: "/admin/profile", icon: Building2 },
    ],
  },
] as const;

interface SidebarProps {
  section?: AdminSection;
  onSelectSection?: (section: AdminSection) => void;
  user: { name?: string; companyName?: string; phone: string; role?: string; photo?: string } | null;
  onSignOut: () => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

/**
 * Derives 2-letter uppercase initials from person name, falling back to role or 'AD'.
 */
function getUserInitials(name?: string, fallback = "AD"): string {
  if (!name || !name.trim()) return fallback;
  const parts = name.trim().split(/\s+/);
  const first = parts[0] || "";
  const second = parts[1] || "";
  if (parts.length >= 2 && first && second) {
    return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase();
  }
  return first.slice(0, 2).toUpperCase() || fallback;
}

/**
 * Standardizes phone number to Indian country prefix format (+91 XXXXXXXXXX).
 */
function formatPhoneNumber(phone?: string): string {
  if (!phone) return "";
  const cleaned = phone.trim();
  if (cleaned.startsWith("+")) return cleaned;
  return `+91 ${cleaned}`;
}

/**
 * Reusable Sidebar component for Admin and Management interfaces.
 * Provides sticky desktop navigation, live company branding, and mobile drawer toggle overlay (Rule 1, Rule 3, Rule 6).
 */
export function Sidebar({
  section,
  onSelectSection,
  user,
  onSignOut,
  isMobileOpen = false,
  onCloseMobile,
}: SidebarProps) {
  const { companyName: fallbackCompany, companyLogo: fallbackLogo } = useCompanyInfo();
  // Pending new-device requests badge (sidebar is only rendered inside the admin layout)
  const pendingDevices = usePendingDeviceCount().data ?? 0;
  const companyTitle = user?.companyName || fallbackCompany || "Gopal Karpooram";
  const companyLogo = fallbackLogo || "";

  // Logged-in person information (Name, Role, Number)
  const userRole = user?.role
    ? user.role.charAt(0).toUpperCase() + user.role.slice(1)
    : "Admin";
  const userPhone = user?.phone ? formatPhoneNumber(user.phone) : "";
  const displayName = user?.name?.trim() || userPhone || "Admin";
  const userInitials = getUserInitials(user?.name, userRole.slice(0, 2).toUpperCase());
  const userPhoto = user?.photo || "";

  // Listen for Escape key to close mobile drawer
  React.useEffect(() => {
    if (!isMobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseMobile?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobileOpen, onCloseMobile]);

  const renderContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col">
      {/* Brand Logo Header */}
      {isMobile ? (
        <div className="flex items-center justify-between pb-4 border-b border-sidebar-border">
          <Link
            to="/admin"
            onClick={onCloseMobile}
            className="flex items-center gap-2.5 rounded-lg transition-colors hover:bg-muted/60"
          >
            <SafeImage
              src={companyLogo}
              alt={companyTitle}
              className="size-9 shrink-0 rounded-md object-cover border border-border shadow-xs"
              fallback={
                <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground shadow-xs">
                  <span className="font-display text-xs font-bold">{companyTitle.slice(0, 2).toUpperCase()}</span>
                </span>
              }
            />
            <span className="min-w-0">
              <span className="block truncate font-display text-[13px] font-bold">{companyTitle}</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={onCloseMobile}
            title="Close menu"
            aria-label="Close navigation menu"
            className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : (
        <Link to="/admin" className="flex items-center gap-3 rounded-lg px-2 py-1 transition-colors hover:bg-muted/60">
          <SafeImage
            src={companyLogo}
            alt={companyTitle}
            className="size-10 shrink-0 rounded-md object-cover border border-border shadow-xs"
            fallback={
              <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground shadow-xs">
                <span className="font-display text-sm font-bold">{companyTitle.slice(0, 2).toUpperCase()}</span>
              </span>
            }
          />
          <span className="min-w-0">
            <span className="block truncate font-display text-[14px] font-bold">{companyTitle}</span>
          </span>
        </Link>
      )}

      {/* Nav Group List with direct URL routing */}
      <nav aria-label="Admin sections" className="mt-6 flex-1 overflow-y-auto pr-1">
        {ADMIN_NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-6 last:mb-0">
            <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground/70">
              {group.label}
            </p>
            <div className="flex flex-col gap-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.label}
                    to={item.href}
                    onClick={() => {
                      onSelectSection?.(item.label);
                      if (isMobile) onCloseMobile?.();
                    }}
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
                          {item.label === "Devices" && pendingDevices > 0 && (
                            <span
                              aria-label={`${pendingDevices} pending device requests`}
                              className="ml-auto rounded-full bg-destructive px-1.5 text-[10px] font-semibold text-destructive-foreground"
                            >
                              {pendingDevices}
                            </span>
                          )}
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
      <div className="mt-auto border-t border-sidebar-border pt-4">
        <div className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-2.5">
          <Link
            to="/admin/profile"
            onClick={() => {
              onSelectSection?.("Company Profile");
              if (isMobile) onCloseMobile?.();
            }}
            className="flex items-center gap-2.5 min-w-0 flex-1 hover:opacity-80 transition-opacity"
            title={`View Company Profile (${displayName})`}
          >
            <SafeImage
              src={userPhoto}
              alt={displayName}
              className="size-7 shrink-0 rounded-full object-cover border border-primary/20"
              fallback={
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">
                  {userInitials}
                </span>
              }
            />
            <span className="min-w-0">
              <span className="block truncate text-[11px] font-semibold capitalize">{displayName}</span>
              <span className="block truncate text-[10px] text-muted-foreground">
                {userRole} {userPhone ? `• ${userPhone}` : ""}
              </span>
            </span>
          </Link>
          <button
            type="button"
            onClick={onSignOut}
            className="text-[11px] font-medium text-muted-foreground hover:text-destructive transition-colors cursor-pointer shrink-0 pl-2"
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* 1. Desktop Permanent Sidebar (Hidden on mobile/tablet < 1024px) */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-full lg:w-[248px] lg:flex-col lg:border-r lg:border-sidebar-border lg:bg-sidebar lg:px-3 lg:py-5">
        {renderContent(false)}
      </aside>

      {/* 2. Mobile Drawer Overlay (Slide-over toggleable on mobile screens < 1024px) */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          {/* Dimmed backdrop */}
          <div
            className="fixed inset-0 bg-foreground/50 backdrop-blur-xs transition-opacity duration-300"
            onClick={onCloseMobile}
            aria-hidden="true"
          />

          {/* Drawer content */}
          <aside className="fixed inset-y-0 left-0 z-50 flex w-[280px] max-w-[85vw] flex-col border-r border-sidebar-border bg-sidebar p-4 shadow-2xl transition-transform duration-300 ease-in-out">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
