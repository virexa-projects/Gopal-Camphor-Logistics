import * as React from "react";
import { History, Loader2, MonitorSmartphone, ShieldCheck, ShieldQuestion, ShieldX } from "lucide-react";
import { TableEmpty } from "@/components/admin-table";
import { DeviceRequestCard } from "@/components/device-request-card";
import { DeviceRowCard } from "@/components/device-row-card";
import { LoadMore } from "@/components/device-admin-parts";
import { formatWhen, personLabel } from "@/lib/device-format";
import {
  useDeviceAudit,
  useDeviceList,
  useDeviceRequests,
  usePendingDeviceCount,
} from "@/hooks/useDeviceAdmin";

/**
 * Admin > Devices: single-device login control centre.
 * Tabs: Pending requests · Authorized devices · Rejected · Revoked · History (audit trail).
 */
type Tab = "pending" | "approved" | "rejected" | "revoked" | "history";

const TABS: { id: Tab; label: string; icon: typeof ShieldCheck }[] = [
  { id: "pending", label: "Pending", icon: ShieldQuestion },
  { id: "approved", label: "Authorized devices", icon: ShieldCheck },
  { id: "rejected", label: "Rejected", icon: ShieldX },
  { id: "revoked", label: "Revoked", icon: MonitorSmartphone },
  { id: "history", label: "History", icon: History },
];

export function AdminDevices() {
  const [tab, setTab] = React.useState<Tab>("pending");
  const pendingCount = usePendingDeviceCount();

  return (
    <section aria-label="Devices">
      <div className="mb-6">
        <p className="app-kicker mb-1.5">SECURITY</p>
        <h1 className="app-page-title">Device authorization</h1>
        <p className="app-subtitle mt-1 max-w-2xl">
          Every account can sign in from one authorized device only. Sign-ins from any other device are blocked until you approve them here.
        </p>
      </div>

      <div role="tablist" aria-label="Device views" className="mb-4 flex gap-1.5 overflow-x-auto pb-1">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
              tab === id ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="size-3.5" />
            {label}
            {id === "pending" && (pendingCount.data ?? 0) > 0 && (
              <span className="rounded-full bg-destructive px-1.5 text-[10px] text-destructive-foreground">{pendingCount.data}</span>
            )}
          </button>
        ))}
      </div>

      {tab === "pending" && <RequestList status="pending" emptyTitle="No pending device requests" emptyHint="New-device sign-ins that need your decision appear here instantly." />}
      {tab === "approved" && <DeviceList status="approved" emptyTitle="No authorized devices yet" emptyHint="Each user's device appears here after their first sign-in." />}
      {tab === "rejected" && <RequestList status="rejected" emptyTitle="No rejected requests" emptyHint="Requests you reject are kept here for reference." />}
      {tab === "revoked" && <DeviceList status="revoked" emptyTitle="No revoked devices" emptyHint="Replaced and revoked devices are kept here as history." />}
      {tab === "history" && <AuditList />}
    </section>
  );
}

function ListState({ loading, error }: { loading: boolean; error: Error | null }) {
  if (loading) return <Loader2 className="mx-auto my-10 size-6 animate-spin text-muted-foreground" />;
  if (error) return <p className="py-10 text-center text-sm text-destructive">{error.message}</p>;
  return null;
}

function RequestList({ status, emptyTitle, emptyHint }: { status: string; emptyTitle: string; emptyHint: string }) {
  const q = useDeviceRequests(status);
  const rows = q.data?.pages.flatMap((p) => p.data) ?? [];
  if (q.isLoading || q.error) return <ListState loading={q.isLoading} error={q.error} />;
  if (rows.length === 0) return <div className="rounded-lg border border-border bg-card"><TableEmpty icon={ShieldQuestion} title={emptyTitle} hint={emptyHint} /></div>;
  return (
    <div className="space-y-3">
      <div className="grid gap-3 xl:grid-cols-2">
        {rows.map((r) => <DeviceRequestCard key={r._id} request={r} />)}
      </div>
      <LoadMore hasMore={Boolean(q.hasNextPage)} loading={q.isFetchingNextPage} onClick={() => q.fetchNextPage()} />
    </div>
  );
}

function DeviceList({ status, emptyTitle, emptyHint }: { status: string; emptyTitle: string; emptyHint: string }) {
  const q = useDeviceList(status);
  const rows = q.data?.pages.flatMap((p) => p.data) ?? [];
  if (q.isLoading || q.error) return <ListState loading={q.isLoading} error={q.error} />;
  if (rows.length === 0) return <div className="rounded-lg border border-border bg-card"><TableEmpty icon={MonitorSmartphone} title={emptyTitle} hint={emptyHint} /></div>;
  return (
    <div className="space-y-3">
      <div className="grid gap-3 xl:grid-cols-2">
        {rows.map((d) => <DeviceRowCard key={d._id} device={d} />)}
      </div>
      <LoadMore hasMore={Boolean(q.hasNextPage)} loading={q.isFetchingNextPage} onClick={() => q.fetchNextPage()} />
    </div>
  );
}

const EVENT_LABELS: Record<string, string> = {
  login_success: "Signed in",
  login_blocked: "Sign-in blocked",
  login_failed: "Device verification failed",
  device_registered: "Device registered",
  request_created: "New device request",
  request_repeated: "Repeated new device attempt",
  request_approved: "Device approved",
  request_rejected: "Device rejected",
  device_revoked: "Device revoked",
  enrollment_authorized: "Replacement authorized",
  policy_updated: "Policy updated",
  sessions_revoked: "Sessions ended",
};

const ALERT_EVENTS = new Set(["login_blocked", "login_failed", "request_repeated", "request_rejected", "device_revoked"]);

function AuditList() {
  const q = useDeviceAudit();
  const rows = q.data?.pages.flatMap((p) => p.data) ?? [];
  if (q.isLoading || q.error) return <ListState loading={q.isLoading} error={q.error} />;
  if (rows.length === 0) return <div className="rounded-lg border border-border bg-card"><TableEmpty icon={History} title="No device activity yet" hint="Sign-ins and admin decisions are recorded here." /></div>;
  return (
    <div className="space-y-3">
      <ol className="divide-y divide-border rounded-lg border border-border bg-card">
        {rows.map((e) => (
          <li key={e._id} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
            <span className={`w-48 shrink-0 text-xs font-semibold ${ALERT_EVENTS.has(e.event) ? "text-destructive" : ""}`}>
              {EVENT_LABELS[e.event] || e.event}
            </span>
            <span className="min-w-0 flex-1 truncate text-xs">
              {personLabel(e.userId)}
              {e.actorId ? <span className="text-muted-foreground"> · by {personLabel(e.actorId)}</span> : null}
              {e.details ? <span className="text-muted-foreground"> · {e.details}</span> : null}
            </span>
            <span className="shrink-0 text-[11px] text-muted-foreground">
              {e.ip ? `${e.ip} · ` : ""}
              {formatWhen(e.createdAt)}
            </span>
          </li>
        ))}
      </ol>
      <LoadMore hasMore={Boolean(q.hasNextPage)} loading={q.isFetchingNextPage} onClick={() => q.fetchNextPage()} />
    </div>
  );
}
