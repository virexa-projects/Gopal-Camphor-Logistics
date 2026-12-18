import { create } from "zustand";
import { persist } from "zustand/middleware";
import { roundQty } from "@/lib/quantity";

export interface CartLine {
  productId: string;
  quantity: number;
  specification?: string | undefined;
}

interface OrderCartState {
  cart: CartLine[];
  remark: string;
  appliedCode: string;
  couponDismissed: boolean;
  activeStoreId: string | null;
  orderDispatched: boolean;
  updateQuantity: (productId: string, quantity: number, specification?: string) => void;
  setCart: (cart: CartLine[]) => void;
  setRemark: (remark: string) => void;
  setAppliedCode: (code: string) => void;
  setCouponDismissed: (dismissed: boolean) => void;
  setActiveStoreId: (storeId: string | null) => void;
  markOrderDispatched: () => void;
  clearCart: () => void;
}

/**
 * Zustand global store with local persistence for field sales cart (Rule 1, Rule 3, Rule 7).
 * Prevents cart and coupon loss on page refresh or browser reload.
 */
export const useOrderCartStore = create<OrderCartState>()(
  persist(
    (set) => ({
      cart: [],
      remark: "",
      appliedCode: "",
      couponDismissed: false,
      activeStoreId: null,
      orderDispatched: false,

      updateQuantity: (productId, quantity, specification) =>
        set((state) => {
          const cleanQty = roundQty(quantity);
          if (cleanQty <= 0) {
            return {
              cart: state.cart.filter((item) => item.productId !== productId),
              orderDispatched: false,
            };
          }
          const exists = state.cart.some((item) => item.productId === productId);
          const cleanSpec = specification !== undefined ? specification.trim() : undefined;
          return {
            orderDispatched: false,
            cart: exists
              ? state.cart.map((item) => {
                  if (item.productId !== productId) return item;
                  const resolvedSpec = cleanSpec !== undefined ? cleanSpec : item.specification;
                  return {
                    productId: item.productId,
                    quantity: cleanQty,
                    ...(resolvedSpec ? { specification: resolvedSpec } : {}),
                  };
                })
              : [
                  ...state.cart,
                  {
                    productId,
                    quantity: cleanQty,
                    ...(cleanSpec ? { specification: cleanSpec } : {}),
                  },
                ],
          };
        }),

      setCart: (cart) => set({ cart, orderDispatched: false }),
      setRemark: (remark) => set({ remark }),
      setAppliedCode: (appliedCode) =>
        set({
          appliedCode,
          couponDismissed: !appliedCode,
        }),
      setCouponDismissed: (couponDismissed) => set({ couponDismissed }),
      setActiveStoreId: (activeStoreId) =>
        set((state) => {
          if (state.activeStoreId && activeStoreId && state.activeStoreId !== activeStoreId) {
            return {
              activeStoreId,
              cart: [],
              remark: "",
              appliedCode: "",
              couponDismissed: false,
              orderDispatched: false,
            };
          }
          return { activeStoreId };
        }),
      markOrderDispatched: () => set({ orderDispatched: true }),
      clearCart: () =>
        set({
          cart: [],
          remark: "",
          appliedCode: "",
          couponDismissed: false,
          activeStoreId: null,
          orderDispatched: false,
        }),
    }),
    {
      name: "gopal_camphor_order_cart_v1",
    }
  )
);
