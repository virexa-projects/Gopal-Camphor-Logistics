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

              // 1. Invalidate TanStack Query cache to re-fetch orders from MongoDB
              queryClient.invalidateQueries({ queryKey: ORDERS_QUERY_KEY });

              // 2. Audible and visual notification for the Admin dashboard
              toast.success(
                `🔔 New Order ${newOrder.orderNumber || "GK-NEW"}!`,
                {
                  description: `${newOrder.storeName || "Store"} by ${newOrder.staffName || "Staff"} · ₹${newOrder.total?.toLocaleString("en-IN") || ""}`,
                  duration: 8000,
                }
              );
            } else if (message.type === "ORDER_STATUS_UPDATED" && message.data) {
              queryClient.invalidateQueries({ queryKey: ORDERS_QUERY_KEY });
            } else if (message.type === "NEW_EXPENSE" && message.data) {
              const exp = message.data;
              queryClient.invalidateQueries({ queryKey: ["expenses"] });
              toast.info(
                `💸 New Expense Logged!`,
                {
                  description: `${exp.staffName || "Staff"} · ₹${Number(exp.amount).toLocaleString("en-IN")} (${exp.type})`,
                  duration: 6000,
                }
              );
            } else if (message.type === "EXPENSE_STATUS_UPDATED" && message.data) {
              const exp = message.data;
              queryClient.invalidateQueries({ queryKey: ["expenses"] });
              if (exp.status === "approved") {
                toast.success(
                  `✅ Expense Approved!`,
                  {
                    description: `₹${Number(exp.amount).toLocaleString("en-IN")} (${exp.type}) marked approved by ${exp.approvedBy || "Admin"}.`,
                    duration: 7000,
                  }
                );
              } else if (exp.status === "rejected") {
                toast.error(
                  `❌ Expense Rejected`,
                  {
                    description: `₹${Number(exp.amount).toLocaleString("en-IN")} (${exp.type}) - ${exp.rejectionReason || "Rejected by admin"}.`,
                    duration: 7000,
                  }
                );
              }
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
            } else if (message.type === "LOCATIONS_UPDATED") {
              queryClient.invalidateQueries({ queryKey: ["locations"], refetchType: "all" });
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
          if (ws.readyState === WebSocket.OPEN) {
            ws.close();
          }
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
      const socket = wsRef.current;
      if (socket) {
        if (socket.readyState === WebSocket.OPEN) {
          socket.close(1000, "Component unmounted");
        } else if (socket.readyState === WebSocket.CONNECTING) {
          socket.onopen = () => {
            socket.close(1000, "Component unmounted");
          };
          socket.onerror = () => {};
        }
      }
    };
  }, [queryClient]);

  return { isConnected, lastOrder };
}
