import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FieldProfileDropdown } from "@/components/field-header";
import { WorkspaceProvider } from "@/lib/workspace-data";
import { useAuthStore } from "@/store/useAuthStore";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...props }: { to: string; children: React.ReactNode; className?: string }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/components/field-session", () => ({
  useSignOut: () => vi.fn(),
}));

describe("FieldProfileDropdown", () => {
  it("shows staff first name letter in avatar and first name in pill without phone digits", () => {
    useAuthStore.setState({
      user: {
        id: "u1",
        phone: "9944943242",
        name: "Ramesh Kumar",
        role: "marketing",
      },
      isAuthenticated: true,
      isLoading: false,
    });

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <WorkspaceProvider>
          <FieldProfileDropdown />
        </WorkspaceProvider>
      </QueryClientProvider>
    );

    expect(screen.getAllByText("R").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Ramesh")).toBeInTheDocument();
    expect(screen.queryByText("9")).not.toBeInTheDocument();
  });

  it("never renders '9' or phone number when staff name in DB matches phone digits", () => {
    useAuthStore.setState({
      user: {
        id: "u2",
        phone: "9944943242",
        name: "9944943242",
        role: "marketing",
      },
      isAuthenticated: true,
      isLoading: false,
    });

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <WorkspaceProvider>
          <FieldProfileDropdown />
        </WorkspaceProvider>
      </QueryClientProvider>
    );

    expect(screen.getAllByText("M").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Marketing person")).toBeInTheDocument();
    expect(screen.queryByText("9")).not.toBeInTheDocument();
    expect(screen.queryByText("9944943242")).not.toBeInTheDocument();
  });
});

