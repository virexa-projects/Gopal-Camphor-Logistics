import { createFileRoute } from "@tanstack/react-router";
import { AdminStaff } from "@/components/admin-staff";

export const Route = createFileRoute("/admin/team")({
  head: () => ({
    meta: [
      { title: "Staff & Team | Gopal Karpooram Admin" },
      { name: "description", content: "Manage field sales team, credentials, and access permissions." },
    ],
  }),
  component: AdminStaff,
});
