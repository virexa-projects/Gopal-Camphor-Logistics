import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/products")({
  head: () => ({
    meta: [
      { title: "Products | Gopal Karpooram Admin" },
      { name: "description", content: "Manage product catalog, packaging units, and master inventory." },
    ],
  }),
  component: lazyRouteComponent(() => import("@/components/admin-products"), "AdminProducts"),
});
