import * as React from "react";
import { Link } from "@tanstack/react-router";
import { useRequireStaff, useSignOut } from "@/components/field-session";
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
import { ChevronDown, History, LogOut, RefreshCw, User, Wallet } from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { useCompanyInfo } from "@/hooks/useAuth";

/**
 * Clickable staff profile button that opens an account & logout dropdown menu (Rule 3 & Rule 4).
 */
export function FieldProfileDropdown() {
  const staff = useRequireStaff();
  const handleSignOut = useSignOut();
  const { user } = useAuthStore();
  const [showLogoutConfirm, setShowLogoutConfirm] = React.useState(false);
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);

  if (!staff) {
    return (
      <Link to="/login" className="text-xs font-semibold text-primary hover:underline">
        Sign In
      </Link>
    );
  }

  const initials = (staff.name ?? "GK")
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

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
            className="flex items-center gap-2 rounded-full border border-border/80 bg-background/80 py-1 pl-1 pr-2.5 shadow-2xs backdrop-blur-xs transition-colors hover:border-primary/40 hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer sm:pr-3"
          >
            {avatarPhoto ? (
              <img
                src={avatarPhoto}
                alt={staff.name}
                className="size-7 shrink-0 rounded-full object-cover border border-primary/20 sm:size-8"
              />
            ) : (
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/15 text-[11px] font-bold text-primary sm:size-8 sm:text-xs">
                {initials}
              </span>
            )}
            <div className="flex flex-col text-left">
              <span className="hidden text-[10px] text-muted-foreground sm:inline">Signed in as</span>
              <span className="max-w-[110px] truncate text-xs font-semibold text-foreground sm:max-w-[160px]">
                {staff.name}
              </span>
            </div>
            <ChevronDown className="size-3.5 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-56 p-1.5 shadow-xl">
          <DropdownMenuLabel className="p-2">
            <div className="flex items-center gap-2.5">
              {avatarPhoto ? (
                <img
                  src={avatarPhoto}
                  alt={staff.name}
                  className="size-9 shrink-0 rounded-full object-cover border border-primary/20"
                />
              ) : (
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                  {initials}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-foreground">{staff.name}</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {staff.phone ? `+91 ${staff.phone}` : staff.role}
                </p>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="inline-flex rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                {staff.role}
              </span>
              <span className="text-[10px] text-muted-foreground">
                {staff.agency || "Field Sales"}
              </span>
            </div>
          </DropdownMenuLabel>

          <DropdownMenuSeparator />

          <DropdownMenuItem asChild>
            <Link
              to="/account"
              className="flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium cursor-pointer"
            >
              <User className="size-4 text-muted-foreground" />
              <span>Account Details</span>
            </Link>
          </DropdownMenuItem>

          <DropdownMenuItem asChild>
            <Link
              to="/orders"
              className="flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium cursor-pointer"
            >
              <History className="size-4 text-muted-foreground" />
              <span>Order History</span>
            </Link>
          </DropdownMenuItem>

          <DropdownMenuItem asChild>
            <Link
              to="/expenses"
              className="flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium cursor-pointer"
            >
              <Wallet className="size-4 text-muted-foreground" />
              <span>Expenses</span>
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
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card/95 px-3 backdrop-blur-md transition-colors sm:px-4 lg:h-[66px] lg:px-6 xl:px-8">
      {/* Mobile Left Brand Mark */}
      <div className="flex items-center gap-2.5 lg:hidden">
        <Link to="/" className="flex items-center gap-2" title={companyName}>
          {companyLogo ? (
            <img
              src={companyLogo}
              alt={companyName}
              className="size-8 shrink-0 rounded-lg object-cover border border-border shadow-xs"
            />
          ) : (
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-xs font-bold text-primary-foreground shadow-xs">
              {companyName.slice(0, 2).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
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

      {/* Right Side: Profile Name with Dropdown Menu + Sync Button */}
      <div className="flex items-center gap-2">
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            title={isRefreshing ? "Refreshing catalog & pricing..." : "Refresh catalog & pricing"}
            aria-label="Refresh catalog data"
            className="flex size-8 items-center justify-center rounded-full border border-border/80 bg-background/80 text-muted-foreground shadow-2xs backdrop-blur-xs transition-colors hover:border-primary/40 hover:bg-secondary/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`size-3.5 ${isRefreshing ? "animate-spin text-primary" : ""}`} />
          </button>
        )}
        <FieldProfileDropdown />
      </div>
    </header>
  );
}
