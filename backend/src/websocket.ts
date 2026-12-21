import { WebSocketServer, WebSocket } from "ws";
import type { Server as HttpServer, IncomingMessage } from "http";
import { ENV } from "./config/env.js";
import { verifyActiveUserToken } from "./middleware/auth.js";
import { DeviceSession } from "./models/device-session.model.js";
import { apiReadCache } from "./utils/read-cache.js";

interface AuthenticatedWebSocket extends WebSocket {
  isAlive?: boolean;
  userId?: string;
  userRole?: string;
  sessionId?: string; // DeviceSession.jti, used to close revoked sessions instantly
}

let wss: WebSocketServer | null = null;

function parseCookieValue(cookieHeader: string | undefined, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return undefined;
}

function safeSend(client: WebSocket, payload: string): boolean {
  if (client.readyState !== WebSocket.OPEN) return false;
  try {
    client.send(payload);
    return true;
  } catch (err: any) {
    console.warn("[WebSocket] Send error:", err?.message || err);
    return false;
  }
}

export function initWebSocket(server: HttpServer): WebSocketServer {
  wss = new WebSocketServer({
    server,
    path: "/ws",
  });

  wss.on("connection", async (ws: AuthenticatedWebSocket, req: IncomingMessage) => {
    const ip = req.socket.remoteAddress || "unknown";
    const token = parseCookieValue(req.headers.cookie, ENV.COOKIE_NAME);

    if (!token) {
      ws.close(4001, "Unauthorized: Authentication required");
      return;
    }

    const verified = await verifyActiveUserToken(token);
    if (!verified.user) {
      ws.close(4001, "Unauthorized: Invalid or inactive session");
      return;
    }

    ws.userId = verified.user.id;
    ws.userRole = verified.user.role;
    ws.sessionId = verified.user.sessionId;
    ws.isAlive = true;

    console.log(`[WebSocket] Authenticated ${verified.user.role} (${verified.user.id}) from ${ip}. Total clients: ${wss?.clients.size}`);

    safeSend(ws, JSON.stringify({ type: "CONNECTED", message: "Gopal Camphor Realtime Stream Connected" }));

    ws.on("pong", () => {
      ws.isAlive = true;
    });

    ws.on("error", (err) => {
      console.error("[WebSocket] Client error:", err.message);
    });

    ws.on("close", () => {
      console.log(`[WebSocket] Client disconnected. Total clients: ${wss?.clients.size}`);
    });
  });

  // Keepalive interval
  const interval = setInterval(() => {
    if (!wss) return;
    wss.clients.forEach((client) => {
      const authed = client as AuthenticatedWebSocket;
      if (authed.isAlive === false) {
        return authed.terminate();
      }
      authed.isAlive = false;
      authed.ping();
    });
  }, 30000);

  // Backstop for revocations made by another server process (e.g. PM2 cluster): every 60s,
  // close sockets whose session row was revoked or whose device is no longer approved.
  const revalidate = setInterval(() => {
    void revalidateOpenSessions();
  }, 60000);

  wss.on("close", () => {
    clearInterval(interval);
    clearInterval(revalidate);
  });

  console.log("[WebSocket] Realtime WebSocket server initialized on path: /ws");
  return wss;
}

/**
 * Broadcast newly created field orders ONLY to authenticated Admin clients or the creating staff member.
 */
export function broadcastNewOrder(order: any): void {
  if (!wss) return;

  const payload = JSON.stringify({
    type: "NEW_ORDER",
    timestamp: new Date().toISOString(),
    data: order,
  });

  const ownerId = order?.staffId ? String(order.staffId) : "";
  let sentCount = 0;

  wss.clients.forEach((client) => {
    const authed = client as AuthenticatedWebSocket;
    if (!authed.userId) return;
    if (authed.userRole === "admin" || (ownerId && authed.userId === ownerId)) {
      if (safeSend(authed, payload)) sentCount++;
    }
  });

  console.log(`[WebSocket] Broadcasted NEW_ORDER (${order?.orderNumber || order?._id}) to ${sentCount} authorized client(s).`);
}

/**
 * Broadcast order status updates ONLY to authenticated Admin clients or the order owner.
 */
