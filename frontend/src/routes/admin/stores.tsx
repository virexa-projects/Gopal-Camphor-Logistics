import { createFileRoute } from "@tanstack/react-router";
import { AdminStores } from "@/components/admin-stores";

export const Route = createFileRoute("/admin/stores")({
  head: () => ({
    meta: [
      { title: "Stores & Outlets | Gopal Karpooram Admin" },
      { name: "description", content: "Manage agencies, store outlets, areas and address directories." },
    ],
  }),
  component: AdminStores,
});
