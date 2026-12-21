import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/locations")({
  head: () => ({
    meta: [
      { title: "Master Locations | Gopal Karpooram Admin" },
      { name: "description", content: "Manage authoritative States, Districts, and Cities across all dropdowns." },
    ],
  }),
  component: lazyRouteComponent(() => import("@/components/admin-locations"), "AdminLocations"),
});
