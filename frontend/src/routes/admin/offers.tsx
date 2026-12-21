import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/offers")({
  head: () => ({
    meta: [
      { title: "Offers & Coupons | Gopal Karpooram Admin" },
      { name: "description", content: "Create order value threshold coupons and regional discounts." },
    ],
  }),
  component: lazyRouteComponent(() => import("@/components/admin-offers"), "AdminOffers"),
});
