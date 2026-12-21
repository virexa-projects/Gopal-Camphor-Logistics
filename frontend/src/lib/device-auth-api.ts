import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from "@simplewebauthn/browser";
import { apiFetch, type AuthUser } from "@/lib/api-client";

/**
 * API client for the single-device login (passkey) flow and the admin device dashboard.
 * Backend: backend/src/routes/auth.routes.ts (/api/auth/device/*) and routes/device.routes.ts.
 */

export type DeviceMode = "authenticate" | "register";

export type DeviceOptionsResponse =
  | { success: true; mode: "authenticate"; options: PublicKeyCredentialRequestOptionsJSON }
  | { success: true; mode: "register"; options: PublicKeyCredentialCreationOptionsJSON };

export interface DeviceVerifyResponse {
  success: boolean;
  status: "approved" | "pending";
  message: string;
  user?: AuthUser;
  requestId?: string;
}

export function requestDeviceOptions(mode: DeviceMode): Promise<DeviceOptionsResponse> {
  return apiFetch("/api/auth/device/options", { method: "POST", body: JSON.stringify({ mode }) });
}

export function verifyDevice(
  payload: { mode: "register"; response: RegistrationResponseJSON } | { mode: "authenticate"; response: AuthenticationResponseJSON }
): Promise<DeviceVerifyResponse> {
  return apiFetch("/api/auth/device/verify", { method: "POST", body: JSON.stringify(payload) });
}

// ---------------------------------------------------------------------------
// Admin dashboard
// ---------------------------------------------------------------------------

export interface DeviceInfo {
  deviceType: string;
  os: string;
  browser: string;
  userAgent: string;
}

export interface PersonRef {
  _id: string;
  name?: string;
  phone: string;
  role?: string;
  staffId?: string;
}

export interface DeviceRequestRow {
  _id: string;
  userId: PersonRef | null;
  type: "first_device" | "replacement";
  status: "pending" | "approved" | "rejected" | "cancelled";
  info: DeviceInfo;
  ip: string;
  location: string;
  attemptCount: number;
  lastAttemptAt: string;
  createdAt: string;
  decidedBy?: PersonRef | null;
  decidedAt?: string | null;
  reason?: string;
  previousDeviceId?: { _id: string; info: DeviceInfo; credentialBackedUp: boolean; lastUsedAt?: string | null } | null;
}

export interface DeviceRow {
  _id: string;
  userId: PersonRef | null;
  status: "approved" | "pending" | "revoked" | "rejected" | "superseded";
  info: DeviceInfo;
  credentialBackedUp: boolean;
  credentialDeviceType: "singleDevice" | "multiDevice";
  registeredIp: string;
  lastUsedAt?: string | null;
  lastUsedIp?: string;
  approvedAt?: string | null;
  approvedBy?: PersonRef | null;
  revokedAt?: string | null;
  revokedBy?: PersonRef | null;
  revokeReason?: string;
  createdAt: string;
}

export interface DeviceAuditRow {
  _id: string;
  event: string;
  userId: PersonRef | null;
  actorId: PersonRef | null;
  ip: string;
  userAgent: string;
  details: string;
  createdAt: string;
}

export interface DevicePolicy {
  autoApproveFirstDevice: boolean;
  repeatedAttemptAlertThreshold: number;
}

export interface CursorPage<T> {
  success: boolean;
  data: T[];
  nextCursor: string | null;
}

function qs(params: Record<string, string | undefined>) {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) search.set(k, v);
  const out = search.toString();
  return out ? `?${out}` : "";
}

export const deviceAdminApi = {
  requests: (status: string, cursor?: string) =>
    apiFetch<CursorPage<DeviceRequestRow>>(`/api/devices/requests${qs({ status, cursor, limit: "25" })}`),
  devices: (status: string, cursor?: string) =>
    apiFetch<CursorPage<DeviceRow>>(`/api/devices${qs({ status, cursor, limit: "25" })}`),
  audit: (cursor?: string, userId?: string) =>
    apiFetch<CursorPage<DeviceAuditRow>>(`/api/devices/audit${qs({ cursor, userId, limit: "30" })}`),
  pendingCount: () => apiFetch<{ success: boolean; count: number }>("/api/devices/pending-count"),
  policy: () => apiFetch<{ success: boolean; policy: DevicePolicy }>("/api/devices/policy"),
  updatePolicy: (policy: Partial<DevicePolicy>) =>
    apiFetch<{ success: boolean; policy: DevicePolicy; message: string }>("/api/devices/policy", {
      method: "PUT",
      body: JSON.stringify(policy),
    }),
  approve: (id: string) => apiFetch<{ message: string }>(`/api/devices/requests/${id}/approve`, { method: "POST" }),
  reject: (id: string, reason: string) =>
    apiFetch<{ message: string }>(`/api/devices/requests/${id}/reject`, { method: "POST", body: JSON.stringify({ reason }) }),
  revoke: (id: string, reason: string) =>
    apiFetch<{ message: string }>(`/api/devices/${id}/revoke`, { method: "POST", body: JSON.stringify({ reason }) }),
  authorizeReplacement: (userId: string) =>
    apiFetch<{ message: string }>(`/api/devices/users/${userId}/authorize-replacement`, { method: "POST" }),
};
