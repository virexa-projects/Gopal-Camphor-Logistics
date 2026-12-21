import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";
import { guardOrderHistoryRoute } from "@/lib/field-route-guard";

export const Route = createFileRoute("/orders")({
  // Blocks Admin (-> /admin) and Marketing staff (-> /) from the Order history module
  beforeLoad: ({ context }) => guardOrderHistoryRoute(context),
  head: () => ({
    meta: [
      { title: "Order history | Gopal Karpooram field sales" },
      { name: "description", content: "Search and filter the field orders you have sent." },
      { property: "og:title", content: "Order history | Gopal Karpooram field sales" },
      { property: "og:description", content: "Search and filter the field orders you have sent." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: lazyRouteComponent(() => import("@/components/orders-history-page"), "OrdersPage"),
});
