import * as React from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown, LogOut, Menu, Shield, UserCircle } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { useCompanyInfo } from "@/hooks/useAuth";
import { SafeImage } from "@/components/ui/safe-image";

interface HeaderProps {
  section?: string;
  roleLabel?: string;
  user?: { name?: string; companyName?: string; phone?: string; role?: string; photo?: string } | null;
  onSignOut?: () => void;
  rightSlot?: React.ReactNode;
  onToggleMobileSidebar?: () => void;
}

/**
 * Derives single uppercase initial character from person name or fallback.
 */
function getUserSingleInitial(name?: string, fallback = "A"): string {
  if (!name || !name.trim()) return fallback.charAt(0).toUpperCase();
  return name.trim().charAt(0).toUpperCase();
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
 * Reusable Header component for management views.
 * Provides sticky breadcrumb navigation, live authorization badges, and user status indicators.
 */
export function Header({
  section,
  roleLabel,
  user,
  onSignOut,
  rightSlot,
  onToggleMobileSidebar,
}: HeaderProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { companyName: fallbackCompany, companyLogo: fallbackLogo } = useCompanyInfo();
  const companyTitle = user?.companyName || fallbackCompany || "Gopal Karpooram";
  const brandLogo = fallbackLogo || "";

  // Logged-in person information (Name, Role, Number)
  const userRole = user?.role
    ? user.role.charAt(0).toUpperCase() + user.role.slice(1)
    : "Admin";
  const userPhone = user?.phone ? formatPhoneNumber(user.phone) : "";
  const displayName = user?.name?.trim() || userPhone || "Admin";
  const userInitial = getUserSingleInitial(user?.name, userRole.charAt(0).toUpperCase());
  const userPhoto = user?.photo || "";
  const displayRoleLabel = roleLabel || `Authenticated ${userRole}`;

  const signedInAsLabel = React.useMemo(() => {
    const rawName = displayName.trim();
    const roleLower = userRole.toLowerCase();
    if (rawName.toLowerCase().includes(roleLower)) {
      return rawName;
    }
    return `${rawName} -${roleLower}`;
  }, [displayName, userRole]);

  const activeSection = React.useMemo(() => {
    if (section) return section;
    if (pathname.includes("/dashboard")) return "Dashboard";
    if (pathname.includes("/profile")) return "Company Profile";
    if (pathname.includes("/offers")) return "Offers";
    if (pathname.includes("/stores")) return "Stores";
    if (pathname.includes("/locations")) return "Locations";
    if (pathname.includes("/team")) return "Team";
    if (pathname.includes("/orders")) return "Orders";
    return "Products";
  }, [section, pathname]);

  return (
    <header className="sticky top-0 z-20 flex min-h-[66px] shrink-0 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur md:px-8">
      {/* Breadcrumbs & Mobile Menu Toggle */}
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3 text-sm">
        {onToggleMobileSidebar && (
          <button
            type="button"
            onClick={onToggleMobileSidebar}
            title="Open menu"
            aria-label="Open navigation menu"
            className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:hidden cursor-pointer"
          >
            <Menu className="size-4" />
          </button>
        )}
        <SafeImage
          src={brandLogo}
          alt={companyTitle}
          className="size-7 shrink-0 rounded-md object-cover border border-border lg:hidden"
          fallback={
            <span className="grid size-7 shrink-0 place-items-center rounded-md bg-primary text-[10px] font-bold text-primary-foreground lg:hidden">
              {companyTitle.slice(0, 2).toUpperCase()}
            </span>
          }
        />
        <span className="hidden text-muted-foreground sm:inline">Admin setup</span>
        <span className="hidden text-muted-foreground/50 sm:inline">/</span>
        <span className="truncate font-semibold text-foreground">{activeSection}</span>
      </div>

      {/* Right User / Action Badges & Profile Dropdown */}
      <div className="flex items-center gap-2 sm:gap-3">
        {rightSlot}
        

        {/* User Profile Dropdown Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="outline-none transition-all duration-200 cursor-pointer focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              title={`Logged in as ${displayName} (${userRole})`}
              aria-label={`User menu for ${displayName}`}
            >
              {/* Mobile (< lg): Single Circle with Active Border & Status Dot (Image 1) */}
              <div className="relative flex size-9 items-center justify-center rounded-full p-0.5 border-2 border-primary hover:border-primary/80 lg:hidden shadow-xs">
                <SafeImage
                  src={userPhoto}
                  alt={displayName}
                  className="size-full rounded-full object-cover"
                  fallback={
                    <span className="grid size-full place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                      {userInitial}
                    </span>
                  }
                />
                <span
                  className="absolute bottom-0 right-0 size-2.5 rounded-full bg-emerald-500 ring-2 ring-background"
                  aria-label="Active status"
                  title="Active"
                />
              </div>

              {/* Desktop (>= lg): Pill UI based on Image 2 */}
              <div className="hidden lg:flex items-center gap-2.5 rounded-full border border-border/80 bg-card px-3 py-1.5 shadow-2xs hover:border-primary/50 transition-colors">
                <div className="relative flex size-7 shrink-0 items-center justify-center rounded-full overflow-hidden bg-primary/15">
                  <SafeImage
                    src={userPhoto}
                    alt={displayName}
                    className="size-full rounded-full object-cover"
                    fallback={
                      <span className="grid size-full place-items-center rounded-full text-xs font-bold text-primary">
                        {userInitial}
                      </span>
                    }
                  />
                </div>
                <div className="flex flex-col text-left leading-none space-y-0.5 pr-0.5">
                  <span className="text-[10px] text-muted-foreground font-medium">
                    Signed in as
                  </span>
                  <span className="text-xs font-bold text-foreground truncate max-w-[170px]">
                    {signedInAsLabel}
                  </span>
                </div>
                <ChevronDown className="size-3.5 text-muted-foreground/80 shrink-0" />
              </div>
            </button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="w-60 border-border bg-card shadow-lg p-1.5">
            <DropdownMenuLabel className="font-normal p-2.5">
              <div className="flex flex-col space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold leading-none text-foreground truncate capitalize">
                    {displayName}
                  </p>
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary capitalize shrink-0">
                    <Shield className="size-2.5" />
                    {userRole}
                  </span>
                </div>
                {userPhone && (
                  <p className="text-xs leading-none text-muted-foreground font-mono">
                    {userPhone}
                  </p>
                )}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />

            <DropdownMenuItem asChild className="cursor-pointer">
              <Link to="/admin/profile" className="flex items-center gap-2 text-xs">
                <UserCircle className="size-4 text-primary" />
                <span>Company Profile</span>
              </Link>
            </DropdownMenuItem>

            {onSignOut && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={onSignOut}
                  className="cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive flex items-center gap-2 text-xs"
                >
                  <LogOut className="size-4" />
                  <span>Sign out</span>
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

