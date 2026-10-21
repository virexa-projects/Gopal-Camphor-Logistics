import { createFileRoute } from "@tanstack/react-router";
import { AdminPricing } from "@/components/admin-pricing";

export const Route = createFileRoute("/admin/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing | Gopal Karpooram Admin" },
      { name: "description", content: "Set regional prices by state, district and agency." },
    ],
  }),
  component: AdminPricing,
});