export function broadcastOrderStatusUpdated(order: any): void {
  if (!wss) return;

  const payload = JSON.stringify({
    type: "ORDER_STATUS_UPDATED",
    timestamp: new Date().toISOString(),
    data: order,
  });

  const ownerId = order?.staffId ? String(order.staffId) : "";
  let sentCount = 0;

  wss.clients.forEach((client) => {
    const authed = client as AuthenticatedWebSocket;
    if (!authed.userId) return;
    if (authed.userRole === "admin" || (ownerId && authed.userId === ownerId)) {
      if (safeSend(authed, payload)) sentCount++;
    }
  });

  console.log(`[WebSocket] Broadcasted ORDER_STATUS_UPDATED (${order?.orderNumber || order?._id} -> ${order?.status}) to ${sentCount} authorized client(s).`);
}

/**
 * Broadcast catalog, pricing, stores, offers, and location sync events to authenticated sessions.
 */
export function broadcastCatalogUpdate(
  type: "PRODUCTS_UPDATED" | "PRICES_UPDATED" | "STORES_UPDATED" | "OFFERS_UPDATED" | "LOCATIONS_UPDATED",
  data?: any
): void {
  if (type === "PRODUCTS_UPDATED" || type === "PRICES_UPDATED") {
    apiReadCache.deleteByPrefix("products:");
  } else if (type === "STORES_UPDATED") {
    apiReadCache.deleteByPrefix("stores:");
  } else if (type === "LOCATIONS_UPDATED") {
    apiReadCache.deleteByPrefix("locations:");
  } else if (type === "OFFERS_UPDATED") {
    apiReadCache.deleteByPrefix("coupons:");
  }

  if (!wss) return;

  const payload = JSON.stringify({
    type,
    timestamp: new Date().toISOString(),
    data,
  });

  let sentCount = 0;
  wss.clients.forEach((client) => {
    const authed = client as AuthenticatedWebSocket;
    if (authed.userId && safeSend(authed, payload)) {
      sentCount++;
    }
  });

  console.log(`[WebSocket] Broadcasted ${type} to ${sentCount} authorized client(s).`);
}

/** WebSocket close code used when a session/device is revoked (frontend signs the user out). */
export const WS_CLOSE_REVOKED = 4003;

/**
 * Immediately disconnects every open socket belonging to the given session ids.
 * Called by session.service whenever sessions are revoked (logout, device replaced/revoked,
 * password reset, account deactivated).
 */
export function disconnectSessions(sessionIds: Set<string>, reason: string): number {
  if (!wss || sessionIds.size === 0) return 0;
  let closed = 0;
  wss.clients.forEach((client) => {
    const authed = client as AuthenticatedWebSocket;
    if (authed.sessionId && sessionIds.has(authed.sessionId)) {
      safeSend(authed, JSON.stringify({ type: "SESSION_REVOKED", reason }));
      authed.close(WS_CLOSE_REVOKED, "Session revoked");
      closed++;
    }
  });
  if (closed > 0) console.log(`[WebSocket] Closed ${closed} socket(s) for revoked sessions (${reason}).`);
  return closed;
}

async function revalidateOpenSessions(): Promise<void> {
  if (!wss || wss.clients.size === 0) return;
  const ids = new Set<string>();
  wss.clients.forEach((c) => {
    const sid = (c as AuthenticatedWebSocket).sessionId;
    if (sid) ids.add(sid);
  });
  if (ids.size === 0) return;
  try {
    const active = await DeviceSession.find({
      jti: { $in: [...ids] },
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    })
      .select("jti")
      .lean();
    const activeSet = new Set(active.map((s) => s.jti));
    const dead = new Set([...ids].filter((id) => !activeSet.has(id)));
    disconnectSessions(dead, "session no longer valid");
  } catch (err: any) {
    console.warn("[WebSocket] Session revalidation failed:", err?.message || err);
  }
}

/**
 * Sends a security event only to connected administrators (new device requests, decisions,
 * revocations, repeated unauthorized attempts). This is the app's instant admin notification.
 */
export function broadcastToAdmins(type: string, data?: unknown): number {
  if (!wss) return 0;
  const payload = JSON.stringify({ type, timestamp: new Date().toISOString(), data });
  let sent = 0;
  wss.clients.forEach((client) => {
    const authed = client as AuthenticatedWebSocket;
    if (authed.userRole === "admin" && safeSend(authed, payload)) sent++;
  });
  return sent;
}
