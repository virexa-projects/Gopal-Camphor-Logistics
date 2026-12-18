import { createFileRoute } from "@tanstack/react-router";
import { AdminDashboard } from "@/components/admin-dashboard";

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
  component: AdminDashboard,
});

