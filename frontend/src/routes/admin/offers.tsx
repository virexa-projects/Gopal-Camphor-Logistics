import { createFileRoute } from "@tanstack/react-router";
import { AdminOffers } from "@/components/admin-offers";

export const Route = createFileRoute("/admin/offers")({
  head: () => ({
    meta: [
      { title: "Offers & Coupons | Gopal Karpooram Admin" },
      { name: "description", content: "Create order value threshold coupons and regional discounts." },
    ],
  }),
  component: AdminOffers,
});
