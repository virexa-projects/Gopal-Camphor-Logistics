import { useEffect } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ClipboardList, LogOut, Wallet } from "lucide-react";
import { useWorkspaceData, type StaffMember } from "@/lib/workspace-data";

/** Returns the signed-in staff member, or null while redirecting to /login. Preview only. */
export function useRequireStaff(): StaffMember | null {
  const { sessionReady, currentStaff } = useWorkspaceData();
  const navigate = useNavigate();
  useEffect(() => {
    if (sessionReady && !currentStaff) navigate({ to: "/login", replace: true });
  }, [sessionReady, currentStaff, navigate]);
  return sessionReady ? currentStaff : null;
}

export function useSignOut() {
  const { signOut } = useWorkspaceData();
  const navigate = useNavigate();
  return () => {
    signOut();
    navigate({ to: "/login", replace: true });
  };
}

/** Compact phone top-bar actions: switch between order and expenses, sign out. */
export function FieldMobileActions({ current = "order" }: { current?: "order" | "expenses" }) {
  const handleSignOut = useSignOut();
  const pill = "flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground";
  return (
    <div className="flex items-center gap-1.5">
      {current === "order" ? (
        <Link to="/expenses" className={pill}><Wallet className="size-3.5" /> Expenses</Link>
      ) : (
        <Link to="/" className={pill}><ClipboardList className="size-3.5" /> New order</Link>
      )}
      <button type="button" onClick={handleSignOut} aria-label="Sign out" title="Sign out" className="grid size-9 place-items-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground">
        <LogOut className="size-3.5" />
      </button>
    </div>
  );
}
