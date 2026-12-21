import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AdminDashboard } from "@/components/admin-dashboard";
import type { DashboardAnalyticsData } from "@/lib/order-api";

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...props }: { to: string; children: React.ReactNode; className?: string }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));

const SAMPLE_ANALYTICS: DashboardAnalyticsData = {
  kpis: {
    netRevenue: 145200,
    ordersCount: 24,
    visitsCount: 7,
    avgOrderValue: 6050,
    todayRevenue: 18400,
    todayOrders: 3,
    todayVisits: 2,
    storesCovered: 18,
    activeProducts: 42,
    activeStores: 185,
    activeStaff: 12,
  },
  dailyTrend: [
    { date: "2026-12-17", label: "17 Dec", revenue: 12000, orders: 2, visits: 1 },
    { date: "2026-12-18", label: "18 Dec", revenue: 18400, orders: 3, visits: 2 },
  ],
  statusBreakdown: [
    { key: "orders", label: "Field Orders", count: 24, revenue: 145200 },
    { key: "visits", label: "Store Visits", count: 7, revenue: 0 },
  ],
  topCities: [
    { city: "Coimbatore", revenue: 86000, orders: 14, visits: 4 },
    { city: "Madurai", revenue: 59200, orders: 10, visits: 3 },
  ],
  topStaff: [
    {
      staffId: "s1",
      staffName: "Mohan",
      staffPhone: "9944943242",
      staffCode: "EMP-001",
      revenue: 86000,
      orders: 14,
      visits: 4,
    },
  ],
  topProducts: [
    { name: "GOPAL CAMPHOR", quantity: 120, revenue: 72000 },
  ],
  recentActivity: [
    {
      id: "ord-1",
      orderNumber: "GK-0024",
      storeName: "Sri Murugan Stores",
      city: "Coimbatore",
      staffName: "Mohan",
      total: 8400,
      orderType: "order",
      date: "2026-12-18",
      createdAt: "2026-12-18T08:00:00.000Z",
    },
  ],
};

const getAnalyticsMock = vi.fn().mockResolvedValue({ success: true, data: SAMPLE_ANALYTICS });

vi.mock("@/lib/order-api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/order-api")>();
  return {
    ...actual,
    getOrderDashboardAnalytics: (...args: Parameters<typeof actual.getOrderDashboardAnalytics>) =>
      getAnalyticsMock(...args),
  };
});

describe("AdminDashboard", () => {
  it("renders KPI cards, chart sections, leaderboards, and switches date presets cleanly", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <AdminDashboard />
      </QueryClientProvider>
    );

    expect(await screen.findByText("₹1,45,200.00")).toBeInTheDocument();
    expect(screen.getAllByText("Field Orders").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Store Visits").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("Pending Approvals")).not.toBeInTheDocument();
    expect(await screen.findByText("Sales & Activity Trend", {}, { timeout: 6000 })).toBeInTheDocument();
    expect(screen.getByText("Activity Breakdown")).toBeInTheDocument();
    expect(screen.getByText("Top Cities by Revenue")).toBeInTheDocument();
    expect(screen.getByText("Top Selling Products")).toBeInTheDocument();
    expect(screen.getByText("Top Field Staff")).toBeInTheDocument();
    expect(screen.getByText("Mohan")).toBeInTheDocument();
    expect(screen.getByText("GK-0024 · Sri Murugan Stores")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Orders & Visits" }));
    expect(screen.getByText("Orders")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "7D" }));
    expect(getAnalyticsMock).toHaveBeenCalledTimes(2);
  });
});

