import { useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { ChevronLeft, ClipboardList, History, LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWorkspaceData } from "@/lib/workspace-data";
import { useSignOut } from "@/components/field-session";
import { useCanViewOrderHistory, useCompanyInfo } from "@/hooks/useAuth";
import { useAuthStore } from "@/store/useAuthStore";
import { SafeImage } from "@/components/ui/safe-image";
import { useOrderCartStore } from "@/store/useOrderCartStore";
import { resolveStaffDisplayName, resolveStaffFirstInitial } from "@/lib/staff-display";

export function OrderDesktopSidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const pathname = useLocation({ select: (l) => l.pathname });
  const { currentStaff } = useWorkspaceData();
  const authUser = useAuthStore((s) => s.user);
  const handleSignOut = useSignOut();
  const canViewHistory = useCanViewOrderHistory();
  const { companyName, companyLogo, companyTagline } = useCompanyInfo();

  const staffDisplayName = resolveStaffDisplayName(
    authUser?.name || currentStaff?.name,
    authUser?.phone || currentStaff?.phone,
    "Field Marketing"
  );
  const isSignedIn = Boolean(authUser || currentStaff);

  const items = [
    { to: "/" as const, label: "New order", icon: ClipboardList },
    // Marketing staff have no access to Order history (lib/role-access)
    ...(canViewHistory ? [{ to: "/orders" as const, label: "Order history", icon: History }] : []),
  ];
  const initials = resolveStaffFirstInitial(staffDisplayName, authUser?.phone || currentStaff?.phone, "F");

  return (
    <aside aria-label="Desktop navigation" className={`sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-3 py-5 lg:flex ${collapsed ? "w-[76px]" : "w-[224px]"}`}>
      <Link to="/" className={`flex min-w-0 items-center gap-3 ${collapsed ? "justify-center" : "px-2"}`} title={companyName}>
        <SafeImage
          src={companyLogo}
          alt={companyName}
          className="size-10 shrink-0 rounded-md object-cover border border-border shadow-xs"
          fallback={
            <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
              {companyName.slice(0, 2).toUpperCase()}
            </span>
          }
        />
        {!collapsed && (
          <span className="min-w-0">
            <span className="block truncate font-display text-xs font-semibold">{companyName}</span>
            <span className="mt-1 block truncate text-[10px] text-muted-foreground">{companyTagline}</span>
          </span>
        )}
      </Link>

      <nav aria-label="Workspace" className="mt-9 space-y-1">
        {!collapsed && <p className="mb-3 px-3 text-[10px] font-semibold text-muted-foreground">WORKSPACE</p>}
        {items.map(({ to, label, icon: Icon }) => {
          const active = pathname === to;
          return (
            <Button
              key={to}
              asChild
              variant="ghost"
              className={`relative h-11 w-full gap-3 transition-colors ${active ? "bg-primary/10 font-semibold text-primary hover:bg-primary/15 hover:text-primary" : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground"} ${collapsed ? "px-0" : "justify-start px-3"}`}
            >
              <Link
                to={to}
                aria-current={active ? "page" : undefined}
                title={label}
                onClick={() => {
                  if (to === "/" && useOrderCartStore.getState().orderDispatched) {
                    useOrderCartStore.getState().clearCart();
                  }
                }}
              >
                {active && <span aria-hidden="true" className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary" />}
                <Icon className="size-4 shrink-0" />
                {!collapsed && <span>{label}</span>}
              </Link>
            </Button>
          );
        })}
      </nav>

      <div className="mt-auto border-t border-sidebar-border pt-4">
        {isSignedIn && (
          <div className={`mt-3 flex items-center gap-2.5 rounded-md border border-sidebar-border bg-card p-2 shadow-xs ${collapsed ? "flex-col" : ""}`}>
            <Link to="/account" title="Account details" className={`flex min-w-0 items-center gap-2.5 ${collapsed ? "" : "flex-1"}`}>
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/15 text-[11px] font-bold text-primary">{initials}</span>
              {!collapsed && <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold">{staffDisplayName}</span><span className="block truncate text-[10px] text-muted-foreground">Account details</span></span>}
            </Link>
            <Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-foreground" onClick={handleSignOut} aria-label="Sign out" title="Sign out"><LogOut className="size-4" /></Button>
          </div>
        )}
        <Button variant="ghost" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"} className={`mt-2 h-10 w-full text-muted-foreground hover:bg-secondary/70 hover:text-foreground ${collapsed ? "px-0" : "justify-start px-3"}`}>
          {collapsed ? <PanelLeftOpen className="size-4" /> : <><PanelLeftClose className="size-4" /><span className="text-xs">Collapse sidebar</span><ChevronLeft className="ml-auto size-4" /></>}
        </Button>
      </div>
    </aside>
  );
}
