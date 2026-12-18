import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  IndianRupee,
  RefreshCw,
  ShoppingBag,
  UsersRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import {
  CityPerformanceChart,
  OrderStatusChart,
  SalesTrendChart,
  TopProductsChart,
} from "@/components/admin-dashboard-charts";
import { useOrderDashboardAnalyticsQuery } from "@/hooks/useOrders";
import { todayIso } from "@/lib/coupons";
import { resolveStaffDisplayName } from "@/lib/staff-display";
import { formatRupees } from "@/lib/workspace-data";

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return todayIso(d);
}

interface KpiCardProps {
  title: string;
  value: string;
  subtitle: string;
  icon: typeof IndianRupee;
  toneClass: string;
  href?: string;
}

function DashboardKpiCard({ title, value, subtitle, icon: Icon, toneClass, href }: KpiCardProps) {
  const inner = (
    <div className="flex h-full flex-col justify-between rounded-xl border border-border bg-card p-4 shadow-2xs transition-colors hover:border-primary/30 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">{title}</p>
        <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${toneClass}`}>
          <Icon className="size-4" />
        </span>
      </div>
      <div className="mt-3">
        <p className="font-display text-xl font-bold tracking-tight tabular-nums text-foreground sm:text-2xl">
          {value}
        </p>
        <p className="mt-1 truncate text-xs text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  );

  return href ? (
    <Link to={href} className="block min-w-0">
      {inner}
    </Link>
  ) : (
    <div className="min-w-0">{inner}</div>
  );
}

/**
 * Executive Admin Dashboard: KPI cards, interactive Recharts visualizations,
 * and concise field performance leaderboards without visual clutter (Rule 1, Rule 3, Rule 4, Rule 6, Rule 10).
 */
export function AdminDashboard() {
  const today = todayIso();
  const monthStart = `${today.slice(0, 7)}-01`;
  const [from, setFrom] = useState(() => daysAgoIso(29));
  const [to, setTo] = useState(() => today);

  const query = useOrderDashboardAnalyticsQuery({
    from: from || undefined,
    to: to || undefined,
  });

  const analytics = query.data?.data;
  const kpis = analytics?.kpis;

  const quickPresets = useMemo(
    () => [
      { label: "7D", from: daysAgoIso(6), to: today },
      { label: "30D", from: daysAgoIso(29), to: today },
      { label: "This month", from: monthStart, to: today },
      { label: "All", from: "", to: "" },
    ],
    [monthStart, today]
  );

  return (
    <section aria-label="Admin Dashboard" className="space-y-6">
      {/* Header & Clean Date Controls */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="app-kicker mb-1.5">EXECUTIVE OVERVIEW</p>
          <h1 className="app-page-title">Dashboard</h1>
          <p className="app-subtitle mt-1">
            Territory sales performance, field orders, and store visit insights.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-card p-0.5 shadow-2xs">
            {quickPresets.map((preset) => {
              const active = from === preset.from && to === preset.to;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setFrom(preset.from);
                    setTo(preset.to);
                  }}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-primary text-primary-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <DateRangePicker
            from={from}
            to={to}
            onChange={(nextFrom, nextTo) => {
              setFrom(nextFrom);
              setTo(nextTo);
            }}
            align="end"
          />

          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Refresh dashboard"
            disabled={query.isFetching}
            onClick={() => query.refetch()}
            className="size-10 shrink-0 cursor-pointer"
          >
            <RefreshCw className={`size-4 ${query.isFetching ? "animate-spin text-primary" : ""}`} />
          </Button>
        </div>
      </div>

      {query.isError && !analytics && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-xs font-medium text-destructive">
          Unable to load dashboard analytics. Please verify backend connection and try again.
        </div>
      )}

      {/* 4 Key KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <DashboardKpiCard
          title="Net Sales"
          value={kpis ? formatRupees(kpis.netRevenue) : "—"}
          subtitle={kpis ? `Avg ${formatRupees(kpis.avgOrderValue)} · Today ${formatRupees(kpis.todayRevenue)}` : "Loading..."}
          icon={IndianRupee}
          toneClass="bg-primary/10 text-primary"
        />
        <DashboardKpiCard
          title="Field Orders"
          value={kpis ? String(kpis.ordersCount) : "—"}
          subtitle={kpis ? `${kpis.todayOrders} today · ${formatRupees(kpis.todayRevenue)}` : "Loading..."}
          icon={ShoppingBag}
          toneClass="bg-primary/10 text-primary"
          href="/admin/orders"
        />
        <DashboardKpiCard
          title="Store Visits"
          value={kpis ? String(kpis.visitsCount) : "—"}
          subtitle={kpis ? `${kpis.todayVisits} today · ${kpis.storesCovered} outlets covered` : "Loading..."}
          icon={ClipboardCheck}
          toneClass="bg-success/10 text-success"
          href="/admin/orders"
        />
        <DashboardKpiCard
          title="Active Network"
          value={kpis ? `${kpis.activeStores}` : "—"}
          subtitle={kpis ? `${kpis.activeProducts} products · ${kpis.activeStaff} staff` : "Loading..."}
          icon={Building2}
          toneClass="bg-secondary text-foreground"
          href="/admin/stores"
        />
      </div>

      {/* Primary Charts: Sales Trend (8 cols) + Status Donut (4 cols) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <SalesTrendChart data={analytics?.dailyTrend ?? []} />
        </div>
        <div className="min-w-0 lg:col-span-4">
          <OrderStatusChart data={analytics?.statusBreakdown ?? []} />
        </div>
      </div>

      {/* Secondary Charts: Cities + Top Products */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <CityPerformanceChart data={analytics?.topCities ?? []} />
        <TopProductsChart data={analytics?.topProducts ?? []} />
      </div>

      {/* Compact Leaderboards: Top Field Staff + Recent Orders & Visits */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Top Field Staff */}
        <div className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-2xs sm:p-5">
          <div className="mb-3.5 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Top Field Staff</h2>
              <p className="text-xs text-muted-foreground">Leading sales &amp; store visit performers</p>
            </div>
            <Link to="/admin/team" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
              Team <ArrowRight className="size-3.5" />
            </Link>
          </div>

          {!analytics?.topStaff.length ? (
            <p className="py-8 text-center text-xs text-muted-foreground">No staff activity recorded in this range.</p>
          ) : (
            <ul className="divide-y divide-border">
              {analytics.topStaff.map((member, index) => {
                const displayName = resolveStaffDisplayName(
                  member.staffName,
                  member.staffPhone,
                  member.staffCode || "Field Staff"
                );
                return (
                <li key={member.staffId || member.staffName} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-secondary font-semibold text-foreground">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">{displayName}</p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {member.staffCode && member.staffCode !== displayName ? `${member.staffCode} · ` : ""}
                        {member.staffPhone && member.staffPhone !== displayName
                          ? `${member.staffPhone} · `
                          : ""}
                        {member.orders} orders · {member.visits} visits
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums text-foreground">
                    {formatRupees(member.revenue)}
                  </span>
                </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Recent Activity */}
        <div className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-2xs sm:p-5">
          <div className="mb-3.5 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Recent Activity</h2>
              <p className="text-xs text-muted-foreground">Latest orders and store visits</p>
            </div>
            <Link to="/admin/orders" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
              All orders <ArrowRight className="size-3.5" />
            </Link>
          </div>

          {!analytics?.recentActivity.length ? (
            <p className="py-8 text-center text-xs text-muted-foreground">No orders or store visits in this range.</p>
          ) : (
            <ul className="divide-y divide-border">
              {analytics.recentActivity.map((item) => {
                const isVisit = item.orderType === "visit";
                return (
                  <li key={item.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`grid size-7 shrink-0 place-items-center rounded-lg ${
                          isVisit ? "bg-success/10 text-success" : "bg-primary/10 text-primary"
                        }`}
                      >
                        {isVisit ? <ClipboardCheck className="size-3.5" /> : <UsersRound className="size-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">
                          {item.orderNumber} · {item.storeName}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {resolveStaffDisplayName(item.staffName, undefined, "Field Staff")}
                          {item.city ? ` · ${item.city}` : ""} · {item.date}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      {isVisit ? (
                        <span className="inline-flex rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-semibold text-success">
                          Visit
                        </span>
                      ) : (
                        <span className="font-semibold tabular-nums text-foreground">
                          {formatRupees(item.total)}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

