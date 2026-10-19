import { WebSocketServer, WebSocket } from "ws";
import type { Server as HttpServer } from "http";

let wss: WebSocketServer | null = null;

export function initWebSocket(server: HttpServer): WebSocketServer {
  wss = new WebSocketServer({
    server,
    path: "/ws",
  });

  wss.on("connection", (ws: WebSocket, req) => {
    const ip = req.socket.remoteAddress || "unknown";
    console.log(`[WebSocket] Client connected from ${ip}. Total clients: ${wss?.clients.size}`);

    // Send initial connection acknowledgement
    ws.send(JSON.stringify({ type: "CONNECTED", message: "Gopal Camphor Realtime Stream Connected" }));

    // Keepalive ping-pong
    ws.on("pong", () => {
      (ws as any).isAlive = true;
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
    wss.clients.forEach((ws) => {
      if ((ws as any).isAlive === false) {
        return ws.terminate();
      }
      (ws as any).isAlive = false;
      ws.ping();
    });
  }, 30000);

  wss.on("close", () => {
    clearInterval(interval);
  });

  console.log("[WebSocket] Realtime WebSocket server initialized on path: /ws");
  return wss;
}

/**
 * Broadcast newly created field orders to all active Admin Panel listeners immediately.
 */
export function broadcastNewOrder(order: any): void {
  if (!wss) {
    console.warn("[WebSocket] Cannot broadcast order: WebSocket server is not initialized.");
    return;
  }

  const payload = JSON.stringify({
    type: "NEW_ORDER",
    timestamp: new Date().toISOString(),
    data: order,
  });

  let sentCount = 0;
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
      sentCount++;
    }
  });

  console.log(`[WebSocket] Broadcasted NEW_ORDER (${order.orderNumber || order._id}) to ${sentCount} client(s).`);
}
