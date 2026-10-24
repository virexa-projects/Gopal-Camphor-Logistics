import { useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { ClipboardList, History, LogOut, Wallet } from "lucide-react";
import { useSignOut } from "@/components/field-session";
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

/**
 * Mobile-first Bottom Navigation Tab Bar (Rule 1 & Rule 3).
 * Provides instantaneous navigation between:
 *  1. [New order] (/)
 *  2. [Order history] (/orders)
 *  3. [Expenses] (/expenses)
 *  4. [Logout] with confirmation dialog
 *
 * Adheres strictly to design system colors (Rule 4) and <600 line limit (Rule 2).
 */
export function FieldBottomNav() {
  const pathname = useLocation({ select: (l) => l.pathname });
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const handleSignOut = useSignOut();

  const tabs = [
    {
      to: "/" as const,
      label: "New order",
      icon: ClipboardList,
      isActive: pathname === "/",
    },
    {
      to: "/orders" as const,
      label: "Order history",
      icon: History,
      isActive: pathname === "/orders",
    },
    {
      to: "/expenses" as const,
      label: "Expenses",
      icon: Wallet,
      isActive: pathname === "/expenses",
    },
  ];

  return (
    <>
      <nav
        aria-label="Field navigation"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-border bg-card/95 backdrop-blur-md pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 shadow-lg print:hidden lg:hidden"
      >
        <div className="mx-auto flex max-w-md items-center justify-around px-2">
          {tabs.map(({ to, label, icon: Icon, isActive }) => (
            <Link
              key={to}
              to={to}
              aria-current={isActive ? "page" : undefined}
              className={`group flex flex-1 flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-center transition-all duration-200 cursor-pointer ${
                isActive
                  ? "text-primary font-semibold"
                  : "text-muted-foreground hover:text-foreground hover:bg-secondary/40 font-medium"
              }`}
            >
              <span
                className={`flex size-8 items-center justify-center rounded-full transition-all duration-200 ${
                  isActive
                    ? "bg-primary/15 text-primary shadow-xs scale-105"
                    : "text-muted-foreground group-hover:text-foreground"
                }`}
              >
                <Icon className="size-4.5" />
              </span>
              <span className="text-[11px] leading-none tracking-tight">{label}</span>
            </Link>
          ))}

          {/* Logout tab button */}
          <button
            type="button"
            onClick={() => setShowLogoutConfirm(true)}
            className="group flex flex-1 flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-center transition-all duration-200 cursor-pointer text-muted-foreground hover:text-destructive hover:bg-destructive/10 font-medium"
            aria-label="Logout"
          >
            <span className="flex size-8 items-center justify-center rounded-full transition-all duration-200 text-muted-foreground group-hover:text-destructive group-hover:bg-destructive/15">
              <LogOut className="size-4.5" />
            </span>
            <span className="text-[11px] leading-none tracking-tight">Logout</span>
          </button>
        </div>
      </nav>

      {/* Logout confirmation alert dialog */}
      <AlertDialog open={showLogoutConfirm} onOpenChange={setShowLogoutConfirm}>
        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl p-5 sm:p-6">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-semibold sm:text-lg">
              Are you sure you want to logout?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground sm:text-sm">
              You will be signed out of your Gopal Karpooram session and redirected to the login page.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-3 flex flex-row justify-end gap-2 sm:gap-2">
            <AlertDialogCancel className="mt-0 cursor-pointer text-xs sm:text-sm">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isLoggingOut}
              onClick={async (e) => {
                e.preventDefault();
                setIsLoggingOut(true);
                try {
                  await handleSignOut();
                } finally {
                  setIsLoggingOut(false);
                  setShowLogoutConfirm(false);
                }
              }}
              className="bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive/90 cursor-pointer text-xs sm:text-sm"
            >
              {isLoggingOut ? "Logging out..." : "Log out"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
