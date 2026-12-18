import { Link, useLocation } from "@tanstack/react-router";
import { ClipboardList, History } from "lucide-react";
import { useCanViewOrderHistory } from "@/hooks/useAuth";

/**
 * Mobile-first Bottom Navigation Tab Bar (Rule 1 & Rule 3).
 * Provides instantaneous navigation between:
 *  1. [New order] (/)
 *  2. [Order history] (/orders)
 *
 * Adheres strictly to design system colors (Rule 4) and <600 line limit (Rule 2).
 */
export function FieldBottomNav() {
  const pathname = useLocation({ select: (l) => l.pathname });
  const canViewHistory = useCanViewOrderHistory();

  const tabs = [
    {
      to: "/" as const,
      label: "New order",
      icon: ClipboardList,
      isActive: pathname === "/",
    },
    // Marketing staff have no access to Order history (lib/role-access)
    ...(canViewHistory
      ? [{ to: "/orders" as const, label: "Order history", icon: History, isActive: pathname === "/orders" }]
      : []),
  ];

  return (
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
      </div>
    </nav>
  );
}
