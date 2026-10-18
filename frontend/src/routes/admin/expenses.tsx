import { createFileRoute } from "@tanstack/react-router";
import { AdminExpenses } from "@/components/admin-expenses";

export const Route = createFileRoute("/admin/expenses")({
  head: () => ({
    meta: [
      { title: "Field Expenses | Gopal Karpooram Admin" },
      { name: "description", content: "Audit daily travel and food expenses logged by marketing staff." },
    ],
  }),
  component: AdminExpenses,
});
