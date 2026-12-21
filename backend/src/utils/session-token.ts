import jwt from "jsonwebtoken";
import { ENV } from "../config/env.js";
import type { UserRole } from "../models/user.model.js";

/**
 * Session JWT format shared by the auth middleware, WebSocket server and session service.
 * Kept dependency-free (no models / websocket imports) to avoid circular imports.
 */
export const SESSION_AUDIENCE = "gk-session";

export interface SessionTokenPayload {
  id: string;
  phone: string;
  role: UserRole;
  did: string; // approved device id the session is bound to
  jti?: string; // DeviceSession row id
}

/**
 * Verifies signature, expiry and audience. Tokens issued before device binding existed
 * (no audience / jti / did) are rejected, forcing those users through the passkey login once.
 */
export function decodeSessionToken(token: string): (SessionTokenPayload & { jti: string }) | null {
  try {
    const decoded = jwt.verify(token, ENV.JWT_SECRET, { audience: SESSION_AUDIENCE }) as SessionTokenPayload;
    if (!decoded?.jti || !decoded?.did || !decoded?.id) return null;
    return decoded as SessionTokenPayload & { jti: string };
  } catch {
    return null;
  }
}
