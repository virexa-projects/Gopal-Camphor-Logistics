import type { StaffMember } from "@/lib/workspace-data";

export function normalizePhone(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export type SignInResult = { ok: true; staff: StaffMember } | { ok: false; error: string };

/** Preview-only check against the Team list saved in this browser. Not secure. */
export function authenticateStaff(staff: StaffMember[], phone: string, password: string): SignInResult {
  const wanted = normalizePhone(phone);
  if (wanted.length !== 10) return { ok: false, error: "Enter your 10-digit phone number." };
  if (!password) return { ok: false, error: "Enter your password." };
  const person = staff.find((item) => item.phone && normalizePhone(item.phone) === wanted);
  if (!person || !person.password || person.password !== password) {
    return { ok: false, error: "Phone number or password is wrong." };
  }
  if (person.status !== "Active") return { ok: false, error: "Your account is inactive. Contact your admin." };
  return { ok: true, staff: person };
}
