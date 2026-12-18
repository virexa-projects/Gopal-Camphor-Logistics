import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, FileSpreadsheet, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OrderDesktopSidebar } from "@/components/order-desktop-sidebar";
import { OrderDetailDialog } from "@/components/order-detail-dialog";
import { OrderReportDialog } from "@/components/order-report-dialog";
import { OrdersFilterDialog } from "@/components/orders-filter-dialog";
import { OrdersDesktopTable, OrdersMobileList } from "@/components/orders-history-views";
import { useRequireStaff } from "@/components/field-session";
import { redirectAdminFromFieldRoute } from "@/lib/field-route-guard";
import { todayIso } from "@/lib/coupons";
import { filterOrders, orderTotals, type Order } from "@/lib/orders";
import { mapOrderItemToOrder } from "@/lib/order-mapper";
import { downloadOrdersExcelReport } from "@/lib/order-api";
import { downloadOrdersCsv } from "@/lib/order-export";
import { formatRupees, useWorkspaceData } from "@/lib/workspace-data";
import { useOrdersQuery } from "@/hooks/useOrders";
import { useStoreFilterOptionsQuery } from "@/hooks/useStores";
import { FieldProfileDropdown } from "@/components/field-header";
import { useIsMarketing } from "@/hooks/useAuth";
import { useAuthStore } from "@/store/useAuthStore";

