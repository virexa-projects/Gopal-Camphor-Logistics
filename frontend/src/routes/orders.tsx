import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ChevronRight, ClipboardList, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownSelect } from "@/components/ui/dropdown-select";
import { OrderDesktopSidebar } from "@/components/order-desktop-sidebar";
import { FieldBottomNav } from "@/components/field-bottom-nav";
import { OrderDetailDialog } from "@/components/order-detail-dialog";
import { OrdersFilterDialog } from "@/components/orders-filter-dialog";
import { useRequireStaff } from "@/components/field-session";
import { todayIso } from "@/lib/coupons";
import { formatExpenseDate } from "@/lib/expenses";
import { filterOrders, groupOrdersByDay, orderTotals, type Order } from "@/lib/orders";
import { formatRupees, useWorkspaceData } from "@/lib/workspace-data";
import { useOrdersQuery } from "@/hooks/useOrders";
import { useRealtimeOrders } from "@/hooks/useRealtimeOrders";
import { OrderStatusBadge } from "@/components/order-status-badge";

export const Route = createFileRoute("/orders")({
  head: () => ({
    meta: [
      { title: "Order history | Gopal Karpooram field sales" },
      { name: "description", content: "Search and filter the field orders you have sent." },
      { property: "og:title", content: "Order history | Gopal Karpooram field sales" },
      { property: "og:description", content: "Search and filter the field orders you have sent." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: OrdersPage,
});

const PAGE_SIZE = 12;

function isoOffset(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return todayIso(d);
}

function OrderEmptyState({ hasOrders, onClear }: { hasOrders: boolean; onClear: () => void }) {
  if (hasOrders) {
    return (
      <div className="flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-12 text-center">
        <span className="grid size-12 place-items-center rounded-full bg-accent text-primary">
          <Search className="size-5" />
        </span>
        <p className="mt-3 text-sm font-semibold">No orders match these filters</p>
        <Button variant="outline" className="mt-4" onClick={onClear}>Clear filters</Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-accent text-primary">
        <ClipboardList className="size-5" />
      </span>
      <p className="mt-3 text-sm font-semibold">No orders yet</p>
      <p className="mt-1 text-xs text-muted-foreground">Orders appear here after you tap &quot;Send order in WhatsApp&quot;.</p>
      <Button asChild variant="outline" className="mt-4">
        <Link to="/">Take a new order</Link>
      </Button>
    </div>
  );
}

function OrdersPage() {
  const me = useRequireStaff();
  const { orders } = useWorkspaceData();

  // Listen to realtime WebSocket updates for order approval/rejection broadcasts (Rule 7 & 8)
  useRealtimeOrders();

  // Query server orders via TanStack Query (Rule 7 & Rule 10)
  const ordersQuery = useOrdersQuery({
    staffId: me?.id,
    limit: 1000,
  });

  const [page, setPage] = useState(1);
  const [dateCustom, setDateCustom] = useState(false);
  const [query, setQuery] = useState("");
  const [store, setStore] = useState("All");
  const [city, setCity] = useState("All");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  // Merge live API data with local workspace fallback
  const mine: Order[] = useMemo(() => {
    if (!me) return [];
    const apiData = ordersQuery.data?.data;
    if (apiData && Array.isArray(apiData) && apiData.length > 0) {
      return apiData.map((o) => ({
        id: o.id || o._id || "",
        number: o.orderNumber,
        staffId: o.staffId,
        staffName: o.staffName,
        createdAt: o.createdAt || new Date().toISOString(),
        date: o.date,
        storeId: o.storeId,
        storeName: o.storeName,
        area: o.area || "",
        city: o.city,
        agency: o.agency,
        visitLocation: o.visitLocation,
        latitude: o.latitude,
        longitude: o.longitude,
        accuracy: o.accuracy,
        mapsUrl: o.mapsUrl,
        lines: o.lines.map((l) => ({
          productId: l.productId,
          code: l.code,
          name: l.name,
          unit: l.unit,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
          gstRate: l.gstRate,
        })),
        couponCode: o.couponCode,
        couponTitle: o.couponTitle,
        discount: o.discount || 0,
        remark: o.remark,
        status: o.status || "pending",
        approvedBy: o.approvedBy,
        approvedAt: o.approvedAt,
        rejectionReason: o.rejectionReason,
      }));
    }
    return orders.filter((o) => o.staffId === me.id);
  }, [ordersQuery.data, orders, me]);

  // Hook rules strictly respected: all hooks called unconditionally above
  if (!me) return <main className="min-h-screen bg-background" aria-busy="true" />;

  const canEdit = me.permissions.includes("Edit orders");
  const shown = filterOrders(mine, { query, store, city, from, to });
  const groups = groupOrdersByDay(shown);
  const stores = [...new Set(mine.map((o) => o.storeName))].sort();
  const cities = [...new Set(mine.map((o) => o.city))].sort();
  const today = todayIso();
  const activeFilters = (store !== "All" ? 1 : 0) + (city !== "All" ? 1 : 0) + (from || to ? 1 : 0);
  const anyFilter = activeFilters > 0 || query.trim() !== "";

  const clearFilters = () => {
    setQuery("");
    setStore("All");
    setCity("All");
    setFrom("");
    setTo("");
    setPage(1);
  };

  const shownTotal = shown.reduce((s, o) => s + orderTotals(o).total, 0);
  const openOrder = mine.find((o) => o.id === openId) ?? null;

  const quick = [
    { label: "Today", from: today, to: today },
    { label: "Last 7 days", from: isoOffset(6), to: today },
    { label: "This month", from: `${today.slice(0, 7)}-01`, to: today },
  ];
  const datePreset = !from && !to ? "all" : quick.find((q) => q.from === from && q.to === to)?.label ?? "custom";
  const customOpen = datePreset === "custom" || dateCustom;
  const setCustomOpen = setDateCustom;

  // Pagination for desktop table matching expenses.tsx
  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageRows = shown.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  // Summary statistics matching expenses.tsx
  const monthMine = mine.filter((o) => o.date.slice(0, 7) === today.slice(0, 7));
  const todayMine = mine.filter((o) => o.date === today);
  const todayTotal = todayMine.reduce((s, o) => s + orderTotals(o).total, 0);
  const monthTotal = monthMine.reduce((s, o) => s + orderTotals(o).total, 0);
  const allTotal = mine.reduce((s, o) => s + orderTotals(o).total, 0);

  const summary = [
    { label: "Today", value: todayTotal, count: todayMine.length, isCount: false },
    { label: "This month", value: monthTotal, count: monthMine.length, isCount: false },
    { label: "Total orders", count: mine.length, isCount: true, value: 0 },
    { label: "Total sales", value: allTotal, count: 0, isCount: false },
  ];

  const searchBox = (
    <div className="relative min-w-0 flex-1">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setPage(1);
        }}
        placeholder="Search order no., store or product"
        aria-label="Search orders"
        className="h-10 bg-background pl-9 pr-9"
      />
      {query && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setQuery("");
            setPage(1);
          }}
          className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:text-foreground"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );

  return (
    <main className="min-h-screen bg-background text-foreground lg:flex lg:items-start">
      <OrderDesktopSidebar />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur lg:hidden">
          <div className="grid h-14 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 px-2">
            <Link to="/" aria-label="Back to new order" className="grid size-10 place-items-center rounded-full hover:bg-secondary">
              <ArrowLeft className="size-5" />
            </Link>
            <div className="min-w-0">
              <span className="block truncate text-sm font-semibold">Order history</span>
              <span className="block truncate text-[11px] text-muted-foreground">{me.name}</span>
            </div>
          </div>
        </header>

        <header className="sticky top-0 z-30 hidden h-[66px] items-center justify-between gap-4 border-b border-border bg-card/95 px-6 backdrop-blur lg:flex xl:px-8">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-muted-foreground">Field sales</span>
            <span className="text-muted-foreground">/</span>
            <span className="font-semibold">Order history</span>
          </div>
          <span className="truncate text-xs text-muted-foreground">
            Signed in as <span className="font-semibold text-foreground">{me.name}</span>
          </span>
        </header>

        {/* Content container matching expenses.tsx padding and max-width */}
        <div className="mx-auto max-w-3xl px-4 pb-28 pt-5 lg:max-w-[1440px] lg:px-6 lg:pb-12 lg:pt-8 xl:px-8">
          {/* Header matching expenses.tsx without excessive border/padding */}
          <div className="mb-6 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="mb-1.5 text-[10px] font-semibold text-primary">FIELD SALES</p>
              <h1 className="font-display text-2xl font-semibold">Order history</h1>
              <p className="mt-1 text-sm text-muted-foreground">Orders you have sent from this device.</p>
            </div>
            <Button asChild className="hidden h-10 shrink-0 gap-2 lg:inline-flex">
              <Link to="/">
                <Plus className="size-4" /> Take new order
              </Link>
            </Button>
          </div>

          {/* Mobile summary strip */}
          <div className="mb-6 grid grid-cols-2 gap-3 lg:hidden">
            <div className="rounded-lg border border-border bg-card p-4">
              <p className="text-xs text-muted-foreground">Today</p>
              <p className="mt-1 text-xl font-semibold">{formatRupees(todayTotal)}</p>
            </div>
            <div className="rounded-lg border border-border bg-card p-4">
              <p className="text-xs text-muted-foreground">This month</p>
              <p className="mt-1 text-xl font-semibold">{formatRupees(monthTotal)}</p>
            </div>
          </div>

          {/* Desktop summary strip */}
          <div className="mb-6 hidden divide-x divide-border rounded-lg border border-border bg-card lg:flex">
            {summary.map((s) => (
              <div key={s.label} className="min-w-0 flex-1 px-5 py-3.5">
                <p className="truncate text-xs text-muted-foreground">{s.label}</p>
                <p className="mt-0.5 text-lg font-semibold tabular-nums">
                  {s.isCount ? `${s.count} orders` : formatRupees(s.value)}
                </p>
              </div>
            ))}
          </div>

          {/* Mobile toolbar + list */}
          <div className="lg:hidden">
            {mine.length > 0 && (
              <div className="sticky top-14 z-20 -mx-4 mb-5 space-y-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur">
                <div className="flex gap-2">
                  {searchBox}
                  <Button variant="outline" className="h-10 shrink-0 gap-2 shadow-none" onClick={() => setFiltersOpen(true)}>
                    <SlidersHorizontal className="size-4" /> Filters
                    {activeFilters > 0 && (
                      <span className="grid size-5 place-items-center rounded-full bg-primary text-[11px] text-primary-foreground">
                        {activeFilters}
                      </span>
                    )}
                  </Button>
                </div>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-muted-foreground">
                    {shown.length} of {mine.length} orders
                    {anyFilter && (
                      <button type="button" onClick={clearFilters} className="ml-3 font-medium text-primary hover:underline">
                        Clear filters
                      </button>
                    )}
                  </span>
                  <span className="font-semibold">{formatRupees(shownTotal)}</span>
                </div>
              </div>
            )}

            {shown.length === 0 ? (
              <OrderEmptyState hasOrders={mine.length > 0} onClear={clearFilters} />
            ) : (
              <div className="space-y-4">
                {groups.map((g) => (
                  <section key={g.date}>
                    <div className="mb-2 flex items-center justify-between px-1">
                      <h2 className="text-sm font-semibold">{g.date === today ? "Today" : formatExpenseDate(g.date)}</h2>
                      <span className="text-sm font-semibold">{formatRupees(g.items.reduce((s, o) => s + orderTotals(o).total, 0))}</span>
                    </div>
                    <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
                      {g.items.map((o) => {
                        const t = orderTotals(o);
                        return (
                          <li key={o.id}>
                            <button
                              type="button"
                              onClick={() => setOpenId(o.id)}
                              className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-secondary/60"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="truncate text-sm font-semibold">
                                    {o.storeName} <span className="font-normal text-muted-foreground">· {o.area}</span>
                                  </p>
                                  <OrderStatusBadge status={o.status} rejectionReason={o.rejectionReason} />
                                </div>
                                <p className="truncate text-xs text-muted-foreground">
                                  {o.number} · {t.items} items · {new Date(o.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
                                </p>
                              </div>
                              <span className="shrink-0 text-sm font-semibold tabular-nums">{formatRupees(t.total)}</span>
                              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </div>

          {/* Desktop toolbar + table matching expenses.tsx structure */}
          <div className="hidden lg:block">
            <div className="overflow-hidden rounded-lg border border-border bg-card shadow-xs">
              <div className="flex flex-wrap items-center gap-3 border-b border-border bg-card p-3 sm:px-4">
                <div className="flex min-w-[260px] flex-1">{searchBox}</div>
                <DropdownSelect
                  value={store}
                  onChange={(val) => {
                    setStore(val);
                    setPage(1);
                  }}
                  options={["All", ...stores]}
                  placeholder="All stores"
                  searchPlaceholder="Search store..."
                  searchable={true}
                  creatable={false}
                  className="w-44"
                  triggerClassName="h-10 text-sm bg-background"
                />

                <DropdownSelect
                  value={city}
                  onChange={(val) => {
                    setCity(val);
                    setPage(1);
                  }}
                  options={["All", ...cities]}
                  placeholder="All cities"
                  searchPlaceholder="Search city..."
                  searchable={true}
                  creatable={false}
                  className="w-36"
                  triggerClassName="h-10 text-sm bg-background"
                />

                <DropdownSelect
                  value={customOpen ? "custom" : datePreset}
                  onChange={(v) => {
                    setPage(1);
                    if (v === "all") {
                      setFrom("");
                      setTo("");
                      setDateCustom(false);
                    } else if (v === "custom") {
                      setCustomOpen(true);
                    } else {
                      const q = quick.find((x) => x.label === v)!;
                      setFrom(q.from);
                      setTo(q.to);
                      setDateCustom(false);
                    }
                  }}
                  options={[
                    { value: "all", label: "All dates" },
                    ...quick.map((q) => ({ value: q.label, label: q.label })),
                    { value: "custom", label: "Custom range" },
                  ]}
                  placeholder="All dates"
                  searchPlaceholder="Search dates..."
                  searchable={true}
                  creatable={false}
                  className="w-40"
                  triggerClassName="h-10 text-sm bg-background"
                />
                {customOpen && (
                  <>
                    <Input
                      type="date"
                      aria-label="From date"
                      value={from}
                      max={to || today}
                      onChange={(e) => {
                        setFrom(e.target.value);
                        setPage(1);
                      }}
                      className="h-10 w-40"
                    />
                    <span className="text-sm text-muted-foreground">to</span>
                    <Input
                      type="date"
                      aria-label="To date"
                      value={to}
                      min={from || undefined}
                      max={today}
                      onChange={(e) => {
                        setTo(e.target.value);
                        setPage(1);
                      }}
                      className="h-10 w-40"
                    />
                  </>
                )}
                {anyFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      clearFilters();
                      setDateCustom(false);
                    }}
                    className="text-sm font-medium text-primary hover:underline"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between border-b border-border/60 bg-muted/20 px-4 py-2.5 text-xs text-muted-foreground">
                <span>{shown.length} of {mine.length} orders</span>
                <span>
                  Total <span className="ml-1 text-sm font-semibold tabular-nums text-foreground">{formatRupees(shownTotal)}</span>
                </span>
              </div>

              {shown.length === 0 ? (
                <div className="p-6">
                  <OrderEmptyState hasOrders={mine.length > 0} onClear={() => { clearFilters(); setDateCustom(false); }} />
                </div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-secondary/60 text-left text-xs font-semibold text-muted-foreground">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Order No.</th>
                      <th className="px-5 py-3 font-semibold">Date &amp; Time</th>
                      <th className="px-5 py-3 font-semibold">Store</th>
                      <th className="px-5 py-3 font-semibold">City / Area</th>
                      <th className="px-5 py-3 text-center font-semibold">Items</th>
                      <th className="px-5 py-3 text-right font-semibold">Total</th>
                      <th className="px-5 py-3 text-center font-semibold">Status</th>
                      <th className="w-28 px-5 py-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {pageRows.map((o) => {
                      const t = orderTotals(o);
                      return (
                        <tr key={o.id} className="hover:bg-secondary/40">
                          <td className="whitespace-nowrap px-5 py-3 font-semibold text-primary">{o.number}</td>
                          <td className="whitespace-nowrap px-5 py-3 text-muted-foreground">
                            {o.date === today ? "Today" : formatExpenseDate(o.date)}, {new Date(o.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
                          </td>
                          <td className="px-5 py-3 font-medium text-foreground">{o.storeName}</td>
                          <td className="px-5 py-3 text-muted-foreground">
                            {o.city} · {o.area}
                          </td>
                          <td className="whitespace-nowrap px-5 py-3 text-center tabular-nums">{t.items} items</td>
                          <td className="whitespace-nowrap px-5 py-3 text-right font-semibold tabular-nums">{formatRupees(t.total)}</td>
                          <td className="whitespace-nowrap px-5 py-3 text-center">
                            <OrderStatusBadge status={o.status} rejectionReason={o.rejectionReason} />
                          </td>
                          <td className="whitespace-nowrap px-5 py-3 text-right">
                            <Button variant="ghost" size="sm" className="h-8 px-2.5 text-xs text-primary" onClick={() => setOpenId(o.id)}>
                              View details
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}

              <div className="flex items-center justify-between border-t border-border px-5 py-3 text-sm">
                <span className="text-xs font-medium text-muted-foreground">
                  Page {safePage} of {pageCount} ({shown.length} entries)
                </span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>
                    Previous
                  </Button>
                  <Button variant="outline" size="sm" disabled={safePage >= pageCount} onClick={() => setPage(safePage + 1)}>
                    Next
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Mobile floating action button matching expenses.tsx */}
        <div className="fixed inset-x-0 bottom-[58px] z-30 border-t border-border bg-background/95 p-3 backdrop-blur lg:hidden">
          <Button asChild className="h-12 w-full gap-2 text-sm font-semibold">
            <Link to="/">
              <Plus className="size-4" /> Take new order
            </Link>
          </Button>
        </div>
      </div>

      {/* Mobile filter sheet */}
      <OrdersFilterDialog
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        store={store}
        setStore={setStore}
        city={city}
        setCity={setCity}
        from={from}
        setFrom={setFrom}
        to={to}
        setTo={setTo}
        stores={stores}
        cities={cities}
        shownCount={shown.length}
        onClear={() => {
          setStore("All");
          setCity("All");
          setFrom("");
          setTo("");
        }}
        quick={quick}
        today={today}
      />

      {openOrder && <OrderDetailDialog key={openOrder.id} order={openOrder} canEdit={canEdit} onClose={() => setOpenId(null)} />}
      <FieldBottomNav />
    </main>
  );
}
