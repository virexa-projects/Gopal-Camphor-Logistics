import { describe, expect, it } from "vitest";
import { ROLE_PERMISSIONS, STAFF_PERMISSIONS, STAFF_ROLES, normalizeStaff } from "@/lib/workspace-data";
import type { StaffMember } from "@/lib/workspace-data";

const base = { id: "x", name: "A", email: "", phone: "", password: "", agency: "All agencies", permissions: [] } as const;

describe("staff roles", () => {
  it("has only Admin and Marketing person", () => {
    expect([...STAFF_ROLES]).toEqual(["Admin", "Marketing person"]);
  });
  it("Admin gets all permissions, Marketing person gets order + catalog", () => {
    expect(ROLE_PERMISSIONS.Admin).toEqual([...STAFF_PERMISSIONS]);
    expect(ROLE_PERMISSIONS["Marketing person"]).toEqual(["Create orders", "View catalog"]);
  });
  it("migrates old records", () => {
    const old = normalizeStaff({ ...base, permissions: [], role: "Administrator", status: "Invitation draft" } as unknown as StaffMember);
    expect(old.role).toBe("Admin");
    expect(old.status).toBe("Active");
    expect(normalizeStaff({ ...base, permissions: [], role: "Agency lead", status: "Invitation draft" } as unknown as StaffMember).role).toBe("Marketing person");
  });
});
