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

/**
 * Broadcast newly submitted expense to all active Admin Panel dashboards immediately.
 */
export function broadcastNewExpense(expense: any): void {
  if (!wss) {
    console.warn("[WebSocket] Cannot broadcast expense: WebSocket server is not initialized.");
    return;
  }

  const payload = JSON.stringify({
    type: "NEW_EXPENSE",
    timestamp: new Date().toISOString(),
    data: expense,
  });

  let sentCount = 0;
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
      sentCount++;
    }
  });

  console.log(`[WebSocket] Broadcasted NEW_EXPENSE (${expense._id}) to ${sentCount} client(s).`);
}

/**
 * Broadcast expense status update (approved/rejected) to both admin panel and employee in real-time.
 */
export function broadcastExpenseStatusUpdated(expense: any): void {
  if (!wss) {
    console.warn("[WebSocket] Cannot broadcast expense status update: WebSocket server is not initialized.");
    return;
  }

  const payload = JSON.stringify({
    type: "EXPENSE_STATUS_UPDATED",
    timestamp: new Date().toISOString(),
    data: expense,
  });

  let sentCount = 0;
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
      sentCount++;
    }
  });

  console.log(`[WebSocket] Broadcasted EXPENSE_STATUS_UPDATED (${expense._id} -> ${expense.status}) to ${sentCount} client(s).`);
}

/**
 * Broadcast order status update (approved/rejected) to both admin panel and marketing staff in real-time.
 */
export function broadcastOrderStatusUpdated(order: any): void {
  if (!wss) {
    console.warn("[WebSocket] Cannot broadcast order status update: WebSocket server is not initialized.");
    return;
  }

  const payload = JSON.stringify({
    type: "ORDER_STATUS_UPDATED",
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

  console.log(`[WebSocket] Broadcasted ORDER_STATUS_UPDATED (${order.orderNumber || order._id} -> ${order.status}) to ${sentCount} client(s).`);
}

/**
 * Broadcast real-time catalog, pricing, stores, offers, and location updates
 * so all connected field sales/marketing role devices automatically synchronize (Rule 1 & Rule 7).
 */
export function broadcastCatalogUpdate(
  type: "PRODUCTS_UPDATED" | "PRICES_UPDATED" | "STORES_UPDATED" | "OFFERS_UPDATED" | "LOCATIONS_UPDATED",
  data?: any
): void {
  if (!wss) return;

  const payload = JSON.stringify({
    type,
    timestamp: new Date().toISOString(),
    data,
  });

  let sentCount = 0;
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
      sentCount++;
    }
  });

  console.log(`[WebSocket] Broadcasted ${type} to ${sentCount} client(s).`);
}


