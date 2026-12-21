import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/stores")({
  head: () => ({
    meta: [
      { title: "Stores & Outlets | Gopal Karpooram Admin" },
      { name: "description", content: "Manage agencies, store outlets, areas and address directories." },
    ],
  }),
  component: lazyRouteComponent(() => import("@/components/admin-stores"), "AdminStores"),
});
