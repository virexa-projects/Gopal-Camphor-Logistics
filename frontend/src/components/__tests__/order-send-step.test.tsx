import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { OrderSendStep } from "@/components/order-send-step";
import { OrderInnerHeader } from "@/components/order-inner-header";
import type { Coupon } from "@/lib/coupons";
import type { Store } from "@/lib/workspace-data";

vi.mock("@/components/field-header", () => ({
  FieldProfileDropdown: () => <div data-testid="profile-dropdown" />,
}));

const SAMPLE_STORE: Store = {
  id: "store-1",
  name: "Anjaneya Pazhamudhir Nilayam - Gv Residency",
  state: "Tamil Nadu",
  district: "Coimbatore",
  city: "Singanallur",
  area: "Singanallur",
  address: "Singanallur, Coimbatore",
  type: "store",
  status: "active",
  camphorDiscount: 2,
  otherDiscount: 10,
};

const SAMPLE_COUPON: Coupon = {
  id: "coup-1",
  code: "SAVE10",
  title: "10% OFF",
  minOrder: 50,
  maxOrder: null,
  type: "percent",
  value: 10,
  maxDiscount: 50,
  validFrom: "2020-01-01",
  validTill: "2099-12-31",
  agencies: ["Store"],
  active: true,
};

function renderOrderSendStep(overrides: Partial<Parameters<typeof OrderSendStep>[0]> = {}) {
  return render(
    <OrderSendStep
      selectedStore={SAMPLE_STORE}
      city="Singanallur"
      agency="Store"
      location={null}
      visitLocation="Coimbatore"
      cartDetails={[
        {
          productId: "prod-1",
          quantity: 1,
          product: {
            id: "prod-1",
            name: "GOPAL CAMPHOR",
            code: "G1",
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
      gstAfterDiscount={12.6}
      total={81.2}
      remark=""
      shareNote="Order GK-0004 saved in database."
      savedOrderNumber="GK-0004"
      isSaved={true}
      onSetRemark={vi.fn()}
      onApplyCoupon={vi.fn()}
      onSetOfferNote={vi.fn()}
      onUpdateQuantity={vi.fn()}
      onClearCart={vi.fn()}
      onStartNextOrder={vi.fn()}
      onBackToProducts={vi.fn()}
      onBackToDetails={vi.fn()}
      onSubmitOrder={vi.fn()}
      {...overrides}
    />,
  );
}

describe("OrderSendStep", () => {
  it("does not render Download Excel CTAs, WhatsApp buttons, or empty Coupons & Offers section after dispatch", () => {
    renderOrderSendStep();

    expect(screen.getByText(/order gk-0004 saved!/i)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /excel|\.xlsx/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /excel|\.xlsx/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /coupons & offers/i })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /start next order/i })).toHaveLength(2);
    expect(screen.queryByRole("button", { name: /whatsapp/i })).not.toBeInTheDocument();
  });

  it("renders Submit Order CTA before saving and invokes onSubmitOrder on click", async () => {
    const onSubmitOrder = vi.fn();
    const { fireEvent } = await import("@testing-library/react");
    renderOrderSendStep({
      isSaved: false,
      savedOrderNumber: "",
      shareNote: "",
      onSubmitOrder,
    });

    const submitBtn = screen.getByRole("button", { name: /submit order/i });
    expect(submitBtn).toBeEnabled();
    fireEvent.click(submitBtn);
    expect(onSubmitOrder).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: /whatsapp/i })).not.toBeInTheDocument();
  });

  it("renders Coupons & Offers section when valid coupons exist for the agency", () => {
    renderOrderSendStep({ offers: [SAMPLE_COUPON], allCoupons: [SAMPLE_COUPON] });

    expect(screen.getByRole("heading", { name: /coupons & offers/i })).toBeInTheDocument();
    expect(screen.getAllByText("SAVE10").length).toBeGreaterThan(0);
  });
});

describe("OrderInnerHeader", () => {
  it("hides back arrow button when onBack is omitted and shows it when provided", () => {
    const { rerender } = render(<OrderInnerHeader title="Review order" />);
    expect(screen.queryByRole("button", { name: /go back/i })).not.toBeInTheDocument();

    rerender(<OrderInnerHeader title="Review order" onBack={vi.fn()} />);
    expect(screen.getByRole("button", { name: /go back/i })).toBeInTheDocument();
  });
});

