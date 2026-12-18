import { describe, expect, it } from "vitest";
import {
  isPhoneLikeStaffName,
  resolveStaffDisplayName,
  resolveStaffFirstInitial,
  resolveStaffFirstName,
} from "@/lib/staff-display";

describe("staff-display helpers", () => {
  it("ignores phone-number names and never shows numeric initials like '9'", () => {
    expect(isPhoneLikeStaffName("9944943242", "9944943242")).toBe(true);
    expect(isPhoneLikeStaffName("+91 9944943242")).toBe(true);

    expect(resolveStaffDisplayName("9944943242", "9944943242", "Marketing person")).toBe("Marketing person");
    expect(resolveStaffFirstName("9944943242", "9944943242", "Marketing person")).toBe("Marketing person");
    expect(resolveStaffFirstInitial("9944943242", "9944943242", "Marketing person")).toBe("M");
  });

  it("extracts staff first name and alphabetic initial for multi-word real names", () => {
    expect(resolveStaffDisplayName("Ramesh Kumar", "9944943242", "Marketing person")).toBe("Ramesh Kumar");
    expect(resolveStaffFirstName("Ramesh Kumar", "9944943242", "Marketing person")).toBe("Ramesh");
    expect(resolveStaffFirstInitial("Ramesh Kumar", "9944943242", "Marketing person")).toBe("R");
  });
});

