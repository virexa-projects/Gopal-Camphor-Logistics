import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ORDERS_QUERY_KEY } from "./useOrders";
import type { OrderItem } from "@/lib/order-api";
import { APP_CONFIG } from "@/lib/config";

/**
 * Realtime WebSocket hook for instant order synchronization (Rule 1 & Rule 7).
 * Connects to /ws and triggers immediate TanStack Query invalidation on "NEW_ORDER".
 */
export function useRealtimeOrders() {
  const queryClient = useQueryClient();
  const [isConnected, setIsConnected] = useState(false);
  const [lastOrder, setLastOrder] = useState<OrderItem | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let unmounted = false;

    function connect() {
      if (unmounted) return;

      try {
        const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
        const host = window.location.host;
        // Connect to configured VITE_WS_URL or fallback dynamically to current host (/ws)
        const wsUrl = APP_CONFIG.wsUrl || `${protocol}//${host}/ws`;

        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (!unmounted) {
            setIsConnected(true);
            console.log("[WebSocket] Connected to Gopal Camphor live order stream.");
          }
        };

        ws.onmessage = (event) => {
          if (unmounted) return;
          try {
            const message = JSON.parse(event.data);
            if (message.type === "NEW_ORDER" && message.data) {
              const newOrder = message.data as OrderItem;
              setLastOrder(newOrder);

              // 1. Immediately invalidate TanStack Query cache to re-fetch orders from MongoDB
              queryClient.invalidateQueries({ queryKey: ORDERS_QUERY_KEY });

              // 2. Audible and visual notification for the Admin dashboard
              toast.success(
                `🔔 New Order ${newOrder.orderNumber || "GK-NEW"}!`,
                {
                  description: `${newOrder.storeName || "Store"} by ${newOrder.staffName || "Staff"} · ₹${newOrder.total?.toLocaleString("en-IN") || ""}`,
                  duration: 8000,
                }
              );
            }
          } catch (e) {
            console.warn("[WebSocket] Error parsing stream message:", e);
          }
        };

        ws.onclose = () => {
          if (!unmounted) {
            setIsConnected(false);
            // Auto reconnect after 3 seconds
            reconnectTimeoutRef.current = setTimeout(connect, 3000);
          }
        };

        ws.onerror = () => {
          ws.close();
        };
      } catch (err) {
        if (!unmounted) {
          reconnectTimeoutRef.current = setTimeout(connect, 4000);
        }
      }
    }

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [queryClient]);

  return { isConnected, lastOrder };
}
