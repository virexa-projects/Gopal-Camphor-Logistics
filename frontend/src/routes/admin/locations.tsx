import { createFileRoute } from "@tanstack/react-router";
import { AdminLocations } from "@/components/admin-locations";

export const Route = createFileRoute("/admin/locations")({
  head: () => ({
    meta: [
      { title: "Master Locations | Gopal Karpooram Admin" },
      { name: "description", content: "Manage authoritative States, Districts, and Cities across all dropdowns." },
    ],
  }),
  component: AdminLocations,
});
