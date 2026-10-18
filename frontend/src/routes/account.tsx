import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Check, LogOut } from "lucide-react";
import { OrderDesktopSidebar } from "@/components/order-desktop-sidebar";
import { useRequireStaff, useSignOut } from "@/components/field-session";
import { staffInitials } from "@/components/profile-menu";
import { StatusBadge } from "@/components/admin-table";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "Account details | Gopal Karpooram field sales" },
      { name: "description", content: "Your field sales profile, role and permissions." },
      { property: "og:title", content: "Account details | Gopal Karpooram field sales" },
      { property: "og:description", content: "Your field sales profile, role and permissions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  const me = useRequireStaff();
  const handleSignOut = useSignOut();
  if (!me) return <main className="min-h-screen bg-background" aria-busy="true" />;
  const rows: [string, string][] = [
    ["Full name", me.name],
    ["Phone", me.phone ? `+91 ${me.phone}` : "Not set"],
    ["Email", me.email || "Not set"],
    ["Role", me.role],
    ["Agency", me.agency || "All agencies"],
  ];
  return (
    <main className="min-h-screen bg-background text-foreground lg:flex lg:items-start">
      <OrderDesktopSidebar />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur lg:hidden">
          <div className="grid h-14 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 px-2">
            <Link to="/" aria-label="Back to new order" className="grid size-10 place-items-center rounded-full hover:bg-secondary"><ArrowLeft className="size-5" /></Link>
            <span className="truncate text-sm font-semibold">Account details</span>
          </div>
        </header>
        <header className="sticky top-0 z-30 hidden h-[66px] items-center border-b border-border bg-card/95 px-6 text-xs backdrop-blur lg:flex xl:px-8">
          <span className="text-muted-foreground">Field sales</span><span className="mx-2 text-muted-foreground">/</span><span className="font-semibold">Account details</span>
        </header>
        <div className="mx-auto max-w-2xl px-4 pb-12 pt-6 lg:pt-10">
          <div className="flex items-center gap-4">
            <span className="grid size-16 shrink-0 place-items-center rounded-full bg-accent text-lg font-semibold text-primary">{staffInitials(me.name)}</span>
            <div className="min-w-0">
              <h1 className="truncate font-display text-2xl font-semibold">{me.name}</h1>
              <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">{me.role}<StatusBadge on={me.status === "Active"} onLabel="Active" offLabel="Inactive" /></div>
            </div>
          </div>
          <dl className="mt-8 divide-y divide-border rounded-lg border border-border bg-card">
            {rows.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[110px_minmax(0,1fr)] gap-3 px-4 py-3.5 text-sm sm:grid-cols-[160px_minmax(0,1fr)]">
                <dt className="text-muted-foreground">{k}</dt><dd className="truncate font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <h2 className="mb-3 mt-8 text-sm font-semibold">What you can do</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {me.permissions.map((p) => (
              <li key={p} className="flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2.5 text-sm"><Check className="size-4 text-primary" />{p}</li>
            ))}
          </ul>
          <p className="mt-6 rounded-md bg-secondary px-4 py-3 text-sm text-muted-foreground">To change these details or your password, contact your admin.</p>
          <button type="button" onClick={handleSignOut} className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-md border border-border text-sm font-medium text-destructive hover:bg-destructive/10 lg:hidden"><LogOut className="size-4" /> Sign out</button>
        </div>
      </div>
    </main>
  );
}
