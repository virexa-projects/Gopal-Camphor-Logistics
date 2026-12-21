import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AdminStaff } from "@/components/admin-staff";
import type { StaffItem } from "@/lib/staff-api";

const { deleteStaffMock, MOCK_STAFF } = vi.hoisted(() => ({
  deleteStaffMock: vi.fn(),
  MOCK_STAFF: [
    {
      id: "admin-1",
      staffId: "EMP-001",
      name: "Chief Admin",
      role: "admin",
      phone: "9944943245",
      address: "Coimbatore",
      photo: "",
      state: "",
      district: "",
      status: "active",
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    },
    {
      id: "staff-1",
      staffId: "EMP-002",
      name: "Mohan",
      role: "marketing",
      phone: "9000000002",
      address: "Salem",
      photo: "",
      state: "Tamil Nadu",
      district: "Salem",
      status: "active",
      createdAt: "2026-12-02T00:00:00.000Z",
      updatedAt: "2026-12-02T00:00:00.000Z",
    },
  ] satisfies StaffItem[],
}));

vi.mock("@/lib/staff-api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/staff-api")>();
  return {
    ...actual,
    getStaffList: vi.fn().mockResolvedValue({
      success: true,
      data: MOCK_STAFF,
      pagination: { page: 1, limit: 12, total: 2, totalPages: 1 },
    }),
    deleteStaff: (...args: Parameters<typeof actual.deleteStaff>) => deleteStaffMock(...args),
  };
});

vi.mock("@/hooks/useStoreLocations", () => ({
  useStoreLocations: () => ({ states: ["Tamil Nadu"], districtsByState: { "Tamil Nadu": ["Salem"] } }),
}));

describe("AdminStaff admin deletion guard", () => {
  it("disables delete action on administrator accounts while allowing staff removal", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <AdminStaff />
      </QueryClientProvider>
    );

    expect(await screen.findByText("Chief Admin")).toBeInTheDocument();

    const adminDeleteBtn = screen.getByRole("button", {
      name: /administrator accounts cannot be deleted/i,
    });
    expect(adminDeleteBtn).toBeDisabled();
    fireEvent.click(adminDeleteBtn);
    expect(deleteStaffMock).not.toHaveBeenCalled();

    const staffDeleteBtn = screen.getByRole("button", { name: /remove mohan/i });
    expect(staffDeleteBtn).toBeEnabled();
    fireEvent.click(staffDeleteBtn);
    expect(await screen.findByText(/remove staff member/i)).toBeInTheDocument();
  });
});

