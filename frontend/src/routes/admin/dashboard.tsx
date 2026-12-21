import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard | Gopal Karpooram Admin" },
      {
        name: "description",
        content: "Executive overview of sales trends, store visits, top cities, and field team activity.",
      },
    ],
  }),
  component: lazyRouteComponent(() => import("@/components/admin-dashboard"), "AdminDashboard"),
});

