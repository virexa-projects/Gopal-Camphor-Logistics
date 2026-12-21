import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/devices")({
  head: () => ({
    meta: [
      { title: "Device authorization | Gopal Karpooram Admin" },
      { name: "description", content: "Approve, reject and revoke the single authorized device of each account." },
    ],
  }),
  component: lazyRouteComponent(() => import("@/components/admin-devices"), "AdminDevices"),
});
