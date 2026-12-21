import * as React from "react";
import { ArrowRight, Check, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { DeviceRequestRow } from "@/lib/device-auth-api";
import { useApproveDevice, useRejectDevice } from "@/hooks/useDeviceAdmin";
import { ConfirmActionDialog, DeviceLabel, Field, StatusPill } from "@/components/device-admin-parts";
import { formatWhen, personLabel } from "@/lib/device-format";

/**
 * One device access request. Pending requests show Approve / Reject; decided ones show who
 * decided and when. Card layout so it reads well on phones (admins approve on the go).
 */
export function DeviceRequestCard({ request }: { request: DeviceRequestRow }) {
  const approve = useApproveDevice();
  const reject = useRejectDevice();
  const [dialog, setDialog] = React.useState<"approve" | "reject" | null>(null);
  const isPending = request.status === "pending";
  const user = request.userId;

  const onError = (err: Error) => toast.error(err.message);

  return (
    <article className="rounded-lg border border-border bg-card p-4 shadow-2xs">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{personLabel(user)}</p>
          <p className="text-[11px] text-muted-foreground">
            {user?.staffId ? `${user.staffId} · ` : ""}
            <span className="capitalize">{user?.role || "—"}</span> ·{" "}
            {request.type === "replacement" ? "New device (replacement)" : "First device"}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {request.attemptCount > 1 && (
            <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-semibold text-destructive">
              {request.attemptCount} attempts
            </span>
          )}
          <StatusPill status={request.status} />
        </div>
      </header>

      {/* Existing -> new device, the core of the admin's decision */}
      <div className="mt-3 grid grid-cols-1 items-center gap-2 rounded-md bg-muted/40 p-3 sm:grid-cols-[1fr_auto_1fr]">
        <Field label="Current device">
          <DeviceLabel info={request.previousDeviceId?.info} />
        </Field>
        <ArrowRight className="hidden size-4 text-muted-foreground sm:block" />
        <Field label="New device">
          <DeviceLabel info={request.info} className="font-semibold" />
        </Field>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label="IP address">{request.ip || "—"}</Field>
        <Field label="Location">{request.location || "Not available"}</Field>
        <Field label="First attempt">{formatWhen(request.createdAt)}</Field>
        <Field label="Last attempt">{formatWhen(request.lastAttemptAt)}</Field>
      </dl>

      {!isPending && (
        <p className="mt-3 text-[11px] text-muted-foreground">
          {request.status === "approved" ? "Approved" : request.status === "rejected" ? "Rejected" : "Closed"} by{" "}
          {request.decidedBy ? personLabel(request.decidedBy) : "system"} on {formatWhen(request.decidedAt)}
          {request.reason ? ` — “${request.reason}”` : ""}
        </p>
      )}

      {isPending && (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" className="h-9 gap-1.5 text-xs" onClick={() => setDialog("reject")}>
            <X className="size-3.5" /> Reject
          </Button>
          <Button className="h-9 gap-1.5 text-xs" onClick={() => setDialog("approve")}>
            <Check className="size-3.5" /> Approve new device
          </Button>
        </div>
      )}

      <ConfirmActionDialog
        open={dialog === "approve"}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Approve this device?"
        description={
          request.type === "replacement"
            ? "The new device becomes the ONLY authorized device. The current device is signed out immediately and can no longer sign in."
            : "This becomes the user's authorized device."
        }
        confirmLabel="Approve"
        pending={approve.isPending}
        onConfirm={() =>
          approve.mutate(request._id, {
            onSuccess: (r) => {
              toast.success(r.message);
              setDialog(null);
            },
            onError,
          })
        }
      />
      <ConfirmActionDialog
        open={dialog === "reject"}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Reject this device?"
        description="The new device stays blocked. The user's current device keeps working."
        confirmLabel="Reject"
        destructive
        withReason
        pending={reject.isPending}
        onConfirm={(reason) =>
          reject.mutate(
            { id: request._id, reason },
            {
              onSuccess: (r) => {
                toast.success(r.message);
                setDialog(null);
              },
              onError,
            }
          )
        }
      />
    </article>
  );
}
