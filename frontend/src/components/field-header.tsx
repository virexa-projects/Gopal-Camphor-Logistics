import * as React from "react";
import { Link } from "@tanstack/react-router";
import { useWorkspaceData } from "@/lib/workspace-data";
import { useSignOut } from "@/components/field-session";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ChevronDown, History, LogOut, RefreshCw, User } from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { useCanViewOrderHistory, useCompanyInfo } from "@/hooks/useAuth";
import { SafeImage } from "@/components/ui/safe-image";
import {
  resolveStaffDisplayName,
  resolveStaffFirstInitial,
  resolveStaffFirstName,
} from "@/lib/staff-display";

/**
 * Clickable staff profile button that opens an account & logout dropdown menu (Rule 3 & Rule 4).
 */
export function FieldProfileDropdown() {
  const { currentStaff } = useWorkspaceData();
  const handleSignOut = useSignOut();
  const { user } = useAuthStore();
  const canViewHistory = useCanViewOrderHistory();
  const [showLogoutConfirm, setShowLogoutConfirm] = React.useState(false);
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);

  const roleFallback = user?.role === "admin" ? "Admin" : user?.role === "marketing" ? "Marketing person" : (user?.role || "Marketing person");

  const staff = user
    ? {
        name: resolveStaffDisplayName(user.name, user.phone, roleFallback),
        firstName: resolveStaffFirstName(user.name, user.phone, roleFallback),
        phone: user.phone,
        role: roleFallback,
        agency: user.district ? `${user.district}, ${user.state || ""}` : "All agencies",
      }
    : currentStaff
    ? {
        ...currentStaff,
        name: resolveStaffDisplayName(currentStaff.name, currentStaff.phone, currentStaff.role || "Marketing person"),
        firstName: resolveStaffFirstName(currentStaff.name, currentStaff.phone, currentStaff.role || "Marketing person"),
      }
    : null;

  if (!staff) {
    return (
      <Link to="/login" className="text-xs font-semibold text-primary hover:underline">
        Sign In
      </Link>
    );
  }

  // Always show the first alphabetic letter of the staff's first name (never numeric phone digits)
  const firstLetter = resolveStaffFirstInitial(staff.name, staff.phone, staff.role || "Marketing person");

  const avatarPhoto = user?.photo;

  const handleConfirmLogout = async () => {
    setIsLoggingOut(true);
    try {
      await handleSignOut();
    } finally {
      setIsLoggingOut(false);
      setShowLogoutConfirm(false);
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Staff account menu"
            className="outline-none cursor-pointer focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 shrink-0"
          >
            {/* Mobile View (< lg): Single Initial Circle with Active Ring & Status Dot */}
            <div className="relative flex size-9 items-center justify-center rounded-full p-0.5 border-2 border-primary hover:border-primary/80 lg:hidden shadow-xs">
              <SafeImage
                src={avatarPhoto}
                alt={staff.name}
                className="size-full rounded-full object-cover"
                fallback={
                  <span className="grid size-full place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                    {firstLetter}
                  </span>
                }
              />
              <span
                className="absolute bottom-0 right-0 size-2.5 rounded-full bg-success ring-2 ring-background"
                aria-label="Active status"
                title="Active"
              />
            </div>

            {/* Laptop / Desktop View (>= lg): Pill UI with Avatar, Signed in as & First Name */}
            <div className="hidden lg:flex items-center gap-2.5 rounded-full border border-border/80 bg-background/80 py-1 pl-1 pr-3 shadow-2xs backdrop-blur-xs transition-colors hover:border-primary/40 hover:bg-secondary/60">
              <SafeImage
                src={avatarPhoto}
                alt={staff.name}
                className="size-7 shrink-0 rounded-full object-cover border border-primary/20"
                fallback={
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/15 text-[11px] font-bold text-primary">
                    {firstLetter}
                  </span>
                }
              />
              <div className="flex flex-col text-left min-w-0 pr-0.5">
                <span className="text-[10px] text-muted-foreground leading-tight">Signed in as</span>
                <span className="max-w-[160px] truncate text-xs font-semibold text-foreground leading-tight">
                  {staff.firstName}
                </span>
              </div>
              <ChevronDown className="size-3.5 text-muted-foreground shrink-0" />
            </div>
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-56 p-1.5 shadow-xl">
          <DropdownMenuLabel className="p-2">
            <div className="flex items-center gap-2.5">
              <SafeImage
                src={avatarPhoto}
                alt={staff.name}
                className="size-9 shrink-0 rounded-full object-cover border border-primary/20"
                fallback={
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                    {firstLetter}
                  </span>
                }
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-foreground">{staff.name}</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {staff.phone ? `+91 ${staff.phone}` : staff.role}
                </p>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="inline-flex shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                {user?.role === "admin" ? "Admin" : user?.role === "marketing" ? "Marketing person" : staff.role}
              </span>
              <span className="text-[10px] text-muted-foreground truncate text-right">
                {user?.district ? `${user.district}, ${user.state || ""}` : (staff.agency || "All agencies")}
              </span>
            </div>
          </DropdownMenuLabel>

          <DropdownMenuSeparator />

          {/* Order history is hidden for Marketing staff (lib/role-access) */}
          {canViewHistory && (
            <DropdownMenuItem asChild>
              <Link
                to="/orders"
                className="flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium cursor-pointer"
              >
                <History className="size-4 text-muted-foreground" />
                <span>Order History</span>
              </Link>
            </DropdownMenuItem>
          )}

          <DropdownMenuItem asChild>
            <Link
              to="/account"
              className="flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium cursor-pointer"
            >
              <User className="size-4 text-muted-foreground" />
              <span>Account Details</span>
            </Link>
          </DropdownMenuItem>

          <DropdownMenuSeparator />

          <DropdownMenuItem
            onClick={() => setShowLogoutConfirm(true)}
            className="flex items-center gap-2.5 px-2.5 py-2 text-xs font-semibold text-destructive focus:bg-destructive/10 focus:text-destructive cursor-pointer"
          >
            <LogOut className="size-4 text-destructive" />
            <span>Log out</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Confirmation Modal when Logout is clicked */}
      <AlertDialog open={showLogoutConfirm} onOpenChange={setShowLogoutConfirm}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out of field sales?</AlertDialogTitle>
            <AlertDialogDescription>
              You will need to enter your phone number and password again to place orders.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isLoggingOut}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmLogout}
              disabled={isLoggingOut}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isLoggingOut ? "Signing out..." : "Sign out"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

