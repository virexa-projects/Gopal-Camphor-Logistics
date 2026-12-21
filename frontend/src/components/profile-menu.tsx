import { useState } from "react";
import { Link } from "@tanstack/react-router";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronRight, ClipboardList, History, LogOut, UserRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWorkspaceData } from "@/lib/workspace-data";
import { useSignOut } from "@/components/field-session";
import { useCanViewOrderHistory, useCompanyInfo } from "@/hooks/useAuth";
import { SafeImage } from "@/components/ui/safe-image";
import { resolveStaffFirstInitial } from "@/lib/staff-display";

export function staffInitials(name: string) {
  return resolveStaffFirstInitial(name, undefined, "GK");
}

/** Company mark shown at the top-left of every field screen. */
export function BrandMark() {
  const { companyName, companyLogo, companyTagline } = useCompanyInfo();
  return (
    <Link to="/" aria-label={`${companyName} home`} className="flex min-w-0 items-center gap-2.5">
      <SafeImage
        src={companyLogo}
        alt={companyName}
        className="size-9 shrink-0 rounded-md object-cover border border-border shadow-xs"
        fallback={
          <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary font-display text-xs font-bold text-primary-foreground">
            {companyName.slice(0, 2).toUpperCase()}
          </span>
        }
      />
      <span className="min-w-0">
        <span className="block truncate font-display text-sm font-semibold">{companyName}</span>
        <span className="block truncate text-[10px] text-muted-foreground">{companyTagline}</span>
      </span>
    </Link>
  );
}

/** Phone-only profile button that opens the account menu. */
export function ProfileMenuButton() {
  const { currentStaff } = useWorkspaceData();
  const handleSignOut = useSignOut();
  const [open, setOpen] = useState(false);
  const canViewHistory = useCanViewOrderHistory();
  if (!currentStaff) return null;
  const items = [
    { to: "/account" as const, label: "Account details", icon: UserRound },
    ...(canViewHistory ? [{ to: "/orders" as const, label: "Order history", icon: History }] : []),
    { to: "/" as const, label: "New order", icon: ClipboardList },
  ];
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button type="button" aria-label="Open profile menu" className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-primary">{staffInitials(currentStaff.name)}</button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/40" />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 right-0 z-50 flex w-[86vw] max-w-sm flex-col border-l border-border bg-background outline-none">
          <div className="flex items-start gap-3 border-b border-border p-5">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-accent text-sm font-semibold text-primary">{staffInitials(currentStaff.name)}</span>
            <div className="min-w-0 flex-1">
              <Dialog.Title className="truncate text-base font-semibold">{currentStaff.name}</Dialog.Title>
              <p className="truncate text-xs text-muted-foreground">{currentStaff.role}{currentStaff.phone ? ` · +91 ${currentStaff.phone}` : ""}</p>
            </div>
            <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Close menu"><X /></Button></Dialog.Close>
          </div>
          <nav className="flex-1 p-3">
            {items.map(({ to, label, icon: Icon }) => (
              <Link key={to} to={to} onClick={() => setOpen(false)} className="flex h-12 items-center gap-3 rounded-md px-3 text-sm font-medium hover:bg-secondary">
                <Icon className="size-4 text-muted-foreground" /><span className="flex-1">{label}</span><ChevronRight className="size-4 text-muted-foreground" />
              </Link>
            ))}
          </nav>
          <div className="border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button type="button" onClick={handleSignOut} className="flex h-12 w-full items-center gap-3 rounded-md px-3 text-sm font-medium text-destructive hover:bg-destructive/10"><LogOut className="size-4" /> Sign out</button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
