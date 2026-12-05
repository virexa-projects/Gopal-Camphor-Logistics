import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Check, LogOut } from "lucide-react";
import { OrderDesktopSidebar } from "@/components/order-desktop-sidebar";
import { useRequireStaff, useSignOut } from "@/components/field-session";
import { redirectAdminFromFieldRoute } from "@/lib/field-route-guard";
import { staffInitials } from "@/components/profile-menu";
import { StatusBadge } from "@/components/admin-table";
import { FieldProfileDropdown } from "@/components/field-header";

export const Route = createFileRoute("/account")({
  beforeLoad: ({ context }: any) => redirectAdminFromFieldRoute(context),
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
          <div className="flex h-14 items-center justify-between gap-2 px-2.5 sm:px-4">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <Link to="/" aria-label="Back to new order" className="grid size-9 place-items-center rounded-full hover:bg-secondary shrink-0"><ArrowLeft className="size-5" /></Link>
              <span className="truncate text-sm font-semibold">Account details</span>
            </div>
            <div className="shrink-0">
              <FieldProfileDropdown />
            </div>
          </div>
        </header>
        <header className="sticky top-0 z-30 hidden h-[66px] items-center justify-between gap-4 border-b border-border bg-card/95 px-6 text-xs backdrop-blur lg:flex xl:px-8">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Field sales</span><span className="text-muted-foreground">/</span><span className="font-semibold">Account details</span>
          </div>
          <FieldProfileDropdown />
        </header>
        <div className="mx-auto max-w-2xl px-3 sm:px-4 md:px-6 pb-12 pt-4 sm:pt-6 lg:pt-10">
          <div className="flex items-center gap-3.5 sm:gap-4">
            <span className="grid size-14 sm:size-16 shrink-0 place-items-center rounded-full bg-primary/10 text-base sm:text-lg font-bold text-primary shadow-2xs">{staffInitials(me.name)}</span>
            <div className="min-w-0">
              <h1 className="truncate app-page-title">{me.name}</h1>
              <div className="mt-1 flex items-center gap-2 text-xs sm:text-sm text-muted-foreground">{me.role}<StatusBadge on={me.status === "Active"} onLabel="Active" offLabel="Inactive" /></div>
            </div>
          </div>
          <dl className="mt-6 sm:mt-8 divide-y divide-border rounded-xl border border-border bg-card shadow-2xs">
            {rows.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[100px_minmax(0,1fr)] sm:grid-cols-[140px_minmax(0,1fr)] gap-2 sm:gap-3 px-3.5 sm:px-4 py-3 sm:py-3.5 text-xs sm:text-sm">
                <dt className="text-muted-foreground">{k}</dt><dd className="truncate font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <h2 className="mb-2.5 sm:mb-3 mt-6 sm:mt-8 text-xs sm:text-sm font-semibold">What you can do</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {me.permissions.map((p) => (
              <li key={p} className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 sm:py-2.5 text-xs sm:text-sm"><Check className="size-3.5 sm:size-4 text-primary" />{p}</li>
            ))}
          </ul>
          <p className="mt-5 sm:mt-6 rounded-lg bg-secondary/80 px-3.5 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm text-muted-foreground">To change these details or your password, contact your admin.</p>
          <button type="button" onClick={handleSignOut} className="mt-5 sm:mt-6 flex h-11 sm:h-12 w-full items-center justify-center gap-2 rounded-lg border border-destructive/30 text-xs sm:text-sm font-semibold text-destructive hover:bg-destructive/10 cursor-pointer lg:hidden"><LogOut className="size-4" /> Sign out</button>
        </div>
      </div>
    </main>
  );
}
