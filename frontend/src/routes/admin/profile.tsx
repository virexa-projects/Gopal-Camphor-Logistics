import { createFileRoute } from "@tanstack/react-router";
import { AdminProfile } from "@/components/admin-profile";

export const Route = createFileRoute("/admin/profile")({
  head: () => ({
    meta: [
      { title: "Admin Profile | Gopal Karpooram" },
      { name: "description", content: "Manage administrator profile, credentials, and security settings." },
    ],
  }),
  component: AdminProfile,
});
