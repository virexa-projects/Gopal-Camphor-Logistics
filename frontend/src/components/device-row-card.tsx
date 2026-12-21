import * as React from "react";
import { RefreshCw, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { DeviceRow } from "@/lib/device-auth-api";
import { useAuthorizeReplacement, useRevokeDevice } from "@/hooks/useDeviceAdmin";
import { ConfirmActionDialog, DeviceLabel, Field, StatusPill } from "@/components/device-admin-parts";
import { formatWhen, personLabel } from "@/lib/device-format";

/**
 * A registered device (passkey). Approved devices can be revoked, and the admin can pre-authorize
 * a replacement (the user's next new device is approved automatically within 24h).
 */
export function DeviceRowCard({ device }: { device: DeviceRow }) {
  const revoke = useRevokeDevice();
  const authorize = useAuthorizeReplacement();
  const [dialog, setDialog] = React.useState<"revoke" | "replace" | null>(null);
  const isApproved = device.status === "approved";
  const onError = (err: Error) => toast.error(err.message);

  return (
    <article className="rounded-lg border border-border bg-card p-4 shadow-2xs">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{personLabel(device.userId)}</p>
          <DeviceLabel info={device.info} className="mt-0.5 text-xs text-muted-foreground" />
        </div>
        <div className="flex items-center gap-1.5">
          {/* Synced passkeys can exist on the owner's other devices (iCloud / Google Password Manager) */}
          {device.credentialBackedUp && (
            <span
              title="This passkey is synced by the device's password manager and may be usable on the owner's other devices signed into the same account."
              className="rounded-full bg-warning/15 px-2 py-0.5 text-[10px] font-semibold"
            >
              Synced passkey
            </span>
          )}
          <StatusPill status={device.status} />
        </div>
      </header>

      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label="Registered">{formatWhen(device.createdAt)}</Field>
        <Field label="Last used">{formatWhen(device.lastUsedAt)}</Field>
        <Field label="Last IP">{device.lastUsedIp || device.registeredIp || "—"}</Field>
        <Field label={isApproved ? "Approved" : "Ended"}>
          {isApproved
            ? device.approvedBy
              ? personLabel(device.approvedBy)
              : "Automatically"
            : `${formatWhen(device.revokedAt)}${device.revokeReason ? ` · ${device.revokeReason}` : ""}`}
        </Field>
      </dl>

      {isApproved && device.userId && (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" className="h-9 gap-1.5 text-xs" onClick={() => setDialog("replace")}>
            <RefreshCw className="size-3.5" /> Authorize replacement
          </Button>
          <Button variant="outline" className="h-9 gap-1.5 text-xs text-destructive hover:text-destructive" onClick={() => setDialog("revoke")}>
            <ShieldOff className="size-3.5" /> Revoke device
          </Button>
        </div>
      )}

      <ConfirmActionDialog
        open={dialog === "revoke"}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Revoke this device?"
        description="The user is signed out on this device immediately. Their next device will need your approval."
        confirmLabel="Revoke"
        destructive
        withReason
        pending={revoke.isPending}
        onConfirm={(reason) =>
          revoke.mutate(
            { id: device._id, reason },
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
      <ConfirmActionDialog
        open={dialog === "replace"}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Authorize a device replacement?"
        description="For the next 24 hours, the next new device this user registers is approved automatically and this device is signed out at that moment."
        confirmLabel="Authorize"
        pending={authorize.isPending}
        onConfirm={() =>
          device.userId &&
          authorize.mutate(device.userId._id, {
            onSuccess: (r) => {
              toast.success(r.message);
              setDialog(null);
            },
            onError,
          })
        }
      />
    </article>
  );
}
