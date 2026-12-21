import type { PersonRef } from "@/lib/device-auth-api";

/** Display helpers for the admin Devices dashboard. */
export function formatWhen(iso?: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

export function personLabel(p?: PersonRef | null): string {
  if (!p) return "Deleted user";
  return p.name ? `${p.name} (+91 ${p.phone})` : `+91 ${p.phone}`;
}
