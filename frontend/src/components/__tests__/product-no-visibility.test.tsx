import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { OrderCatalogStep } from "@/components/order-catalog-step";
import { OrderDesktopCartSidebar } from "@/components/order-desktop-cart-sidebar";
import { OrderSendStep } from "@/components/order-send-step";
import { OrderPanel } from "@/components/admin-order-panel";
import { matchesProductSearch, rankProductSearchMatch } from "@/lib/product-search";
import type { Order } from "@/lib/orders";
import type { Product, Store } from "@/lib/workspace-data";

vi.mock("@/components/field-header", () => ({
  FieldProfileDropdown: () => <div data-testid="profile-dropdown" />,
}));

vi.mock("@/hooks/useProducts", () => ({
  useProductsQuery: () => ({
    data: {
      data: [
        {
          id: "prod-4",
          name: "GOPAL CAMPHOR",
          code: "G4",
          productNo: "NO.4",
          unit: "Box",
          category: "Camphor",
          active: true,
        },
      ],
    },
  }),
}));

vi.mock("@/hooks/useStores", () => ({
  useStoresQuery: () => ({ data: { data: [] } }),
}));

vi.mock("@/lib/workspace-data", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/workspace-data")>();
  return {
    ...actual,
    useWorkspaceData: () => ({
      stores: [],
      products: [],
    }),
  };
});

const SAMPLE_STORE: Store = {
  id: "store-1",
  name: "Anjaneya Pazhamudhir Nilayam",
  state: "Tamil Nadu",
  district: "Coimbatore",
  city: "Coimbatore",
  area: "Singanallur",
  address: "Singanallur",
  type: "store",
  status: "active",
  camphorDiscount: 2,
  otherDiscount: 10,
};

