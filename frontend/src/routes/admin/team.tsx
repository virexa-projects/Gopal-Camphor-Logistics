import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/team")({
  head: () => ({
    meta: [
      { title: "Staff & Team | Gopal Karpooram Admin" },
      { name: "description", content: "Manage field sales team, credentials, and access permissions." },
    ],
  }),
  component: lazyRouteComponent(() => import("@/components/admin-staff"), "AdminStaff"),
});
