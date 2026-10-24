import * as React from "react";
import {
  Building2,
  FileCheck2,
  Layers,
  Receipt,
  Shield,
  Sparkles,
  UsersRound,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { AuthUser } from "@/lib/api-client";

interface AdminPrivilegesCardProps {
  user: AuthUser | null;
}

const PRIVILEGES = [
  {
    icon: Layers,
    title: "Full Product & Pricing Catalog",
    desc: "Configure SKU units, prices, and regional slab discounts.",
  },
  {
    icon: UsersRound,
    title: "Field Team Governance",
    desc: "Create marketing executives and manage access rights.",
  },
  {
    icon: Building2,
    title: "Store & Outlet Registry",
    desc: "Register retail shops and assign geo-coordinates.",
  },
  {
    icon: FileCheck2,
    title: "Order Fulfillment Oversight",
    desc: "Inspect live orders dispatched across all territories.",
  },
  {
    icon: Receipt,
    title: "Expense Audits & Approvals",
    desc: "Review daily travel allowance, petrol bills, and claims.",
  },
];

/**
 * Admin Privileges and Security Snapshot Card (Rule 1 & Rule 3).
 * Visual summary of granted administrative credentials and system security specs.
 */
export function AdminPrivilegesCard({ user }: AdminPrivilegesCardProps) {
  return (
    <div className="space-y-6">
      {/* 1. Admin Privileges */}
      <Card className="border-border bg-card">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Shield className="size-4 text-primary" />
            <CardTitle className="text-base font-bold">
              Administrative Access
            </CardTitle>
          </div>
          <CardDescription className="text-xs">
            Your account is provisioned with supreme privileges across Gopal Karpooram.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          <div className="space-y-2.5">
            {PRIVILEGES.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={idx}
                  className="flex items-start gap-3 rounded-lg border border-border/70 bg-muted/20 p-2.5 text-xs"
                >
                  <div className="grid size-7 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                    <Icon className="size-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground">{item.title}</p>
                    <p className="text-[11px] text-muted-foreground">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* 2. Security Snapshot */}
      <Card className="border-border bg-card">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
           
            <CardTitle className="text-base font-bold">
              Session & Security
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-2.5 pt-0 text-xs">
          <div className="flex items-center justify-between py-1.5 border-b border-border/40">
            <span className="text-muted-foreground">Session Authentication</span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              HTTP-Only JWT Cookie
            </span>
          </div>
          <div className="flex items-center justify-between py-1.5 border-b border-border/40">
            <span className="text-muted-foreground">Password Encryption</span>
            <span className="font-mono font-medium text-foreground">bcrypt (10 rounds)</span>
          </div>
          <div className="flex items-center justify-between py-1.5 border-b border-border/40">
            <span className="text-muted-foreground">User ID</span>
            <span className="font-mono text-[11px] text-muted-foreground">
              {user?.id ? `${user.id.slice(0, 8)}...` : "—"}
            </span>
          </div>
          <div className="flex items-center justify-between py-1.5">
            <span className="text-muted-foreground">Role Clearance</span>
            <span className="rounded bg-destructive/10 px-2 py-0.5 font-semibold text-destructive uppercase tracking-wider text-[10px]">
              Master Admin
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
