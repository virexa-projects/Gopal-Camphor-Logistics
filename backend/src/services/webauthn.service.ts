import type { Request } from "express";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { Types } from "mongoose";
import { ENV } from "../config/env.js";
import { AuthChallenge, CHALLENGE_TTL_MS } from "../models/auth-challenge.model.js";

/**
 * Thin, security-focused wrapper around @simplewebauthn/server.
 *
 * Relying party (RP) resolution: the browser's Origin header must EXACTLY match one entry of
 * WEBAUTHN_ORIGINS; the RP ID is then that origin's hostname (or WEBAUTHN_RP_ID when pinned).
 * The library re-checks origin + RP ID hash inside the signed client data, so a phishing site
 * on another domain can never produce a valid response.
 */
export class WebAuthnError extends Error {
  constructor(
    message: string,
    public status = 400,
    public code = "WEBAUTHN_FAILED"
  ) {
    super(message);
  }
}

export interface RelyingParty {
  rpId: string;
  origin: string;
}

function isAllowedWebAuthnOrigin(origin: string): boolean {
  if (!origin) return false;
  if (ENV.WEBAUTHN_ORIGINS.includes(origin)) return true;
  if (ENV.NODE_ENV !== "development") return false;
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    // Allow local loopback ports and HTTPS Cloudflare quick-tunnels during local dev testing.
    if (parsed.protocol === "http:" && (host === "localhost" || host === "127.0.0.1")) {
      return true;
    }
    if (parsed.protocol === "https:" && (host === "trycloudflare.com" || host.endsWith(".trycloudflare.com"))) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function resolveRelyingParty(req: Request): RelyingParty {
  const origin = String(req.headers.origin || "").replace(/\/+$/, "");
  if (!isAllowedWebAuthnOrigin(origin)) {
    throw new WebAuthnError(
      "Device sign-in is not allowed from this web address. Please open the official app URL.",
      403,
      "WEBAUTHN_ORIGIN"
    );
  }
  const hostname = new URL(origin).hostname;
  const rpId = ENV.WEBAUTHN_RP_ID || hostname;
  // RP ID must equal the origin host or be a registrable suffix of it (WebAuthn spec).
  if (hostname !== rpId && !hostname.endsWith(`.${rpId}`)) {
    throw new WebAuthnError("WEBAUTHN_RP_ID does not match this origin.", 500, "WEBAUTHN_CONFIG");
  }
  return { rpId, origin };
}

async function storeChallenge(
  userId: string,
  preauthId: string,
  purpose: "register" | "authenticate",
  challenge: string,
  rp: RelyingParty
): Promise<void> {
  // Upsert ensures only the newest challenge per pre-auth + purpose exists in 1 roundtrip.
  await AuthChallenge.findOneAndUpdate(
    { preauthId, purpose },
    {
      $set: {
        userId,
        preauthId,
        purpose,
        challenge,
        rpId: rp.rpId,
        origin: rp.origin,
        expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
      },
    },
    { upsert: true }
  );
}

/**
 * Atomically takes (deletes) the challenge: a second use of the same response finds nothing,
 * which blocks replay. Expired challenges are rejected even before the TTL monitor removes them.
 */
async function consumeChallenge(preauthId: string, purpose: "register" | "authenticate") {
  const doc = await AuthChallenge.findOneAndDelete({ preauthId, purpose }).lean();
  if (!doc) throw new WebAuthnError("This sign-in step has expired or was already used. Please sign in again.", 400, "CHALLENGE_INVALID");
  if (doc.expiresAt.getTime() <= Date.now()) {
    throw new WebAuthnError("This sign-in step has expired. Please sign in again.", 400, "CHALLENGE_EXPIRED");
  }
  return doc;
}

export async function buildRegistrationOptions(params: {
  rp: RelyingParty;
  userId: string;
  userName: string;
  displayName: string;
  preauthId: string;
  excludeCredentialIds: { id: string; transports?: string[] }[];
}) {
  const options = await generateRegistrationOptions({
    rpName: ENV.WEBAUTHN_RP_NAME,
    rpID: params.rp.rpId,
    userName: params.userName,
    userDisplayName: params.displayName,
    // Stable per-user handle (the Mongo id bytes) so the authenticator replaces, not duplicates, our passkey.
    userID: new Uint8Array(new Types.ObjectId(params.userId).id),
    timeout: CHALLENGE_TTL_MS,
    attestationType: "none",
    excludeCredentials: params.excludeCredentialIds,
    authenticatorSelection: {
      // "platform" = the authenticator built into THIS device (Windows Hello, Touch ID / Face ID,
      // Android screen lock). Excludes roaming USB keys and "use a phone" (hybrid) prompts.
      authenticatorAttachment: "platform",
      residentKey: "preferred",
      userVerification: "required", // biometric or device PIN every time
    },
  });
  await storeChallenge(params.userId, params.preauthId, "register", options.challenge, params.rp);
  return options;
}

export async function verifyRegistration(params: {
  preauthId: string;
  userId: string;
  response: RegistrationResponseJSON;
}) {
  const challenge = await consumeChallenge(params.preauthId, "register");
  if (String(challenge.userId) !== params.userId) throw new WebAuthnError("Challenge does not belong to this account.", 403);

  let verification;
  try {
    verification = await verifyRegistrationResponse({
      response: params.response,
      expectedChallenge: challenge.challenge,
      expectedOrigin: challenge.origin,
      expectedRPID: challenge.rpId,
      requireUserVerification: true,
    });
  } catch (err: any) {
    throw new WebAuthnError(`Device registration could not be verified: ${err?.message || "invalid response"}`, 400, "REGISTRATION_INVALID");
  }
  if (!verification.verified || !verification.registrationInfo) {
    throw new WebAuthnError("Device registration could not be verified.", 400, "REGISTRATION_INVALID");
  }
  return { info: verification.registrationInfo, rpId: challenge.rpId };
}

export async function buildAuthenticationOptions(params: {
  rp: RelyingParty;
  userId: string;
  preauthId: string;
  allowCredentials: { id: string; transports?: string[] }[];
}) {
  const options = await generateAuthenticationOptions({
    rpID: params.rp.rpId,
    // transports "internal" only: the browser asks THIS device's built-in authenticator and does not
    // offer "use a phone / security key" (hybrid) as a way to borrow the approved device remotely.
    allowCredentials: params.allowCredentials.map((c) => ({ id: c.id, transports: ["internal"] })),
    userVerification: "required",
    timeout: CHALLENGE_TTL_MS,
  });
  await storeChallenge(params.userId, params.preauthId, "authenticate", options.challenge, params.rp);
  return options;
}

export async function verifyAuthentication(params: {
  preauthId: string;
  userId: string;
  response: AuthenticationResponseJSON;
  credential: { id: string; publicKey: Buffer; counter: number; transports?: string[] };
}) {
  const challenge = await consumeChallenge(params.preauthId, "authenticate");
  if (String(challenge.userId) !== params.userId) throw new WebAuthnError("Challenge does not belong to this account.", 403);

  let verification;
  try {
    verification = await verifyAuthenticationResponse({
      response: params.response,
      expectedChallenge: challenge.challenge,
      expectedOrigin: challenge.origin,
      expectedRPID: challenge.rpId,
      requireUserVerification: true,
      credential: {
        id: params.credential.id,
        publicKey: new Uint8Array(params.credential.publicKey),
        counter: params.credential.counter,
        transports: params.credential.transports,
      },
    });
  } catch (err: any) {
    // Includes a counter that went backwards => possible cloned authenticator.
    throw new WebAuthnError(`Device signature could not be verified: ${err?.message || "invalid response"}`, 401, "AUTHENTICATION_INVALID");
  }
  if (!verification.verified) {
    throw new WebAuthnError("Device signature could not be verified.", 401, "AUTHENTICATION_INVALID");
  }
  return verification.authenticationInfo;
}
