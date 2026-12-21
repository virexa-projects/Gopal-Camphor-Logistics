import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DeviceVerification } from "@/components/auth/device-verification";
import { useAuthStore } from "@/store/useAuthStore";

/**
 * Passkey step of sign-in. The browser WebAuthn API and our HTTP API are mocked; the backend
 * suite (backend/tests) covers the real cryptography end-to-end.
 */
const browser = vi.hoisted(() => ({
  supports: vi.fn(() => true),
  platform: vi.fn(async () => true),
  startRegistration: vi.fn(),
  startAuthentication: vi.fn(),
}));
const api = vi.hoisted(() => ({ requestDeviceOptions: vi.fn(), verifyDevice: vi.fn() }));

vi.mock("@simplewebauthn/browser", () => ({
  browserSupportsWebAuthn: browser.supports,
  platformAuthenticatorIsAvailable: browser.platform,
  startRegistration: browser.startRegistration,
  startAuthentication: browser.startAuthentication,
  WebAuthnError: class WebAuthnError extends Error {
    code = "";
  },
}));
vi.mock("@/lib/device-auth-api", () => api);

const NEW_DEVICE_MSG =
  "This account is already registered on another device. Your new device login request has been sent to the administrator for approval.";

function renderStep(initialMode: "authenticate" | "register" = "authenticate") {
  const onSuccess = vi.fn();
  const onBack = vi.fn();
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <DeviceVerification initialMode={initialMode} onSuccess={onSuccess} onBack={onBack} />
    </QueryClientProvider>
  );
  return { onSuccess, onBack };
}

const apiError = (code: string, message: string) => Object.assign(new Error(message), { code, status: 403 });

beforeEach(() => {
  vi.clearAllMocks();
  browser.supports.mockReturnValue(true);
  browser.platform.mockResolvedValue(true);
  useAuthStore.setState({ user: null, isAuthenticated: false, isLoading: false });
  api.requestDeviceOptions.mockImplementation(async (mode: string) => ({ success: true, mode, options: { challenge: "c" } }));
  browser.startAuthentication.mockResolvedValue({ id: "cred" });
  browser.startRegistration.mockResolvedValue({ id: "cred" });
});

describe("DeviceVerification", () => {
  it("signs in on the approved device and stores the user", async () => {
    const user = { id: "u1", phone: "9000000002", role: "marketing" };
    api.verifyDevice.mockResolvedValue({ success: true, status: "approved", message: "ok", user });
    const { onSuccess } = renderStep();
    fireEvent.click(screen.getByRole("button", { name: /verify with this device/i }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith(user));
    expect(useAuthStore.getState().user?.id).toBe("u1");
    expect(api.verifyDevice).toHaveBeenCalledWith({ mode: "authenticate", response: { id: "cred" } });
  });

  it("new device: no passkey found, then request access shows the admin-approval message", async () => {
    browser.startAuthentication.mockRejectedValue(Object.assign(new Error("not allowed"), { name: "NotAllowedError" }));
    api.verifyDevice.mockResolvedValue({ success: false, status: "pending", message: NEW_DEVICE_MSG });
    const { onSuccess } = renderStep();

    fireEvent.click(screen.getByRole("button", { name: /verify with this device/i }));
    expect(await screen.findByText(/passkey not found on this device/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /new device — request access/i }));
    expect(await screen.findByText(NEW_DEVICE_MSG)).toBeInTheDocument();
    expect(screen.getByText(/waiting for administrator approval/i)).toBeInTheDocument();
    expect(onSuccess).not.toHaveBeenCalled();
    expect(useAuthStore.getState().user).toBeNull();
    // blocked: no retry buttons, only "Back to sign in"
    expect(screen.queryByRole("button", { name: /verify with this device/i })).toBeNull();
  });

  it("shows the admin's rejection reason", async () => {
    api.verifyDevice.mockRejectedValue(apiError("DEVICE_REJECTED", "Your administrator rejected access from this device. Reason: Not company phone"));
    renderStep();
    fireEvent.click(screen.getByRole("button", { name: /verify with this device/i }));
    expect(await screen.findByText(/Not company phone/)).toBeInTheDocument();
    expect(screen.getByText(/device rejected/i)).toBeInTheDocument();
  });

  it("revoked device can request access again", async () => {
    api.verifyDevice.mockRejectedValueOnce(apiError("DEVICE_REVOKED", "This device is no longer authorized for your account."));
    renderStep();
    fireEvent.click(screen.getByRole("button", { name: /verify with this device/i }));
    const again = await screen.findByRole("button", { name: /request access again/i });
    api.verifyDevice.mockResolvedValue({ success: false, status: "pending", message: NEW_DEVICE_MSG });
    fireEvent.click(again);
    expect(await screen.findByText(NEW_DEVICE_MSG)).toBeInTheDocument();
    expect(api.requestDeviceOptions).toHaveBeenLastCalledWith("register");
  });

  it("unsupported browser gets a clear message and never calls the API", async () => {
    browser.supports.mockReturnValue(false);
    renderStep("register");
    fireEvent.click(screen.getByRole("button", { name: /register this device/i }));
    expect(await screen.findByText(/cannot use device sign-in/i)).toBeInTheDocument();
    expect(api.requestDeviceOptions).not.toHaveBeenCalled();
  });

  it("device without a screen lock (e.g. no Windows Hello PIN) is told how to set it up", async () => {
    browser.platform.mockResolvedValue(false);
    renderStep("register");
    fireEvent.click(screen.getByRole("button", { name: /register this device/i }));
    expect(await screen.findByText(/no screen lock set up/i)).toBeInTheDocument();
    expect(screen.getByText(/set up this device's screen lock/i)).toBeInTheDocument();
    expect(api.requestDeviceOptions).not.toHaveBeenCalled();
  });

  it("plain HTTP LAN IP shows an HTTPS/localhost warning instead of screen-lock error", async () => {
    const originalLocation = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: new URL("http://192.168.0.6:5173/login"),
    });
    try {
      browser.supports.mockReturnValue(false);
      renderStep("register");
      fireEvent.click(screen.getByRole("button", { name: /register this device/i }));
      expect(await screen.findByText(/HTTPS or localhost required/i)).toBeInTheDocument();
      expect(screen.getByText(/npm run mob:5173/i)).toBeInTheDocument();
      expect(screen.queryByText(/Set up this device's screen lock/i)).toBeNull();
      expect(api.requestDeviceOptions).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(window, "location", { configurable: true, value: originalLocation });
    }
  });

  it("expired pre-auth asks the user to sign in again", async () => {
    api.requestDeviceOptions.mockRejectedValue(apiError("PREAUTH_REQUIRED", "Your sign-in session expired."));
    const { onBack } = renderStep();
    fireEvent.click(screen.getByRole("button", { name: /verify with this device/i }));
    expect(await screen.findByText("Session expired")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /back to sign in/i }));
    expect(onBack).toHaveBeenCalled();
  });
});
