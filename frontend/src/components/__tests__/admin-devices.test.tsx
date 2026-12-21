import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AdminDevices } from "@/components/admin-devices";

vi.mock("@/lib/device-auth-api", () => ({
  deviceAdminApi: {
    requests: vi.fn(async () => ({ success: true, data: [], nextCursor: null })),
    devices: vi.fn(async () => ({ success: true, data: [], nextCursor: null })),
    audit: vi.fn(async () => ({ success: true, data: [], nextCursor: null })),
    pendingCount: vi.fn(async () => ({ success: true, count: 0 })),
    policy: vi.fn(async () => ({
      success: true,
      policy: { autoApproveFirstDevice: true, repeatedAttemptAlertThreshold: 3 },
    })),
  },
}));

describe("AdminDevices", () => {
  it("renders Device authorization views without the Auto-approve first device UI toggle", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <AdminDevices />
      </QueryClientProvider>
    );

    expect(await screen.findByText(/no pending device requests/i)).toBeInTheDocument();
    expect(screen.queryByText(/auto-approve first device/i)).toBeNull();
    expect(screen.queryByText(/very first device is trusted automatically/i)).toBeNull();
  });
});