interface FieldHeaderProps {
  currentSection?: string;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

/**
 * Reusable top navigation header for Field Sales screens (Rule 3 & Rule 6).
 * Renders brand/breadcrumbs on the left and clickable staff profile with logout dropdown on the right.
 */
export function FieldHeader({ currentSection = "New order", onRefresh, isRefreshing }: FieldHeaderProps) {
  const { companyName, companyLogo } = useCompanyInfo();

  return (
    <header className="sticky top-0 z-30 flex h-14 w-full max-w-full items-center justify-between overflow-hidden border-b border-border bg-card/95 px-2.5 sm:px-4 lg:h-[66px] lg:px-6 xl:px-8">
      {/* Mobile Left Brand Mark (Strictly constrained with min-w-0 & truncate to prevent overflow, Rule 6) */}
      <div className="flex items-center gap-2 lg:hidden min-w-0 flex-1 mr-2">
        <Link to="/" className="flex items-center gap-2 min-w-0 max-w-full" title={companyName}>
          <SafeImage
            src={companyLogo}
            alt={companyName}
            className="size-7.5 shrink-0 rounded-lg object-cover border border-border shadow-xs sm:size-8"
            fallback={
              <span className="grid size-7.5 shrink-0 place-items-center rounded-lg bg-primary text-xs font-bold text-primary-foreground shadow-xs sm:size-8">
                {companyName.slice(0, 2).toUpperCase()}
              </span>
            }
          />
          <div className="min-w-0 flex-1">
            <span className="block truncate font-display text-xs font-bold text-foreground">
              {companyName}
            </span>
            <span className="block truncate text-[10px] text-muted-foreground">
              {currentSection}
            </span>
          </div>
        </Link>
      </div>

      {/* Desktop Left Breadcrumb */}
      <div className="hidden items-center gap-2 text-xs lg:flex">
        <span className="text-muted-foreground">Field sales</span>
        <span className="text-muted-foreground">/</span>
        <span className="font-semibold text-foreground">{currentSection}</span>
      </div>

      {/* Right Side: Profile Name with Dropdown Menu + Sync Button (shrink-0 to prevent flex blowout) */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            title={isRefreshing ? "Refreshing catalog & pricing..." : "Refresh catalog & pricing"}
            aria-label="Refresh catalog data"
            className="flex size-7.5 sm:size-8 shrink-0 items-center justify-center rounded-full border border-border/80 bg-background/80 text-muted-foreground shadow-2xs backdrop-blur-xs transition-colors hover:border-primary/40 hover:bg-secondary/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`size-3.5 ${isRefreshing ? "animate-spin text-primary" : ""}`} />
          </button>
        )}
        <FieldProfileDropdown />
      </div>
    </header>
  );
}
