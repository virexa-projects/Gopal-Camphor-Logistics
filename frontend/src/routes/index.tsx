import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";
import type { OrderSearch } from "@/components/order-desk";
import { redirectAdminFromFieldRoute } from "@/lib/field-route-guard";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): OrderSearch => {
    const rawStep = search["step"];
    const rawStoreId = search["storeId"];
    return {
      ...(rawStep === "products" || rawStep === "send" || rawStep === "coupons" ? { step: rawStep } : {}),
      ...(typeof rawStoreId === "string" && rawStoreId.trim() ? { storeId: rawStoreId.trim() } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Take a field order | Gopal Karpooram" },
      { name: "description", content: "Select a store, add products and quantities, then submit your field order." },
    ],
  }),
  beforeLoad: ({ context }) => redirectAdminFromFieldRoute(context as Parameters<typeof redirectAdminFromFieldRoute>[0]),
  component: lazyRouteComponent(() => import("@/components/order-desk"), "OrderDesk"),
});
