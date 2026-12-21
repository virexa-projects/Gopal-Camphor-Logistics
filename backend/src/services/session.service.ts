import crypto from "crypto";
import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { Types } from "mongoose";
import { ENV } from "../config/env.js";
import { DeviceSession } from "../models/device-session.model.js";
import { clientIp } from "../utils/request-meta.js";
import { disconnectSessions } from "../websocket.js";
import { evictAuthCache } from "../utils/read-cache.js";
import { SESSION_AUDIENCE, type SessionTokenPayload } from "../utils/session-token.js";

/**
 * Session issuing & revocation for device-bound logins.
 *
 * Two token kinds, distinguished by JWT audience so one can never be used as the other:
 *  - "preauth": proves only that the password was correct (10 min, cookie limited to /api/auth).
 *               It grants NO API access; it only lets the browser run the passkey step.
 *  - "session": the normal app session. Carries `jti` (DeviceSession row) and `did` (device id).
 */
export const PREAUTH_AUDIENCE = "gk-preauth";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const PREAUTH_TTL_SECONDS = 10 * 60;

export interface PreauthPayload {
  sub: string; // user id
  pid: string; // random pre-auth id, binds WebAuthn challenges to this password check
}

function baseCookieOptions(path = "/"): Record<string, unknown> {
  const opts: Record<string, unknown> = {
    httpOnly: true,
    secure: ENV.COOKIE_SECURE,
    sameSite: ENV.COOKIE_SAME_SITE,
    path,
  };
  if (ENV.COOKIE_DOMAIN) opts["domain"] = ENV.COOKIE_DOMAIN;
  return opts;
}

// ---------------------------------------------------------------------------
// Pre-auth (password verified, device not yet verified)
// ---------------------------------------------------------------------------

export function issuePreauth(res: Response, userId: string): string {
  const pid = crypto.randomBytes(24).toString("base64url");
  const token = jwt.sign({ sub: userId, pid } satisfies PreauthPayload, ENV.JWT_SECRET, {
    expiresIn: PREAUTH_TTL_SECONDS,
    audience: PREAUTH_AUDIENCE,
  });
  res.cookie(ENV.PREAUTH_COOKIE_NAME, token, {
    ...baseCookieOptions("/api/auth"),
    maxAge: PREAUTH_TTL_SECONDS * 1000,
  });
  return pid;
}

export function readPreauth(req: Request): PreauthPayload | null {
  const token = req.cookies?.[ENV.PREAUTH_COOKIE_NAME];
  if (!token || typeof token !== "string") return null;
  try {
    const decoded = jwt.verify(token, ENV.JWT_SECRET, { audience: PREAUTH_AUDIENCE }) as PreauthPayload;
    if (!decoded?.sub || !decoded?.pid || !Types.ObjectId.isValid(decoded.sub)) return null;
    return { sub: decoded.sub, pid: decoded.pid };
  } catch {
    return null;
  }
}

export function clearPreauth(res: Response): void {
  res.clearCookie(ENV.PREAUTH_COOKIE_NAME, baseCookieOptions("/api/auth"));
}

// ---------------------------------------------------------------------------
// Full session (only after the approved device signed a fresh challenge)
// ---------------------------------------------------------------------------

export async function issueSession(
  req: Request,
  res: Response,
  payload: Omit<SessionTokenPayload, "jti">
): Promise<void> {
  const jti = crypto.randomBytes(24).toString("base64url");
  await DeviceSession.create({
    jti,
    userId: payload.id,
    deviceId: payload.did,
    ip: clientIp(req),
    userAgent: String(req.headers["user-agent"] || "").slice(0, 512),
    expiresAt: new Date(Date.now() + SESSION_TTL_MS),
  });
  const token = jwt.sign(
    { id: payload.id, phone: payload.phone, role: payload.role, did: payload.did },
    ENV.JWT_SECRET,
    { expiresIn: "7d", audience: SESSION_AUDIENCE, jwtid: jti }
  );
  res.cookie(ENV.COOKIE_NAME, token, { ...baseCookieOptions("/"), maxAge: SESSION_TTL_MS });
  clearPreauth(res);
}

export function clearSessionCookie(res: Response): void {
  const opts = baseCookieOptions("/");
  res.clearCookie(ENV.COOKIE_NAME, opts);
  res.cookie(ENV.COOKIE_NAME, "", { ...opts, expires: new Date(0), maxAge: 0 });
}

// ---------------------------------------------------------------------------
// Revocation - immediate: REST checks the row on every request, live sockets are closed now.
// ---------------------------------------------------------------------------

type RevokeFilter = { jti?: string; userId?: string; deviceId?: string | string[]; exceptJti?: string };

export async function revokeSessions(filter: RevokeFilter, reason: string): Promise<number> {
  const query: Record<string, unknown> = { revokedAt: null };
  if (filter.jti) query["jti"] = filter.jti;
  if (filter.userId) query["userId"] = new Types.ObjectId(filter.userId);
  if (filter.deviceId) {
    const ids = Array.isArray(filter.deviceId) ? filter.deviceId : [filter.deviceId];
    query["deviceId"] = { $in: ids.map((id) => new Types.ObjectId(id)) };
  }
  if (filter.exceptJti) query["jti"] = { $ne: filter.exceptJti };
  if (!filter.jti && !filter.userId && !filter.deviceId) return 0; // never revoke "everything" by accident

  const affected = await DeviceSession.find(query).select("jti").lean();
  if (affected.length === 0) return 0;
  const jtis = affected.map((s) => s.jti);
  await DeviceSession.updateMany(
    { jti: { $in: jtis }, revokedAt: null },
    { $set: { revokedAt: new Date(), revokeReason: reason.slice(0, 120) } }
  );
  evictAuthCache({ jtis, userId: filter.userId, deviceId: filter.deviceId });
  disconnectSessions(new Set(jtis), reason);
  return jtis.length;
}