describe("Product No search and visibility across order views", () => {
  it("matches separator-insensitive productNo queries and ranks exact productNo matches first", () => {
    const items: Array<Pick<Product, "name" | "code" | "productNo" | "category">> = [
      { name: "GOPAL CAMPHOR", code: "G100", productNo: "NO. 100", category: "Camphor" },
      { name: "GOPAL CAMPHOR", code: "G10", productNo: "NO. 10", category: "Camphor" },
      { name: "GOPAL CAMPHOR", code: "G1H", productNo: "NO.1.H", category: "Camphor" },
    ];

    expect(items.filter((i) => matchesProductSearch(i, "no.10")).map((i) => i.code)).toEqual([
      "G100",
      "G10",
    ]);
    expect(items.filter((i) => matchesProductSearch(i, "no10")).map((i) => i.code)).toEqual([
      "G100",
      "G10",
    ]);
    expect(items.filter((i) => matchesProductSearch(i, "1.h")).map((i) => i.code)).toEqual([
      "G1H",
    ]);

    const sortedByTen = items
      .filter((i) => matchesProductSearch(i, "10"))
      .sort((a, b) => rankProductSearchMatch(a, "10") - rankProductSearchMatch(b, "10"));
    expect(sortedByTen.map((i) => i.productNo)).toEqual(["NO. 10", "NO. 100"]);
  });

  it("renders Product No placeholder in catalog search bar", () => {
    render(
      <OrderCatalogStep
        filteredProducts={[
          {
            id: "prod-1",
            name: "GOPAL CAMPHOR",
            code: "G1",
            productNo: "NO.1",
            description: "Camphor",
            category: "Camphor",
            unit: "Box",
            image: "",
            active: true,
          },
        ]}
        categories={["Camphor"]}
        category="All items"
        search=""
        cart={[]}
        onSetSearch={vi.fn()}
        onSetCategory={vi.fn()}
        onOpenProductSheet={vi.fn()}
        onUpdateQuantity={vi.fn()}
        priceFor={() => undefined}
      />
    );

    expect(
      screen.getByPlaceholderText(/search name, code, or product no/i)
    ).toBeInTheDocument();
  });

  it("scrolls back to top when searching or filtering category while scrolled mid-page", () => {
    const scrollToSpy = vi.fn();
    const origScrollTo = window.scrollTo;
    const origScrollYDesc = Object.getOwnPropertyDescriptor(window, "scrollY");
    window.scrollTo = scrollToSpy;
    Object.defineProperty(window, "scrollY", { value: 650, configurable: true });

    try {
      const onSetSearch = vi.fn();
      const onSetCategory = vi.fn();
      render(
        <OrderCatalogStep
          filteredProducts={[
            {
              id: "prod-3",
              name: "GOPAL CAMPHOR",
              code: "G3",
              productNo: "NO.3",
              description: "Camphor",
              category: "Camphor",
              unit: "Box",
              image: "",
              active: true,
            },
          ]}
          categories={["Camphor"]}
          category="All items"
          search=""
          cart={[]}
          onSetSearch={onSetSearch}
          onSetCategory={onSetCategory}
          onOpenProductSheet={vi.fn()}
          onUpdateQuantity={vi.fn()}
          priceFor={() => undefined}
        />
      );

      fireEvent.change(screen.getByRole("textbox", { name: /search products/i }), {
        target: { value: "no3" },
      });
      expect(onSetSearch).toHaveBeenCalledWith("no3");
      expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, behavior: "auto" });

      fireEvent.click(screen.getByRole("button", { name: "Camphor" }));
      expect(onSetCategory).toHaveBeenCalledWith("Camphor");
      expect(scrollToSpy).toHaveBeenCalledTimes(2);
    } finally {
      window.scrollTo = origScrollTo;
      if (origScrollYDesc) {
        Object.defineProperty(window, "scrollY", origScrollYDesc);
      }
    }
  });

  it("shows productNo beside item code in desktop cart sidebar and review order list", () => {
    render(
      <OrderDesktopCartSidebar
        step="products"
        selectedStore={SAMPLE_STORE}
        city="Coimbatore"
        accurateLocation={null}
        itemCount={2}
        discount={7.64}
        cartDetails={[
          {
            productId: "prod-1",
            quantity: 1,
            product: { id: "prod-1", name: "GOPAL CAMPHOR", code: "G1", productNo: "NO.1", unit: "Box" },
            price: { amount: 70, gstRate: 18 },
            lineTotal: 70,
          },
          {
            productId: "prod-60",
            quantity: 1,
            product: { id: "prod-60", name: "GOPAL CAMPHOR", code: "NO.60", productNo: "NO.60", unit: "Box" },
            price: { amount: 312, gstRate: 18 },
            lineTotal: 312,
          },
        ]}
        subtotal={382}
        camphorDiscount={7.64}
        camphorDiscountRate={2}
        otherDiscount={0}
        otherDiscountRate={10}
        couponDiscount={0}
        gst={67.38}
        total={441.74}
        onClearCart={vi.fn()}
        onUpdateQuantity={vi.fn()}
        onContinueToSend={vi.fn()}
      />
    );

    expect(screen.getByText("G1")).toBeInTheDocument();
    expect(screen.getByText("NO.1")).toBeInTheDocument();
    expect(screen.getAllByText("NO.60")).toHaveLength(1);

    render(
      <OrderSendStep
        selectedStore={SAMPLE_STORE}
        city="Coimbatore"
        agency="Store"
        location={null}
        visitLocation="Coimbatore"
        cartDetails={[
          {
            productId: "prod-1h",
            quantity: 1,
            product: {
              id: "prod-1h",
              name: "GOPAL CAMPHOR (1.1UNIT)",
              code: "G1 H (1.1UNIT)",
              productNo: "NO.1.H",
              unit: "Box",
              image: "",
            },
            price: { amount: 70, gstRate: 18 },
            lineTotal: 70,
          },
        ]}
        itemCount={1}
        offers={[]}
        allCoupons={[]}
        appliedCoupon={null}
        offerNote=""
        subtotal={70}
        discount={1.4}
        camphorDiscount={1.4}
        camphorDiscountRate={2}
        otherDiscount={0}
        otherDiscountRate={10}
        couponDiscount={0}
        gstAfterDiscount={12.35}
        total={80.95}
        remark=""
        shareNote=""
        savedOrderNumber=""
        isSaved={false}
        onSetRemark={vi.fn()}
        onApplyCoupon={vi.fn()}
        onSetOfferNote={vi.fn()}
        onUpdateQuantity={vi.fn()}
        onClearCart={vi.fn()}
        onStartNextOrder={vi.fn()}
        onBackToProducts={vi.fn()}
        onBackToDetails={vi.fn()}
        onSendWhatsapp={vi.fn()}
      />
    );

    expect(screen.getByText("G1 H (1.1UNIT)")).toBeInTheDocument();
    expect(screen.getByText("NO.1.H")).toBeInTheDocument();
  });

  it("shows direct and catalog-resolved productNo alongside item code inside Admin OrderPanel", () => {
    const sampleOrder: Order = {
      id: "ord-19",
      number: "GK-0019",
      staffId: "staff-1",
      staffName: "sangavi",
      createdAt: "2026-12-18T03:30:00.000Z",
      date: "2026-12-18",
      storeId: "store-1",
      storeName: "Anjaneya Pazhamudhir Nilayam",
      area: "Villankuruchi Road",
      city: "Coimbatore",
      agency: "Store",
      discount: 0,
      lines: [
        {
          productId: "prod-1",
          code: "G1",
          productNo: "NO.1",
          name: "GOPAL CAMPHOR",
          unit: "Box",
          quantity: 2,
          unitPrice: 70,
          gstRate: 18,
        },
        {
          productId: "prod-4",
          code: "G4",
          name: "GOPAL CAMPHOR",
          unit: "Box",
          quantity: 2,
          unitPrice: 127,
          gstRate: 18,
        },
      ],
    };

    render(<OrderPanel order={sampleOrder} onClose={vi.fn()} />);

    expect(screen.getByRole("columnheader", { name: /^code$/i })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /^product no$/i })).toBeInTheDocument();
    expect(screen.getByText("G1")).toBeInTheDocument();
    expect(screen.getByText("NO.1")).toBeInTheDocument();
    expect(screen.getByText("G4")).toBeInTheDocument();
    expect(screen.getByText("NO.4")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /download excel \(\.xlsx\)/i })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /view tax invoice/i })).not.toBeInTheDocument();
  });
});

