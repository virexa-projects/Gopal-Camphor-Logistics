import { useCallback, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  browserSupportsWebAuthn,
  platformAuthenticatorIsAvailable,
  startAuthentication,
  startRegistration,
  WebAuthnError,
} from "@simplewebauthn/browser";
import type { ApiError, AuthUser } from "@/lib/api-client";
import { requestDeviceOptions, verifyDevice, type DeviceMode } from "@/lib/device-auth-api";
import { useAuthStore } from "@/store/useAuthStore";
import { AUTH_KEYS } from "@/hooks/useAuth";

/**
 * Drives the passkey step of sign-in (after the password was accepted).
 *
 * Outcomes the UI must show:
 *  success      -> session cookie set, user stored, caller navigates
 *  pending      -> blocked; admin was notified (new device or first device awaiting approval)
 *  rejected     -> admin rejected this device (message carries the reason)
 *  revoked      -> this device used to be authorized but was replaced/revoked
 *  no-passkey   -> this browser has no passkey for the account (or the prompt was cancelled):
 *                  user may retry, or request access for this device (= registration)
 *  insecure-context -> page opened on plain http:// non-localhost IP (e.g. http://192.168.x.x)
 *  no-screen-lock   -> browser supports passkeys but device has no PIN/biometrics configured
 *  unsupported  -> browser/device cannot do platform passkeys
 *  expired      -> pre-auth window over, user must re-enter the password
 */
export type DeviceStepState =
  | { kind: "idle" }
  | { kind: "working"; mode: DeviceMode }
  | { kind: "success"; user: AuthUser }
  | {
      kind:
        | "pending"
        | "rejected"
        | "revoked"
        | "no-passkey"
        | "insecure-context"
        | "no-screen-lock"
        | "unsupported"
        | "expired"
        | "error";
      message: string;
    };

const UNSUPPORTED_MESSAGE =
  "This browser cannot use device sign-in. Please use the latest Chrome, Edge, Safari or Firefox over localhost or https://.";

const INSECURE_ORIGIN_MESSAGE =
  "Browsers block fingerprint, face, and device PIN sign-in on plain http:// network IPs (like 192.168.x.x). Open http://localhost:5173 on your computer, run 'npm run mob:5173' to test on your phone over HTTPS, or use the live https:// site.";

function isInsecureHttpOrigin(): boolean {
  if (typeof window === "undefined") return false;
  const { protocol, hostname } = window.location;
  const isLocalHost =
    hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1" || hostname === "[::1]";
  return protocol === "http:" && !isLocalHost;
}

/**
 * The browser supports passkeys but this device has no screen lock / biometric configured
 * (e.g. Windows without a Windows Hello PIN). Tell the user exactly where to turn it on.
 */
function deviceLockSetupMessage(): string {
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  const how = /Windows/i.test(ua)
    ? "On Windows: Settings → Accounts → Sign-in options → PIN (Windows Hello) → Set up."
    : /Android/i.test(ua)
    ? "On Android: Settings → Security → Screen lock, set a PIN, pattern or fingerprint."
    : /iPhone|iPad/i.test(ua)
    ? "On iPhone/iPad: Settings → Face ID (or Touch ID) & Passcode → Turn Passcode On."
    : /Mac OS X|Macintosh/i.test(ua)
    ? "On Mac: System Settings → Touch ID & Password (or set a login password), and enable iCloud Keychain."
    : "Turn on this device's screen lock (PIN, fingerprint or face unlock).";
  return `This device has no screen lock set up, so it cannot be verified. ${how} Then reload this page and sign in again.`;
}

export function useDeviceVerification() {
  const queryClient = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);
  const [state, setState] = useState<DeviceStepState>({ kind: "idle" });
  const inFlightRef = useRef(false);

  const run = useCallback(
    async (mode: DeviceMode) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      try {
        if (isInsecureHttpOrigin()) {
          setState({ kind: "insecure-context", message: INSECURE_ORIGIN_MESSAGE });
          return;
        }
        if (!browserSupportsWebAuthn()) {
          setState({ kind: "unsupported", message: UNSUPPORTED_MESSAGE });
          return;
        }
        if (!(await platformAuthenticatorIsAvailable().catch(() => false))) {
          setState({ kind: "no-screen-lock", message: deviceLockSetupMessage() });
          return;
        }
        setState({ kind: "working", mode });
        const opts = await requestDeviceOptions(mode);
        const result =
          opts.mode === "register"
            ? await verifyDevice({ mode: "register", response: await startRegistration({ optionsJSON: opts.options }) })
            : await verifyDevice({ mode: "authenticate", response: await startAuthentication({ optionsJSON: opts.options }) });

        if (result.status === "approved" && result.user) {
          setUser(result.user);
          queryClient.setQueryData(AUTH_KEYS.me, { success: true, user: result.user });
          setState({ kind: "success", user: result.user });
        } else {
          setState({ kind: "pending", message: result.message });
        }
      } catch (err) {
        setState(mapError(err, mode));
      } finally {
        inFlightRef.current = false;
      }
    },
    [queryClient, setUser]
  );

  return { state, run, reset: () => setState({ kind: "idle" }) };
}

function mapError(err: unknown, mode: DeviceMode): DeviceStepState {
  // Errors raised by the browser's passkey prompt
  if (err instanceof WebAuthnError) {
    if (err.code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED") {
      return {
        kind: "no-passkey",
        message: "This device already has a passkey for your account. Choose \"Verify with this device\" to use it.",
      };
    }
    if (err.code === "ERROR_INVALID_DOMAIN" || err.code === "ERROR_INVALID_RP_ID") {
      return { kind: "unsupported", message: UNSUPPORTED_MESSAGE };
    }
  }
  const name = (err as { name?: string })?.name;
  if (name === "NotAllowedError" || name === "AbortError") {
    // Browsers deliberately do not reveal "no matching passkey" vs "user cancelled".
    return {
      kind: "no-passkey",
      message:
        mode === "authenticate"
          ? "No passkey for this account was used on this device. If this is a new device, request access from your administrator."
          : "Device registration was cancelled. Please try again.",
    };
  }
  if (name === "NotSupportedError" || name === "SecurityError") {
    return { kind: "unsupported", message: UNSUPPORTED_MESSAGE };
  }

  // Errors returned by our API
  const apiErr = err as ApiError;
  switch (apiErr?.code) {
    case "DEVICE_PENDING":
      return { kind: "pending", message: apiErr.message };
    case "DEVICE_REJECTED":
      return { kind: "rejected", message: apiErr.message };
    case "DEVICE_REVOKED":
      return { kind: "revoked", message: apiErr.message };
    case "UNKNOWN_DEVICE":
    case "NO_DEVICE":
      return { kind: "no-passkey", message: apiErr.message };
    case "PREAUTH_REQUIRED":
    case "CHALLENGE_INVALID":
    case "CHALLENGE_EXPIRED":
      return { kind: "expired", message: apiErr.message };
    case "WEBAUTHN_ORIGIN":
      return { kind: "unsupported", message: apiErr.message };
    default:
      return { kind: "error", message: apiErr?.message || "Device verification failed. Please try again." };
  }
}
