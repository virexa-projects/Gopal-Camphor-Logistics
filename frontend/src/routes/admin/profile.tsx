import { createFileRoute } from "@tanstack/react-router";
import { AdminProfile } from "@/components/admin-profile";

export const Route = createFileRoute("/admin/profile")({
  head: () => ({
    meta: [
      { title: "Company Profile | Gopal Karpooram" },
      { name: "description", content: "Manage enterprise company profile, credentials, and settings." },
    ],
  }),
  component: AdminProfile,
});
