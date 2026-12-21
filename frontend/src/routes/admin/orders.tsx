import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/orders")({
  head: () => ({
    meta: [
      { title: "Field Orders | Gopal Karpooram Admin" },
      { name: "description", content: "Review and export orders submitted by field sales staff." },
    ],
  }),
  component: lazyRouteComponent(() => import("@/components/admin-orders"), "AdminOrders"),
});
