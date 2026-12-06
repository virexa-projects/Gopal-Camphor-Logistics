import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ChevronRight, ClipboardList, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownSelect } from "@/components/ui/dropdown-select";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { OrderDesktopSidebar } from "@/components/order-desktop-sidebar";
import { OrderDetailDialog } from "@/components/order-detail-dialog";
import { OrdersFilterDialog } from "@/components/orders-filter-dialog";
import { useRequireStaff } from "@/components/field-session";
import { redirectAdminFromFieldRoute } from "@/lib/field-route-guard";
import { todayIso } from "@/lib/coupons";
import { filterOrders, formatOrderDate, groupOrdersByDay, orderTotals, type Order } from "@/lib/orders";
import { formatRupees, useWorkspaceData } from "@/lib/workspace-data";
import { useOrdersQuery } from "@/hooks/useOrders";
import { FieldProfileDropdown } from "@/components/field-header";
import { useIsMarketing } from "@/hooks/useAuth";
import { useAuthStore } from "@/store/useAuthStore";

export const Route = createFileRoute("/orders")({
  beforeLoad: ({ context }: any) => redirectAdminFromFieldRoute(context),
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
  const { user } = useAuthStore();
  const isMarketingHook = useIsMarketing();
  const isMarketing = user?.role === "admin" ? false : (isMarketingHook || Boolean(me?.role?.toLowerCase().includes("marketing")));

  // Query server orders via TanStack Query (Rule 7 & Rule 10)
  const ordersQuery = useOrdersQuery(
    {
      staffId: me?.id,
      limit: 200,
    },
    { enabled: Boolean(me) }
  );

  const [page, setPage] = useState(1);
  const [dateCustom, setDateCustom] = useState(false);
  const [query, setQuery] = useState("");
  const [store, setStore] = useState("All");
  const [city, setCity] = useState("All");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  // Merge live API data without falling back to stale local data when server legitimately returns []
  const mine: Order[] = useMemo(() => {
    if (!me) return [];
    if (ordersQuery.isSuccess && Array.isArray(ordersQuery.data?.data)) {
      return ordersQuery.data.data.map((o) => ({
        id: o.id || o._id || o.orderNumber,
        number: o.orderNumber,
        shareToken: o.shareToken,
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
        camphorDiscount: o.camphorDiscount || 0,
        otherDiscount: o.otherDiscount || 0,
        couponDiscount: o.couponDiscount || 0,
        remark: o.remark,
        status: o.status || "pending",
        approvedBy: o.approvedBy,
        approvedAt: o.approvedAt,
        rejectionReason: o.rejectionReason,
      }));
    }
    return ordersQuery.isError ? orders.filter((o) => o.staffId === me.id) : [];
  }, [ordersQuery.isSuccess, ordersQuery.isError, ordersQuery.data?.data, orders, me]);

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

  // Pagination for desktop table
  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageRows = shown.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  // Summary statistics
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
      {/* Hide desktop sidebar for marketing role */}
      {!isMarketing && <OrderDesktopSidebar />}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur lg:hidden">
          <div className="flex h-14 items-center justify-between gap-2 px-2.5 sm:px-4">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <Link to="/" aria-label="Back to new order" className="grid size-9 place-items-center rounded-full hover:bg-secondary shrink-0">
                <ArrowLeft className="size-5" />
              </Link>
              <div className="min-w-0">
                <span className="block truncate text-sm font-semibold">Order history</span>
                <span className="block truncate text-[11px] text-muted-foreground">{me.name}</span>
              </div>
            </div>
            <div className="shrink-0">
              <FieldProfileDropdown />
            </div>
          </div>
        </header>

        <header className="sticky top-0 z-30 hidden h-[66px] items-center justify-between gap-4 border-b border-border bg-card/95 px-6 backdrop-blur lg:flex xl:px-8">
          <div className="flex items-center gap-2 text-xs">
            {isMarketing ? (
              <Link to="/" className="flex items-center gap-2 font-medium text-muted-foreground hover:text-foreground">
                <ArrowLeft className="size-4" />
                <span>Back to New Order</span>
              </Link>
            ) : (
              <>
                <span className="text-muted-foreground">Field sales</span>
                <span className="text-muted-foreground">/</span>
                <span className="font-semibold">Order history</span>
              </>
            )}
          </div>
          <FieldProfileDropdown />
        </header>

        {/* Content container */}
        <div className="mx-auto max-w-3xl px-3 sm:px-4 pb-36 pt-4 sm:pt-5 lg:max-w-[1440px] lg:px-6 lg:pb-12 lg:pt-8 xl:px-8">
          {/* Header without excessive border/padding */}
          <div className="mb-4 sm:mb-6 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="app-kicker mb-1.5">FIELD SALES</p>
              <h1 className="app-page-title">Order history</h1>
              <p className="app-subtitle mt-1">Orders you have sent from this device.</p>
            </div>
            <Button asChild className="hidden h-10 shrink-0 gap-2 lg:inline-flex text-xs sm:text-sm font-semibold">
              <Link to="/">
                <Plus className="size-4" /> Take new order
              </Link>
            </Button>
          </div>

          {/* Mobile summary strip */}
          <div className="mb-4 sm:mb-6 grid grid-cols-2 gap-2.5 sm:gap-3 lg:hidden">
            <div className="rounded-xl border border-border bg-card p-3 sm:p-4 shadow-2xs">
              <p className="text-[11px] sm:text-xs text-muted-foreground">Today</p>
              <p className="mt-1 text-lg sm:text-xl font-bold tabular-nums">{formatRupees(todayTotal)}</p>
            </div>
            <div className="rounded-xl border border-border bg-card p-3 sm:p-4 shadow-2xs">
              <p className="text-[11px] sm:text-xs text-muted-foreground">This month</p>
              <p className="mt-1 text-lg sm:text-xl font-bold tabular-nums">{formatRupees(monthTotal)}</p>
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
              <div className="sticky top-14 z-20 -mx-3 sm:-mx-4 mb-5 space-y-3 border-b border-border bg-background/95 px-3 sm:px-4 py-3 backdrop-blur">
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

            {ordersQuery.isLoading && mine.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted-foreground">Loading orders...</div>
            ) : ordersQuery.isError && mine.length === 0 ? (
              <div className="rounded-lg border border-dashed border-destructive/40 px-6 py-10 text-center text-xs text-destructive">
                Unable to load orders from server. Please check your connection and try refreshing.
              </div>
            ) : shown.length === 0 ? (
              <OrderEmptyState hasOrders={mine.length > 0} onClear={clearFilters} />
            ) : (
              <div className="space-y-4">
                {groups.map((g) => (
                  <section key={g.date}>
                    <div className="mb-2 flex items-center justify-between px-1">
                      <h2 className="text-sm font-semibold">{g.date === today ? "Today" : formatOrderDate(g.date)}</h2>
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

          {/* Desktop toolbar + table structure */}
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

                <DateRangePicker
                  from={from}
                  to={to}
                  onChange={(f, t) => {
                    setFrom(f);
                    setTo(t);
                    setPage(1);
                  }}
                />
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
                            {o.date === today ? "Today" : formatOrderDate(o.date)}, {new Date(o.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
                          </td>
                          <td className="px-5 py-3 font-medium text-foreground">{o.storeName}</td>
                          <td className="px-5 py-3 text-muted-foreground">
                            {o.city} · {o.area}
                          </td>
                          <td className="whitespace-nowrap px-5 py-3 text-center tabular-nums">{t.items} items</td>
                          <td className="whitespace-nowrap px-5 py-3 text-right font-semibold tabular-nums">{formatRupees(t.total)}</td>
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

        {/* Mobile floating action button */}
        <div className="fixed inset-x-0 bottom-0 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] z-30 border-t border-border bg-background/95 p-3.5 backdrop-blur shadow-md lg:hidden">
          <Button asChild className="h-12 w-full gap-2 text-sm font-semibold shadow-xs">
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
        setStore={(val) => {
          setStore(val);
          setPage(1);
        }}
        city={city}
        setCity={(val) => {
          setCity(val);
          setPage(1);
        }}
        from={from}
        setFrom={(val) => {
          setFrom(val);
          setPage(1);
        }}
        to={to}
        setTo={(val) => {
          setTo(val);
          setPage(1);
        }}
        stores={stores}
        cities={cities}
        shownCount={shown.length}
        onClear={() => {
          setStore("All");
          setCity("All");
          setFrom("");
          setTo("");
          setPage(1);
        }}
        quick={quick}
        today={today}
      />

      {openOrder && <OrderDetailDialog key={openOrder.id} order={openOrder} canEdit={canEdit} onClose={() => setOpenId(null)} />}
    </main>
  );
}
