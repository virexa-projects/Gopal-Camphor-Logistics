import { createFileRoute } from "@tanstack/react-router";
import { AdminOrders } from "@/components/admin-orders";

export const Route = createFileRoute("/admin/orders")({
  head: () => ({
    meta: [
      { title: "Field Orders | Gopal Karpooram Admin" },
      { name: "description", content: "Review and export orders submitted by field sales staff." },
    ],
  }),
  component: AdminOrders,
});
