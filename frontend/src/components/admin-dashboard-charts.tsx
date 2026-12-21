import * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DashboardAnalyticsData } from "@/lib/order-api";
import { formatRupees } from "@/lib/workspace-data";

const STATUS_COLORS: Record<string, string> = {
  orders: "var(--chart-1)",
  visits: "var(--chart-4)",
  completed: "var(--chart-2)",
};

function formatCompactRupees(value: number): string {
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(0)}k`;
  return `₹${Math.round(value)}`;
}

function ChartEmpty({ message }: { message: string }) {
  return (
    <div className="grid h-[220px] place-items-center rounded-lg border border-dashed border-border/80 bg-muted/20 px-4 text-center text-xs text-muted-foreground">
      {message}
    </div>
  );
}

interface TooltipPayloadEntry {
  name?: string;
  value?: number | string;
  color?: string;
  dataKey?: string;
  payload?: Record<string, unknown>;
}

function DashboardTooltip({
  active,
  payload,
  label,
  currencyKeys = ["revenue"],
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
  currencyKeys?: string[];
}) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-md">
      {label && <p className="mb-1 font-semibold text-foreground">{label}</p>}
      <div className="space-y-1">
        {payload.map((entry, idx) => {
          const val = Number(entry.value ?? 0);
          const isMoney = currencyKeys.includes(String(entry.dataKey || ""));
          return (
            <div key={idx} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: entry.color || "var(--chart-1)" }}
                />
                {entry.name}
              </span>
              <span className="font-semibold tabular-nums text-foreground">
                {isMoney ? formatRupees(val) : val.toLocaleString("en-IN")}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Daily sales & field-visit trend chart with clean metric toggle (Rule 3 & Rule 4). */
export function SalesTrendChart({ data }: { data: DashboardAnalyticsData["dailyTrend"] }) {
  const [mode, setMode] = React.useState<"revenue" | "volume">("revenue");

  return (
    <div className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-2xs sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Sales &amp; Activity Trend</h2>
          <p className="text-xs text-muted-foreground">Daily revenue and store visit trajectory</p>
        </div>
        <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMode("revenue")}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
              mode === "revenue" ? "bg-card text-foreground shadow-2xs" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Revenue
          </button>
          <button
            type="button"
            onClick={() => setMode("volume")}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
              mode === "volume" ? "bg-card text-foreground shadow-2xs" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Orders &amp; Visits
          </button>
        </div>
      </div>

      {data.length === 0 ? (
        <ChartEmpty message="No daily sales or visits recorded in this date range." />
      ) : (
        <div className="h-[240px] w-full min-w-0 sm:h-[260px]">
          <ResponsiveContainer width="100%" height="100%">
            {mode === "revenue" ? (
              <AreaChart key="revenue" data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={24}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCompactRupees(Number(v))}
                />
                <Tooltip content={<DashboardTooltip currencyKeys={["revenue"]} />} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke="var(--chart-1)"
                  strokeWidth={2}
                  fill="url(#revenueFill)"
                />
              </AreaChart>
            ) : (
              <BarChart key="volume" data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={24}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<DashboardTooltip currencyKeys={[]} />} />
                <Bar dataKey="orders" name="Orders" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={20} />
                <Bar dataKey="visits" name="Store Visits" fill="var(--chart-4)" radius={[4, 4, 0, 0]} maxBarSize={20} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
      {mode === "volume" && data.length > 0 && (
        <div className="mt-2 flex items-center justify-end gap-4 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ backgroundColor: "var(--chart-1)" }} />
            Orders
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ backgroundColor: "var(--chart-4)" }} />
            Store Visits
          </span>
        </div>
      )}
    </div>
  );
}

/** Field orders vs no-order store visits donut chart. */
export function OrderStatusChart({ data }: { data: DashboardAnalyticsData["statusBreakdown"] }) {
  const totalCount = data.reduce((sum, item) => sum + item.count, 0);

  return (
    <div className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-2xs sm:p-5">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-foreground">Activity Breakdown</h2>
        <p className="text-xs text-muted-foreground">Field orders vs no-order store visits</p>
      </div>

      {data.length === 0 ? (
        <ChartEmpty message="No orders or store visits in this range." />
      ) : (
        <div className="flex flex-col items-center">
          <div className="relative h-[195px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="count"
                  nameKey="label"
                  innerRadius={56}
                  outerRadius={80}
                  paddingAngle={3}
                  strokeWidth={0}
                >
                  {data.map((entry) => (
                    <Cell key={entry.key} fill={STATUS_COLORS[entry.key] || "var(--chart-5)"} />
                  ))}
                </Pie>
                <Tooltip content={<DashboardTooltip currencyKeys={[]} />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-bold tabular-nums text-foreground">{totalCount}</span>
              <span className="text-[11px] text-muted-foreground">Total entries</span>
            </div>
          </div>

          <div className="mt-2 grid w-full grid-cols-2 gap-x-4 gap-y-2 border-t border-border/60 pt-3 text-xs">
            {data.map((item) => (
              <div key={item.key} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 truncate text-muted-foreground">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: STATUS_COLORS[item.key] || "var(--chart-5)" }}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="font-semibold tabular-nums text-foreground">{item.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Top cities bar chart ranked by order revenue. */
export function CityPerformanceChart({ data }: { data: DashboardAnalyticsData["topCities"] }) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-2xs sm:p-5">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-foreground">Top Cities by Revenue</h2>
        <p className="text-xs text-muted-foreground">Regional territory performance</p>
      </div>

      {data.length === 0 ? (
        <ChartEmpty message="No city sales data in this period." />
      ) : (
        <div className="h-[230px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
              <XAxis
                dataKey="city"
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => formatCompactRupees(Number(v))}
              />
              <Tooltip content={<DashboardTooltip currencyKeys={["revenue"]} />} />
              <Bar dataKey="revenue" name="Revenue" fill="var(--chart-1)" radius={[6, 6, 0, 0]} maxBarSize={38} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

/** Top products horizontal bar chart ranked by sales value. */
export function TopProductsChart({ data }: { data: DashboardAnalyticsData["topProducts"] }) {
  const chartData = data.map((p) => ({
    ...p,
    shortName: p.name.length > 20 ? `${p.name.slice(0, 19)}…` : p.name,
  }));

  return (
    <div className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-2xs sm:p-5">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-foreground">Top Selling Products</h2>
        <p className="text-xs text-muted-foreground">Highest-grossing catalog SKUs</p>
      </div>

      {chartData.length === 0 ? (
        <ChartEmpty message="No product sales recorded in this period." />
      ) : (
        <div className="h-[230px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 4, right: 12, left: 6, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
              <XAxis
                type="number"
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => formatCompactRupees(Number(v))}
              />
              <YAxis
                type="category"
                dataKey="shortName"
                width={118}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<DashboardTooltip currencyKeys={["revenue"]} />} />
              <Bar dataKey="revenue" name="Revenue" fill="var(--chart-2)" radius={[0, 6, 6, 0]} maxBarSize={24} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

/**
 * Lazy-loaded Recharts grid wrapper so dashboard KPIs paint immediately before chart scripts finish parsing (Rule 1).
 */
export function AdminDashboardChartsSection({
  analytics,
}: {
  analytics?: DashboardAnalyticsData | undefined;
}) {
  return (
    <>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <SalesTrendChart data={analytics?.dailyTrend ?? []} />
        </div>
        <div className="min-w-0 lg:col-span-4">
          <OrderStatusChart data={analytics?.statusBreakdown ?? []} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <CityPerformanceChart data={analytics?.topCities ?? []} />
        <TopProductsChart data={analytics?.topProducts ?? []} />
      </div>
    </>
  );
}

