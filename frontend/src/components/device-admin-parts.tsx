import * as React from "react";
import { Laptop, Loader2, Smartphone, Tablet } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { DeviceInfo } from "@/lib/device-auth-api";

/**
 * Small presentational building blocks shared by the admin Devices tabs (Rule 3: reuse).
 */

export function DeviceIcon({ type, className = "size-4" }: { type?: string; className?: string }) {
  if (type === "mobile") return <Smartphone className={className} />;
  if (type === "tablet") return <Tablet className={className} />;
  return <Laptop className={className} />;
}

/** "Windows · Edge" with a device-type icon. */
export function DeviceLabel({ info, className = "" }: { info?: DeviceInfo | null | undefined; className?: string }) {
  if (!info) return <span className={`text-muted-foreground ${className}`}>No device</span>;
  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 ${className}`}>
      <DeviceIcon type={info.deviceType} className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="truncate">
        {info.os} · {info.browser}
      </span>
    </span>
  );
}

const TONES = {
  pending: "bg-warning/15 text-foreground",
  approved: "bg-success/15 text-success",
  rejected: "bg-destructive/10 text-destructive",
  revoked: "bg-destructive/10 text-destructive",
  cancelled: "bg-muted text-muted-foreground",
  superseded: "bg-muted text-muted-foreground",
} as const;

export function StatusPill({ status }: { status: string }) {
  const cls = TONES[status as keyof typeof TONES] ?? "bg-muted text-muted-foreground";
  return <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${cls}`}>{status}</span>;
}

/** Label/value row used in the cards. */
export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 truncate text-xs">{children}</dd>
    </div>
  );
}

/**
 * Confirmation dialog with an optional reason box (reject / revoke) — one component for every
 * destructive device action.
 */
export function ConfirmActionDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  withReason?: boolean;
  pending?: boolean;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = React.useState("");
  React.useEffect(() => {
    if (props.open) setReason("");
  }, [props.open]);

  return (
    <AlertDialog open={props.open} onOpenChange={props.onOpenChange}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>{props.title}</AlertDialogTitle>
          <AlertDialogDescription>{props.description}</AlertDialogDescription>
        </AlertDialogHeader>
        {props.withReason && (
          <div>
            <label htmlFor="device-action-reason" className="text-xs font-semibold text-muted-foreground">
              Reason (optional, shown to the user)
            </label>
            <textarea
              id="device-action-reason"
              value={reason}
              maxLength={300}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              className="mt-1.5 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={props.pending}>Cancel</AlertDialogCancel>
          <Button
            variant={props.destructive ? "destructive" : "default"}
            disabled={props.pending}
            onClick={() => props.onConfirm(reason.trim())}
            className="gap-2"
          >
            {props.pending && <Loader2 className="size-4 animate-spin" />}
            {props.confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** "Load more" footer for cursor-paginated lists. */
export function LoadMore({ hasMore, loading, onClick }: { hasMore: boolean; loading: boolean; onClick: () => void }) {
  if (!hasMore) return null;
  return (
    <div className="flex justify-center pt-2">
      <Button variant="outline" size="sm" disabled={loading} onClick={onClick} className="gap-2 text-xs">
        {loading && <Loader2 className="size-3.5 animate-spin" />} Load more
      </Button>
    </div>
  );
}
