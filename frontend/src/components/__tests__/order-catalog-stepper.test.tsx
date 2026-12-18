import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { OrderCatalogStep } from "@/components/order-catalog-step";
import { OrderProductDialog } from "@/components/order-product-dialog";
import { buildOrderApiPayload, buildWhatsappOrderUrl } from "@/lib/order-whatsapp";
import { useOrderCartStore } from "@/store/useOrderCartStore";
import { useScrollDirectionVisible } from "@/hooks/useScrollDirectionVisible";
import type { Product, RegionalPrice, Store } from "@/lib/workspace-data";

const SAMPLE_PRODUCT: Product = {
  id: "prod-1",
  name: "Gopal Camphor Box",
  code: "G0",
  productNo: "NO.0",
  description: "Pure camphor tablets",
  category: "Camphor",
  unit: "Box",
  image: "",
  active: true,
};

const SAMPLE_PRICE: RegionalPrice = {
  id: "price-1",
  productId: "prod-1",
  state: "Tamil Nadu",
  agency: "Wholesale",
  amount: 35,
  gstRate: 18,
};

describe("OrderCatalogStep inline Add-to-Cart stepper", () => {
  it("adds quantity 1 directly without opening modal when clicking + Add", () => {
    const onOpenProductSheet = vi.fn();
    const onUpdateQuantity = vi.fn();

    render(
      <OrderCatalogStep
        filteredProducts={[SAMPLE_PRODUCT]}
        categories={["Camphor"]}
        category="All items"
        search=""
        cart={[]}
        onSetSearch={vi.fn()}
        onSetCategory={vi.fn()}
        onOpenProductSheet={onOpenProductSheet}
        onUpdateQuantity={onUpdateQuantity}
        priceFor={() => SAMPLE_PRICE}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /add/i }));

    expect(onUpdateQuantity).toHaveBeenCalledWith("prod-1", 1);
    expect(onOpenProductSheet).not.toHaveBeenCalled();
  });

  it("shows inline -, single-decimal input, and + stepper once product is in cart", () => {
    const onUpdateQuantity = vi.fn();

    render(
      <OrderCatalogStep
        filteredProducts={[SAMPLE_PRODUCT]}
        categories={["Camphor"]}
        category="All items"
        search=""
        cart={[{ productId: "prod-1", quantity: 1 }]}
        onSetSearch={vi.fn()}
        onSetCategory={vi.fn()}
        onOpenProductSheet={vi.fn()}
        onUpdateQuantity={onUpdateQuantity}
        priceFor={() => SAMPLE_PRICE}
      />
    );

    const input = screen.getByRole("textbox", { name: /gopal camphor box quantity/i });
    expect(input).toHaveValue("1");

    fireEvent.click(screen.getByRole("button", { name: /add one gopal camphor box/i }));
    expect(onUpdateQuantity).toHaveBeenCalledWith("prod-1", 2);

    fireEvent.change(input, { target: { value: "2.55" } });
    expect(onUpdateQuantity).toHaveBeenCalledWith("prod-1", 2.5);

    fireEvent.click(screen.getByRole("button", { name: /remove one gopal camphor box/i }));
    expect(onUpdateQuantity).toHaveBeenCalledWith("prod-1", 0);
  });

  it("keeps search bar and category filter bar inside a sticky container below the header", () => {
    render(
      <OrderCatalogStep
        filteredProducts={[SAMPLE_PRODUCT]}
        categories={["Camphor"]}
        category="All items"
        search=""
        cart={[]}
        onSetSearch={vi.fn()}
        onSetCategory={vi.fn()}
        onOpenProductSheet={vi.fn()}
        onUpdateQuantity={vi.fn()}
        priceFor={() => SAMPLE_PRICE}
      />
    );

    const searchBox = screen.getByRole("search");
    const categoryBar = screen.getByLabelText("Filter by category");
    const stickyContainer = searchBox.parentElement;

    expect(stickyContainer).toContainElement(categoryBar);
    expect(stickyContainer).toHaveClass("sticky", "top-14", "lg:top-[66px]");
  });

  it("opens product modal when clicking anywhere on card outside + Add or stepper", () => {
    const onOpenProductSheet = vi.fn();
    const onUpdateQuantity = vi.fn();

    render(
      <OrderCatalogStep
        filteredProducts={[SAMPLE_PRODUCT]}
        categories={["Camphor"]}
        category="All items"
        search=""
        cart={[{ productId: "prod-1", quantity: 1, specification: "Custom jar label" }]}
        onSetSearch={vi.fn()}
        onSetCategory={vi.fn()}
        onOpenProductSheet={onOpenProductSheet}
        onUpdateQuantity={onUpdateQuantity}
        priceFor={() => SAMPLE_PRICE}
      />
    );

    expect(screen.getByText(/spec: custom jar label/i)).toBeInTheDocument();

    // Stepper clicks must not open the modal
    fireEvent.click(screen.getByRole("button", { name: /add one gopal camphor box/i }));
    expect(onUpdateQuantity).toHaveBeenCalledWith("prod-1", 2);
    expect(onOpenProductSheet).not.toHaveBeenCalled();

    // Clicking title / price / card opens the modal
    fireEvent.click(screen.getByText("₹35.00"));
    expect(onOpenProductSheet).toHaveBeenCalledWith("prod-1");
  });

  it("supports per-product Specification textarea in modal and carries it into cart, API payload & WhatsApp", () => {
    useOrderCartStore.getState().clearCart();
    useOrderCartStore.getState().updateQuantity("prod-1", 2, "50g foil pack");
    // Stepper quantity update preserves existing line specification
    useOrderCartStore.getState().updateQuantity("prod-1", 3);
    expect(useOrderCartStore.getState().cart[0]).toEqual({
      productId: "prod-1",
      quantity: 3,
      specification: "50g foil pack",
    });

    const scrollSpy = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    try {
      const onConfirm = vi.fn();
      render(
        <OrderProductDialog
          product={SAMPLE_PRODUCT}
          price={SAMPLE_PRICE}
          quantity={3}
          specification="50g foil pack"
          inCart={true}
          onQuantityChange={vi.fn()}
          onConfirm={onConfirm}
          onClose={vi.fn()}
        />
      );

      const specTextarea = screen.getByLabelText(/specification/i);
      expect(specTextarea).toHaveValue("50g foil pack");

      fireEvent.change(specTextarea, { target: { value: "50g airtight pouch" } });
      fireEvent.click(screen.getAllByRole("button", { name: /update cart/i })[0]!);
      expect(onConfirm).toHaveBeenCalledWith(3, "50g airtight pouch");
    } finally {
      scrollSpy.mockRestore();
    }

    const sampleStore: Store = {
      id: "store-1",
      name: "Sri Murugan Stores",
      state: "Tamil Nadu",
      district: "Coimbatore",
      city: "Coimbatore",
      area: "RS Puram",
      address: "123 DB Road",
      type: "store",
    };

    const payload = buildOrderApiPayload({
      selectedStore: sampleStore,
      state: "Tamil Nadu",
      district: "Coimbatore",
      city: "Coimbatore",
      agency: "Store",
      cartDetails: [
        {
          product: SAMPLE_PRODUCT,
          price: SAMPLE_PRICE,
          quantity: 3,
          specification: "50g airtight pouch",
          lineTotal: 105,
        },
      ],
      discount: 0,
      remark: "",
      accurateLocation: null,
      visitLocation: "",
    });
    expect(payload.lines[0]?.specification).toBe("50g airtight pouch");

    const waUrl = buildWhatsappOrderUrl({
      orderNumber: "GK-0010",
      selectedStore: sampleStore,
      city: "Coimbatore",
      agency: "Store",
      staffName: "Mohan",
      accurateLocation: null,
      visitLocation: "RS Puram",
      cartDetails: [
        {
          product: SAMPLE_PRODUCT,
          quantity: 3,
          specification: "50g airtight pouch",
          lineTotal: 105,
        },
      ],
      subtotal: 105,
      discount: 0,
      total: 123.9,
      remark: "",
    });
    expect(decodeURIComponent(waUrl)).toContain("Spec: 50g airtight pouch");
    useOrderCartStore.getState().markOrderDispatched();
    expect(useOrderCartStore.getState().orderDispatched).toBe(true);
    useOrderCartStore.getState().clearCart();
    expect(useOrderCartStore.getState().cart).toEqual([]);
    expect(useOrderCartStore.getState().orderDispatched).toBe(false);
    expect(useOrderCartStore.getState().activeStoreId).toBeNull();
  });

  it("hides header/search/category when scrolling down and restores them on scroll up or top", () => {
    Object.defineProperty(window, "scrollY", { value: 0, writable: true, configurable: true });
    const { result, rerender } = renderHook(
      ({ forceVisible }: { forceVisible: boolean }) =>
        useScrollDirectionVisible({ enabled: true, forceVisible }),
      { initialProps: { forceVisible: false } }
    );

    expect(result.current).toBe(true);

    // Scroll down past top threshold -> hide controls
    act(() => {
      Object.defineProperty(window, "scrollY", { value: 220, writable: true, configurable: true });
      window.dispatchEvent(new Event("scroll"));
    });
    expect(result.current).toBe(false);

    // Scroll back up -> show controls immediately
    act(() => {
      Object.defineProperty(window, "scrollY", { value: 160, writable: true, configurable: true });
      window.dispatchEvent(new Event("scroll"));
    });
    expect(result.current).toBe(true);

    // Focusing search keeps controls visible even during downward scroll
    act(() => {
      Object.defineProperty(window, "scrollY", { value: 300, writable: true, configurable: true });
      window.dispatchEvent(new Event("scroll"));
    });
    expect(result.current).toBe(false);

    rerender({ forceVisible: true });
    expect(result.current).toBe(true);
  });
});

