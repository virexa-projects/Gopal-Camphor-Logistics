import { create } from "zustand";
import { persist } from "zustand/middleware";
import { roundQty } from "@/lib/quantity";

export interface CartLine {
  productId: string;
  quantity: number;
}

interface OrderCartState {
  cart: CartLine[];
  remark: string;
  appliedCode: string;
  couponDismissed: boolean;
  activeStoreId: string | null;
  updateQuantity: (productId: string, quantity: number) => void;
  setCart: (cart: CartLine[]) => void;
  setRemark: (remark: string) => void;
  setAppliedCode: (code: string) => void;
  setCouponDismissed: (dismissed: boolean) => void;
  setActiveStoreId: (storeId: string | null) => void;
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

      updateQuantity: (productId, quantity) =>
        set((state) => {
          const cleanQty = roundQty(quantity);
          if (cleanQty <= 0) {
            return { cart: state.cart.filter((item) => item.productId !== productId) };
          }
          const exists = state.cart.some((item) => item.productId === productId);
          return {
            cart: exists
              ? state.cart.map((item) =>
                  item.productId === productId ? { ...item, quantity: cleanQty } : item
                )
              : [...state.cart, { productId, quantity: cleanQty }],
          };
        }),

      setCart: (cart) => set({ cart }),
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
            return { activeStoreId, cart: [], remark: "", appliedCode: "", couponDismissed: false };
          }
          return { activeStoreId };
        }),
      clearCart: () => set({ cart: [], remark: "", appliedCode: "", couponDismissed: false }),
    }),
    {
      name: "gopal_camphor_order_cart_v1",
    }
  )
);
