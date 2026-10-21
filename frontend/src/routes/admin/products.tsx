import { createFileRoute } from "@tanstack/react-router";
import { AdminProducts } from "@/components/admin-products";

export const Route = createFileRoute("/admin/products")({
  head: () => ({
    meta: [
      { title: "Products | Gopal Karpooram Admin" },
      { name: "description", content: "Manage product catalog, packaging units, and master inventory." },
    ],
  }),
  component: AdminProducts,
});
