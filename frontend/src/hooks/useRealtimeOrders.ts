import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ORDERS_QUERY_KEY } from "./useOrders";
import type { OrderItem } from "@/lib/order-api";
import { APP_CONFIG } from "@/lib/config";
import { useAuthStore } from "@/store/useAuthStore";
import { DEVICE_KEYS } from "@/hooks/useDeviceAdmin";

function resolveWebSocketUrl(): string {
  if (APP_CONFIG.wsUrl) return APP_CONFIG.wsUrl;
  if (APP_CONFIG.apiUrl) {
    try {
      const api = new URL(APP_CONFIG.apiUrl, window.location.origin);
      const wsProtocol = api.protocol === "https:" ? "wss:" : "ws:";
      return `${wsProtocol}//${api.host}/ws`;
    } catch {
      // Fallback to window host below
    }
  }
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/ws`;
}

/**
 * Single authenticated realtime WebSocket hook mounted at app root (Rule 1 & Rule 7).
 * Connects only when user is authenticated, closes on logout, and uses capped exponential backoff.
 */
export function useRealtimeOrders() {
  const queryClient = useQueryClient();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const clearUser = useAuthStore((s) => s.clearUser);
  const [isConnected, setIsConnected] = useState(false);
  const [lastOrder, setLastOrder] = useState<OrderItem | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryAttemptRef = useRef(0);
  const hasConnectedOnceRef = useRef(false);

  useEffect(() => {
    if (!isAuthenticated || typeof window === "undefined") {
      setIsConnected(false);
      return;
    }

    let unmounted = false;

    const handleDeviceAlert = (
      type: string,
      data: { userName?: string; phone?: string; newDevice?: string; ip?: string; attemptCount?: number } | undefined
    ) => {
      queryClient.invalidateQueries({ queryKey: DEVICE_KEYS.all });
      const who = data?.userName || data?.phone || "A user";
      if (type === "DEVICE_REQUEST_CREATED") {
        toast.warning(`New device login blocked: ${who}`, {
          description: `${data?.newDevice || "Unknown device"} · IP ${data?.ip || "?"}. Review it in Devices.`,
          duration: 10000,
        });
      } else if (type === "DEVICE_UNAUTHORIZED_ATTEMPTS") {
        toast.error(`Repeated unauthorized device attempts: ${who}`, {
          description: `${data?.attemptCount || "Several"} attempts from new devices.`,
          duration: 12000,
        });
      }
    };

    // The server ended this session (device replaced/revoked, password reset, deactivated).
    const forceSignOut = (reason?: string) => {
      if (unmounted) return;
      unmounted = true; // stop reconnect attempts
      clearUser();
      queryClient.clear();
      toast.error("You were signed out", {
        description: reason === "device replaced" || reason?.includes("device")
          ? "This device is no longer authorized for your account."
          : "Your session was ended by the server. Please sign in again.",
      });
      window.location.replace("/login");
    };

    function connect() {
      if (unmounted) return;

      try {
        const ws = new WebSocket(resolveWebSocketUrl());
        wsRef.current = ws;

        ws.onopen = () => {
          if (unmounted) {
            ws.close(1000, "Component unmounted");
            return;
          }
          setIsConnected(true);
          retryAttemptRef.current = 0;

          if (hasConnectedOnceRef.current) {
            queryClient.invalidateQueries({ queryKey: ORDERS_QUERY_KEY });
          }
          hasConnectedOnceRef.current = true;
        };

        ws.onmessage = (event) => {
          if (unmounted) return;
          try {
            const message = JSON.parse(event.data);
            if (message.type === "NEW_ORDER" && message.data) {
              const newOrder = message.data as OrderItem;
              setLastOrder(newOrder);
              queryClient.invalidateQueries({ queryKey: ORDERS_QUERY_KEY });
              toast.success(`New Order ${newOrder.orderNumber || "GK-NEW"}!`, {
                description: `${newOrder.storeName || "Store"} by ${newOrder.staffName || "Staff"} · ₹${newOrder.total?.toLocaleString("en-IN") || ""}`,
                duration: 8000,
              });
            } else if (message.type === "ORDER_STATUS_UPDATED" && message.data) {
              queryClient.invalidateQueries({ queryKey: ORDERS_QUERY_KEY });
            } else if (message.type === "PRODUCTS_UPDATED") {
              queryClient.invalidateQueries({ queryKey: ["products"], refetchType: "all" });
              queryClient.invalidateQueries({ queryKey: ["product-categories"], refetchType: "all" });
            } else if (message.type === "PRICES_UPDATED") {
              queryClient.invalidateQueries({ queryKey: ["prices"], refetchType: "all" });
              queryClient.invalidateQueries({ queryKey: ["price-filter-options"], refetchType: "all" });
            } else if (message.type === "STORES_UPDATED") {
              queryClient.invalidateQueries({ queryKey: ["stores"], refetchType: "all" });
              queryClient.invalidateQueries({ queryKey: ["store-filter-options"], refetchType: "all" });
            } else if (message.type === "OFFERS_UPDATED") {
              queryClient.invalidateQueries({ queryKey: ["coupons"], refetchType: "all" });
            } else if (typeof message.type === "string" && message.type.startsWith("DEVICE_")) {
              // Admin-only security alerts (server sends them to admin sockets only)
              handleDeviceAlert(message.type, message.data);
            } else if (message.type === "SESSION_REVOKED") {
              forceSignOut(message.reason);
            } else if (message.type === "LOCATIONS_UPDATED") {
              queryClient.invalidateQueries({ queryKey: ["locations"], refetchType: "all" });
            }
          } catch (e) {
            console.warn("[WebSocket] Error parsing stream message:", e);
          }
        };

        ws.onclose = (event) => {
          if (unmounted) return;
          setIsConnected(false);
          // 4003 = this session/device was revoked server-side: never reconnect, sign out now.
          if (event.code === 4003) {
            forceSignOut("revoked");
            return;
          }
          const delayMs = Math.min(30000, 3000 * Math.pow(2, retryAttemptRef.current));
          retryAttemptRef.current += 1;
          reconnectTimeoutRef.current = setTimeout(connect, delayMs);
        };

        ws.onerror = () => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.close();
          }
        };
      } catch {
        if (!unmounted) {
          const delayMs = Math.min(30000, 3000 * Math.pow(2, retryAttemptRef.current));
          retryAttemptRef.current += 1;
          reconnectTimeoutRef.current = setTimeout(connect, delayMs);
        }
      }
    }

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      const socket = wsRef.current;
      if (socket) {
        socket.onopen = null;
        socket.onmessage = null;
        socket.onclose = null;
        socket.onerror = null;
        if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
          socket.close(1000, "Component unmounted");
        }
        wsRef.current = null;
      }
    };
  }, [isAuthenticated, queryClient, clearUser]);

  return { isConnected, lastOrder };
}