export const Route = createFileRoute("/orders")({
  beforeLoad: ({ context }) => redirectAdminFromFieldRoute(context),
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

function OrdersPage() {
  const me = useRequireStaff();
  const { orders: localOrders } = useWorkspaceData();
  const { user } = useAuthStore();
  const isMarketingHook = useIsMarketing();
  const isMarketing =
    user?.role === "admin"
      ? false
      : isMarketingHook || Boolean(me?.role?.toLowerCase().includes("marketing"));

  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [store, setStore] = useState("All");
  const [city, setCity] = useState("All");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const today = todayIso();
  const monthStart = `${today.slice(0, 7)}-01`;

  // Indexed server-side pagination + filtering via TanStack Query (Rule 7 & Rule 10)
  const ordersQuery = useOrdersQuery(
    {
      staffId: me?.id,
      page,
      limit: PAGE_SIZE,
      search: query.trim() || undefined,
      store: store !== "All" ? store : undefined,
      city: city !== "All" ? city : undefined,
      from: from || undefined,
      to: to || undefined,
    },
    { enabled: Boolean(me) }
  );

  // Lightweight indexed KPI summary queries (limit=1 uses server $group totals)
  const todayStatsQuery = useOrdersQuery(
    { staffId: me?.id, page: 1, limit: 1, from: today, to: today },
    { enabled: Boolean(me) }
  );
  const monthStatsQuery = useOrdersQuery(
    { staffId: me?.id, page: 1, limit: 1, from: monthStart, to: today },
    { enabled: Boolean(me) }
  );
  const allStatsQuery = useOrdersQuery(
    { staffId: me?.id, page: 1, limit: 1 },
    { enabled: Boolean(me) }
  );
  const filterOptionsQuery = useStoreFilterOptionsQuery();

  const serverOrders: Order[] = useMemo(() => {
    if (!me) return [];
    if (ordersQuery.isSuccess && Array.isArray(ordersQuery.data?.data)) {
      return ordersQuery.data.data.map(mapOrderItemToOrder);
    }
    return [];
  }, [ordersQuery.isSuccess, ordersQuery.data?.data, me]);

  const localStaffOrders = useMemo(
    () => (me ? localOrders.filter((o) => o.staffId === me.id) : []),
    [localOrders, me]
  );

  const fallbackFiltered = useMemo(() => {
    if (!ordersQuery.isError) return [];
    return filterOrders(localStaffOrders, { query, store, city, from, to });
  }, [ordersQuery.isError, localStaffOrders, query, store, city, from, to]);

  const isFallback = ordersQuery.isError;
  const totalMatching = isFallback
    ? fallbackFiltered.length
    : (ordersQuery.data?.pagination?.total ?? serverOrders.length);
  const pageCount = isFallback
    ? Math.max(1, Math.ceil(fallbackFiltered.length / PAGE_SIZE))
    : Math.max(1, ordersQuery.data?.pagination?.totalPages ?? 1);
  const safePage = Math.min(page, pageCount);
  const pageRows = isFallback
    ? fallbackFiltered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
    : serverOrders;
  const shownTotal = isFallback
    ? fallbackFiltered.reduce((s, o) => s + orderTotals(o).total, 0)
    : (ordersQuery.data?.pagination?.totalAmount ??
        serverOrders.reduce((s, o) => s + orderTotals(o).total, 0));

  const cities = useMemo(() => {
    const set = new Set<string>(filterOptionsQuery.data?.cities ?? []);
    for (const o of pageRows) {
      if (o.city) set.add(o.city);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [filterOptionsQuery.data?.cities, pageRows]);

  const stores = useMemo(() => {
    const set = new Set<string>();
    const storeList = filterOptionsQuery.data?.stores ?? [];
    if (storeList.length > 0) {
      for (const s of storeList) {
        if (s.name && (city === "All" || s.city.toLowerCase() === city.toLowerCase())) {
          set.add(s.name);
        }
      }
    } else {
      for (const name of filterOptionsQuery.data?.names ?? []) {
        if (name) set.add(name);
      }
    }
    for (const o of pageRows) {
      if (o.storeName && (city === "All" || o.city.toLowerCase() === city.toLowerCase())) {
        set.add(o.storeName);
      }
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [filterOptionsQuery.data?.stores, filterOptionsQuery.data?.names, city, pageRows]);

  if (!me) return <main className="min-h-screen bg-background" aria-busy="true" />;

  const canEdit = me.permissions.includes("Edit orders");
  const activeFilters = (store !== "All" ? 1 : 0) + (city !== "All" ? 1 : 0) + (from || to ? 1 : 0);
  const anyFilter = activeFilters > 0 || query.trim() !== "";
  const hasAnyOrders = isFallback
    ? localStaffOrders.length > 0
    : (allStatsQuery.data?.pagination?.total ?? totalMatching) > 0;

  const clearFilters = () => {
    setQuery("");
    setStore("All");
    setCity("All");
    setFrom("");
    setTo("");
    setPage(1);
  };

  const handleGenerateReport = async ({
    from: reportFrom,
    to: reportTo,
    includeActiveFilters,
  }: {
    from: string;
    to: string;
    includeActiveFilters: boolean;
  }) => {
    if (isFallback) {
      const subset = filterOrders(localStaffOrders, {
        query: includeActiveFilters ? query : "",
        store: includeActiveFilters ? store : "All",
        city: includeActiveFilters ? city : "All",
        from: reportFrom,
        to: reportTo,
      });
      if (subset.length === 0) {
        throw new Error("No orders or store visits found for the selected date range");
      }
      const filename = `Gopal_Camphor_Orders_${reportFrom || "all"}_to_${reportTo || "all"}.csv`;
      downloadOrdersCsv(subset, filename);
      toast.success(`Downloaded ${filename}`);
      return;
    }

    const filename = await downloadOrdersExcelReport({
      from: reportFrom || undefined,
      to: reportTo || undefined,
      search: includeActiveFilters ? query.trim() || undefined : undefined,
      store: includeActiveFilters && store !== "All" ? store : undefined,
      city: includeActiveFilters && city !== "All" ? city : undefined,
    });
    toast.success(`Downloaded ${filename}`);
  };

  const openOrder = pageRows.find((o) => o.id === openId) ?? null;

  const quick = [
    { label: "Today", from: today, to: today },
    { label: "Last 7 days", from: isoOffset(6), to: today },
    { label: "This month", from: monthStart, to: today },
  ];

  const fallbackTodayMine = localStaffOrders.filter((o) => o.date === today);
  const fallbackMonthMine = localStaffOrders.filter((o) => o.date.slice(0, 7) === today.slice(0, 7));

  const todayCount = isFallback ? fallbackTodayMine.length : (todayStatsQuery.data?.pagination?.total ?? 0);
  const todayTotal = isFallback
    ? fallbackTodayMine.reduce((s, o) => s + orderTotals(o).total, 0)
    : (todayStatsQuery.data?.pagination?.totalAmount ?? 0);
  const monthCount = isFallback ? fallbackMonthMine.length : (monthStatsQuery.data?.pagination?.total ?? 0);
  const monthTotal = isFallback
    ? fallbackMonthMine.reduce((s, o) => s + orderTotals(o).total, 0)
    : (monthStatsQuery.data?.pagination?.totalAmount ?? 0);
  const allCount = isFallback
    ? localStaffOrders.length
    : (allStatsQuery.data?.pagination?.total ?? totalMatching);
  const allTotal = isFallback
    ? localStaffOrders.reduce((s, o) => s + orderTotals(o).total, 0)
    : (allStatsQuery.data?.pagination?.totalAmount ?? shownTotal);

  const summary = [
    { label: "Today", value: todayTotal, count: todayCount, isCount: false },
    { label: "This month", value: monthTotal, count: monthCount, isCount: false },
    { label: "Total orders", count: allCount, isCount: true, value: 0 },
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
        placeholder="Search order no., store or city"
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
      {!isMarketing && <OrderDesktopSidebar />}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur lg:hidden">
          <div className="flex h-14 items-center justify-between gap-2 px-2.5 sm:px-4">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <Link to="/" aria-label="Back to new order" className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-secondary">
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

        <div className="mx-auto max-w-3xl px-3 pb-36 pt-4 sm:px-4 sm:pt-5 lg:max-w-[1440px] lg:px-6 lg:pb-12 lg:pt-8 xl:px-8">
          <div className="mb-4 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
            <div className="min-w-0">
              <p className="app-kicker mb-1.5">FIELD SALES</p>
              <h1 className="app-page-title">Order history</h1>
              <p className="app-subtitle mt-1">Orders you have sent across your assigned territory.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="success"
                className="h-10 shrink-0 gap-2 text-xs font-semibold sm:text-sm"
                onClick={() => setReportOpen(true)}
              >
                <FileSpreadsheet className="size-4" /> Excel Report
              </Button>
              <Button asChild className="hidden h-10 shrink-0 gap-2 text-xs font-semibold sm:text-sm lg:inline-flex">
                <Link to="/">
                  <Plus className="size-4" /> Take new order
                </Link>
              </Button>
            </div>
          </div>

          <div className="mb-4 grid grid-cols-2 gap-2.5 sm:mb-6 sm:gap-3 lg:hidden">
            <div className="rounded-xl border border-border bg-card p-3 shadow-2xs sm:p-4">
              <p className="text-[11px] text-muted-foreground sm:text-xs">Today</p>
              <p className="mt-1 text-lg font-bold tabular-nums sm:text-xl">{formatRupees(todayTotal)}</p>
            </div>
            <div className="rounded-xl border border-border bg-card p-3 shadow-2xs sm:p-4">
              <p className="text-[11px] text-muted-foreground sm:text-xs">This month</p>
              <p className="mt-1 text-lg font-bold tabular-nums sm:text-xl">{formatRupees(monthTotal)}</p>
            </div>
          </div>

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

          <OrdersMobileList
            hasAnyOrders={hasAnyOrders}
            anyFilter={anyFilter}
            activeFilters={activeFilters}
            searchBox={searchBox}
            pageRows={pageRows}
            totalMatching={totalMatching}
            shownTotal={shownTotal}
            today={today}
            safePage={safePage}
            pageCount={pageCount}
            isLoading={ordersQuery.isLoading}
            isError={ordersQuery.isError}
            onOpenFilters={() => setFiltersOpen(true)}
            onClearFilters={clearFilters}
            onSelectOrder={setOpenId}
            onPageChange={setPage}
          />

          <OrdersDesktopTable
            searchBox={searchBox}
            store={store}
            city={city}
            from={from}
            to={to}
            stores={stores}
            cities={cities}
            anyFilter={anyFilter}
            hasAnyOrders={hasAnyOrders}
            pageRows={pageRows}
            totalMatching={totalMatching}
            shownTotal={shownTotal}
            today={today}
            safePage={safePage}
            pageCount={pageCount}
            isLoading={ordersQuery.isLoading}
            onStoreChange={(val) => {
              setStore(val);
              setPage(1);
            }}
            onCityChange={(val) => {
              setCity(val);
              setStore("All");
              setPage(1);
            }}
            onDateRangeChange={(f, t) => {
              setFrom(f);
              setTo(t);
              setPage(1);
            }}
            onClearFilters={clearFilters}
            onSelectOrder={setOpenId}
            onPageChange={setPage}
          />
        </div>

        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 p-3.5 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] shadow-md backdrop-blur lg:hidden">
          <Button asChild className="h-12 w-full gap-2 text-sm font-semibold shadow-xs">
            <Link to="/">
              <Plus className="size-4" /> Take new order
            </Link>
          </Button>
        </div>
      </div>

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
          setStore("All");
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
        shownCount={totalMatching}
        onClear={clearFilters}
        quick={quick}
        today={today}
      />

      <OrderReportDialog
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        initialFrom={from}
        initialTo={to}
        today={today}
        activeCity={city}
        activeStore={store}
        activeQuery={query}
        onGenerate={handleGenerateReport}
      />

      {openOrder && (
        <OrderDetailDialog key={openOrder.id} order={openOrder} canEdit={canEdit} onClose={() => setOpenId(null)} />
      )}
    </main>
  );
}
