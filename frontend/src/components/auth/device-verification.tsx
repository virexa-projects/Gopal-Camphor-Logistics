import * as React from "react";
import { ArrowLeft, Clock3, Fingerprint, Loader2, MonitorSmartphone, ShieldAlert, ShieldCheck, ShieldX } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AuthUser } from "@/lib/api-client";
import type { DeviceMode } from "@/lib/device-auth-api";
import { useDeviceVerification, type DeviceStepState } from "@/hooks/useDeviceVerification";

interface DeviceVerificationProps {
  /** Mode suggested by the login response (known passkeys exist -> "authenticate"). */
  initialMode: DeviceMode;
  onSuccess: (user: AuthUser) => void;
  /** Back to the phone/password form (also used when the pre-auth window expired). */
  onBack: () => void;
}

/**
 * Second sign-in step: prove this is the account's authorized device with a passkey
 * (Windows Hello, Touch ID / Face ID, Android screen lock). Shown inside the login card,
 * responsive from 320px phones to desktop.
 */
export function DeviceVerification({ initialMode, onSuccess, onBack }: DeviceVerificationProps) {
  const { state, run } = useDeviceVerification();
  const onSuccessRef = React.useRef(onSuccess);
  onSuccessRef.current = onSuccess;
  const notifiedUserRef = React.useRef<AuthUser | null>(null);

  // Notify parent exactly once per verified user so inline parent callbacks cannot re-trigger navigation loops.
  React.useEffect(() => {
    if (state.kind === "success" && notifiedUserRef.current !== state.user) {
      notifiedUserRef.current = state.user;
      onSuccessRef.current(state.user);
    }
  }, [state]);

  const working = state.kind === "working";

  return (
    <div className="space-y-4" aria-live="polite">
      <StatusPanel state={state} initialMode={initialMode} />

      {/* Primary action depends on where we are in the flow */}
      {!isTerminal(state) && (
        <div className="space-y-2">
          <Button
            type="button"
            className="h-11 w-full gap-2 font-semibold"
            disabled={working}
            onClick={() => run(state.kind === "no-passkey" ? "authenticate" : initialMode)}
          >
            {working ? <Loader2 className="size-4 animate-spin" /> : <Fingerprint className="size-4" />}
            {working
              ? "Waiting for your device..."
              : initialMode === "register" && state.kind !== "no-passkey"
              ? "Register this device"
              : "Verify with this device"}
          </Button>

          {/* A new device has no passkey yet: let the user ask the admin for access */}
          {(state.kind === "no-passkey" || (initialMode === "authenticate" && state.kind === "idle")) && (
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full gap-2 text-xs font-semibold sm:text-sm"
              disabled={working}
              onClick={() => run("register")}
            >
              <MonitorSmartphone className="size-4" />
              This is a new device — request access
            </Button>
          )}
        </div>
      )}

      {state.kind === "revoked" && (
        <Button type="button" variant="outline" className="h-11 w-full gap-2 font-semibold" onClick={() => run("register")}>
          <MonitorSmartphone className="size-4" /> Request access again
        </Button>
      )}

      {state.kind !== "success" && (
        <button
          type="button"
          onClick={onBack}
          className="mx-auto flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" /> Back to sign in
        </button>
      )}
    </div>
  );
}

/** States after which retrying the same passkey action is pointless. */
function isTerminal(state: DeviceStepState) {
  return [
    "pending",
    "rejected",
    "revoked",
    "insecure-context",
    "no-screen-lock",
    "unsupported",
    "expired",
    "success",
  ].includes(state.kind);
}

function StatusPanel({ state, initialMode }: { state: DeviceStepState; initialMode: DeviceMode }) {
  const intro =
    initialMode === "register"
      ? "Secure your account on this device. You'll be asked for your fingerprint, face or device PIN."
      : "Confirm it's you with this device's fingerprint, face or PIN.";

  const tone: Record<string, { icon: React.ReactNode; cls: string; title: string }> = {
    pending: { icon: <Clock3 className="size-5" />, cls: "border-warning/30 bg-warning/10 text-foreground", title: "Waiting for administrator approval" },
    rejected: { icon: <ShieldX className="size-5" />, cls: "border-destructive/30 bg-destructive/10 text-destructive", title: "Device rejected" },
    revoked: { icon: <ShieldX className="size-5" />, cls: "border-destructive/30 bg-destructive/10 text-destructive", title: "Device no longer authorized" },
    "insecure-context": { icon: <ShieldAlert className="size-5" />, cls: "border-warning/30 bg-warning/10 text-foreground", title: "HTTPS or localhost required" },
    "no-screen-lock": { icon: <ShieldAlert className="size-5" />, cls: "border-destructive/30 bg-destructive/10 text-destructive", title: "Set up this device's screen lock" },
    unsupported: { icon: <ShieldAlert className="size-5" />, cls: "border-destructive/30 bg-destructive/10 text-destructive", title: "Device sign-in unavailable" },
    expired: { icon: <Clock3 className="size-5" />, cls: "border-border bg-muted/50 text-foreground", title: "Session expired" },
    error: { icon: <ShieldAlert className="size-5" />, cls: "border-destructive/30 bg-destructive/10 text-destructive", title: "Verification failed" },
    "no-passkey": { icon: <MonitorSmartphone className="size-5" />, cls: "border-border bg-muted/50 text-foreground", title: "Passkey not found on this device" },
  };

  if (state.kind === "success") {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-primary/20 bg-primary/5 p-3.5">
        <Loader2 className="mt-0.5 size-5 shrink-0 animate-spin text-primary" />
        <div className="min-w-0">
          <p className="text-sm font-semibold">Device verified</p>
          <p className="mt-0.5 text-xs leading-5 text-muted-foreground">Opening your workspace...</p>
        </div>
      </div>
    );
  }

  if (state.kind === "idle" || state.kind === "working") {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-primary/20 bg-primary/5 p-3.5">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" />
        <div className="min-w-0">
          <p className="text-sm font-semibold">One account, one device</p>
          <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{intro}</p>
        </div>
      </div>
    );
  }

  const t = tone[state.kind]!;
  return (
    <div role={state.kind === "pending" ? "status" : "alert"} className={`flex items-start gap-3 rounded-lg border p-3.5 ${t.cls}`}>
      <span className="mt-0.5 shrink-0">{t.icon}</span>
      <div className="min-w-0">
        <p className="text-sm font-semibold">{t.title}</p>
        <p className="mt-0.5 text-xs leading-5 opacity-90">{state.message}</p>
      </div>
    </div>
  );
}
