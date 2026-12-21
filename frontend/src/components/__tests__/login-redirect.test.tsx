import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getRouter } from "@/router";
import { useAuthStore } from "@/store/useAuthStore";

const webauthn = vi.hoisted(() => ({
  supports: vi.fn(() => true),
  platform: vi.fn(async () => true),
  startAuthentication: vi.fn(async () => ({ id: "cred-1" })),
  startRegistration: vi.fn(async () => ({ id: "cred-1" })),
}));

vi.mock("@simplewebauthn/browser", () => ({
  browserSupportsWebAuthn: webauthn.supports,
  platformAuthenticatorIsAvailable: webauthn.platform,
  startAuthentication: webauthn.startAuthentication,
  startRegistration: webauthn.startRegistration,
  WebAuthnError: class WebAuthnError extends Error {
    code = "";
  },
}));

describe("Login -> Passkey -> Admin redirect", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.scrollTo = vi.fn();
    useAuthStore.setState({ user: null, isAuthenticated: false, isLoading: true });
    window.history.replaceState({}, "", "/admin");
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("redirects immediately to /admin/dashboard after passkey approval without manual refresh", async () => {
    let signedInUser: Record<string, unknown> | null = null;

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/auth/me")) {
        if (!signedInUser) {
          return new Response(JSON.stringify({ success: false, message: "Not authenticated" }), {
            status: 401,
            headers: { "content-type": "application/json" },
          });
        }
        return new Response(JSON.stringify({ success: true, user: signedInUser }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.endsWith("/api/auth/status")) {
        return new Response(
          JSON.stringify({ success: true, hasAdmin: true, hasUsers: true, userCount: 1, adminCount: 1 }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      if (url.endsWith("/api/auth/company")) {
        return new Response(
          JSON.stringify({ success: true, company: { name: "Gopal Karpooram", logo: "", tagline: "Field sales" } }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      if (url.endsWith("/api/auth/login")) {
        return new Response(
          JSON.stringify({ success: true, step: "device", deviceMode: "authenticate", message: "ok" }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      if (url.endsWith("/api/auth/device/options")) {
        return new Response(
          JSON.stringify({ success: true, mode: "authenticate", options: { challenge: "abc" } }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      if (url.endsWith("/api/auth/device/verify")) {
        signedInUser = {
          id: "u1",
          phone: "9944943245",
          name: "Gokul Admin",
          role: "admin",
          companyName: "GOKUL ENTERPRISES",
          staffId: "EMP-001",
        };
        return new Response(
          JSON.stringify({ success: true, status: "approved", message: "Welcome back", user: signedInUser }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      if (url.includes("/api/orders/analytics")) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              kpis: {
                netRevenue: 0,
                ordersCount: 0,
                visitsCount: 0,
                avgOrderValue: 0,
                todayRevenue: 0,
                todayOrders: 0,
                todayVisits: 0,
                storesCovered: 0,
                activeProducts: 0,
                activeStores: 0,
                activeStaff: 0,
              },
              dailyTrend: [],
              statusBreakdown: [],
              topCities: [],
              topStaff: [],
              topProducts: [],
              recentActivity: [],
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      if (url.includes("/api/devices/pending-count")) {
        return new Response(JSON.stringify({ success: true, count: 0 }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ success: true, data: [] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch;

    const router = getRouter();
    const rootOptions = router.routesById["__root__"].options as unknown as {
      shellComponent?: React.ComponentType<{ children: React.ReactNode }>;
    };
    rootOptions.shellComponent = ({ children }: { children: React.ReactNode }) => <>{children}</>;
    router.update({
      ...router.options,
      history: createMemoryHistory({ initialEntries: ["/admin"] }),
    });
    let navCount = 0;
    const origNav = router.navigate.bind(router);
    router.navigate = ((opts: Parameters<typeof origNav>[0]) => {
      navCount += 1;
      return origNav(opts);
    }) as typeof router.navigate;
    render(<RouterProvider router={router} />);
    await waitFor(() => expect(router.state.location.pathname).toBe("/login"), { timeout: 3000 });

    // Wait for /admin -> /login?redirect=/admin
    const phoneInput = await screen.findByLabelText(/phone number/i);
    const passwordInput = screen.getByLabelText(/^password/i);
    fireEvent.change(phoneInput, { target: { value: "9944943245" } });
    fireEvent.change(passwordInput, { target: { value: "Secret123" } });
    fireEvent.click(screen.getByRole("button", { name: /^sign in$/i }));

    const verifyBtn = await screen.findByRole("button", { name: /verify with this device/i });
    fireEvent.click(verifyBtn);

    await waitFor(
      () => {
        expect(router.state.location.pathname).toBe("/admin/dashboard");
        expect(screen.getByRole("heading", { name: /dashboard/i })).toBeInTheDocument();
      },
      { timeout: 3000 }
    );
    // Exactly 1 explicit login navigation directly to /admin/dashboard (no competing loops)
    expect(navCount).toBe(1);
    expect(screen.getAllByText("GOKUL ENTERPRISES").length).toBeGreaterThanOrEqual(1);
  });

  it("preserves deep admin redirect paths and normalizes full/field redirects", async () => {
    const { resolvePostLoginRedirect } = await import("@/lib/field-route-guard");
    expect(resolvePostLoginRedirect({ role: "admin" })).toBe("/admin/dashboard");
    expect(resolvePostLoginRedirect({ role: "admin" }, "/admin")).toBe("/admin/dashboard");
    expect(resolvePostLoginRedirect({ role: "admin" }, "/admin/orders?status=pending")).toBe(
      "/admin/orders?status=pending"
    );
    expect(resolvePostLoginRedirect({ role: "admin" }, `${window.location.origin}/admin/products`)).toBe(
      "/admin/products"
    );
    expect(resolvePostLoginRedirect({ role: "admin" }, "https://evil.example/admin/products")).toBe(
      "/admin/dashboard"
    );
    expect(resolvePostLoginRedirect({ role: "admin" }, "/")).toBe("/admin/dashboard");
    expect(resolvePostLoginRedirect({ role: "marketing" }, "/admin/orders")).toBe("/");
  });
});
