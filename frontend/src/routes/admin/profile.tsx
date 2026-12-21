import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/profile")({
  head: () => ({
    meta: [
      { title: "Company Profile | Gopal Karpooram" },
      { name: "description", content: "Manage enterprise company profile, credentials, and settings." },
    ],
  }),
  component: lazyRouteComponent(() => import("@/components/admin-profile"), "AdminProfile"),
});
