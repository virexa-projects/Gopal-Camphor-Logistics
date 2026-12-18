import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { buildOrderApiPayload, buildWhatsappOrderUrl } from "@/lib/order-whatsapp";
import { isStoreVisitOrder } from "@/lib/orders";
import { StoreVisitDialog } from "@/components/store-visit-dialog";
import { OrderStoreStep } from "@/components/order-store-step";
import type { Store } from "@/lib/workspace-data";
import { useAccurateGeolocation, type AccurateLocation } from "@/lib/use-accurate-geolocation";

const SAMPLE_STORE: Store = {
  id: "6b136e6e68ab547f1156f7e0",
  name: "AMMAN POOJA STORE-KALAPATTI",
  state: "Tamil Nadu",
  district: "Coimbatore",
  city: "Coimbatore",
  area: "Kalapatti",
  address: "MUTHUMARIAMMAN KOVIL OPP,KALAPATTI.COIMBATORE.",
  type: "store",
  status: "active",
};

const SAMPLE_LOCATION: AccurateLocation = {
  latitude: 11.0642,
  longitude: 77.0398,
  accuracy: 24,
  address: "Kalapatti, Coimbatore",
  mapsUrl: "https://www.google.com/maps?q=11.0642,77.0398",
  timestamp: "2026-12-18T07:38:00.000Z",
};

describe("Store Visit (No Order) workflow", () => {
  it("builds a zero-item visit API payload and dedicated WhatsApp visit message", () => {
    const payload = buildOrderApiPayload({
      selectedStore: SAMPLE_STORE,
      state: "Tamil Nadu",
      district: "Coimbatore",
      city: "Coimbatore",
      agency: "Store",
      orderType: "visit",
      cartDetails: [],
      discount: 0,
      remark: "",
      accurateLocation: SAMPLE_LOCATION,
      visitLocation: "Kalapatti, Coimbatore",
    });

    expect(payload.orderType).toBe("visit");
    expect(payload.lines).toEqual([]);
    expect(payload.remark).toBe("Store visited");
    expect(payload.mapsUrl).toBe("https://www.google.com/maps?q=11.0642,77.0398");

    const url = buildWhatsappOrderUrl({
      orderNumber: "GK-0005",
      selectedStore: SAMPLE_STORE,
      city: "Coimbatore",
      agency: "Store",
      staffName: "Mohan",
      accurateLocation: SAMPLE_LOCATION,
      visitLocation: "Kalapatti, Coimbatore",
      cartDetails: [],
      subtotal: 0,
      discount: 0,
      total: 0,
      remark: "Owner unavailable — follow up",
      orderType: "visit",
    });

    const decoded = decodeURIComponent(url.split("?text=")[1] || "");
    expect(decoded).toContain("STORE VISIT UPDATE");
    expect(decoded).toContain("Store Visited (No Order)");
    expect(decoded).toContain("https://www.google.com/maps?q=11.0642,77.0398");
    expect(decoded).toContain("Owner unavailable — follow up");
    expect(decoded).not.toContain("ITEMS ORDERED");
    expect(decoded).not.toContain("Excel Sheet");
  });

  it("identifies visit entries cleanly with isStoreVisitOrder", () => {
    expect(
      isStoreVisitOrder({
        orderType: "visit",
        lines: [],
      }),
    ).toBe(true);
    expect(
      isStoreVisitOrder({
        orderType: "order",
        lines: [{ productId: "1", name: "Camphor", unit: "Box", quantity: 1, unitPrice: 35, gstRate: 18 }],
      }),
    ).toBe(false);
  });

  it("renders Store Visited (No Order) CTA on Step 1 when details and GPS are ready", () => {
    const onLogStoreVisit = vi.fn();

    render(
      <OrderStoreStep
        state="Tamil Nadu"
        district="Coimbatore"
        city="Coimbatore"
        storeName={SAMPLE_STORE.name}
        storeId={SAMPLE_STORE.id}
        agency="Store"
        states={["Tamil Nadu"]}
        districts={["Coimbatore"]}
        cities={["Coimbatore"]}
        storeNames={[SAMPLE_STORE.name]}
        storeOutlets={[SAMPLE_STORE]}
        agencies={["Store"]}
        onStateChange={vi.fn()}
        onDistrictChange={vi.fn()}
        onCityChange={vi.fn()}
        onStoreNameChange={vi.fn()}
        onStoreIdChange={vi.fn()}
        accurateLocation={SAMPLE_LOCATION}
        locating={false}
        locationError={null}
        onCaptureLocation={vi.fn()}
        detailsReady={true}
        onContinue={vi.fn()}
        onLogStoreVisit={onLogStoreVisit}
      />,
    );

    const continueBtn = screen.getByRole("button", { name: /continue to catalog/i });
    const visitBtn = screen.getByRole("button", { name: /store visited \(no order\)/i });

    expect(continueBtn).toBeEnabled();
    expect(continueBtn.className).toContain("sm:flex-1");
    expect(continueBtn.className).not.toMatch(/(?:^|\s)flex-1(?:\s|$)/);

    expect(visitBtn).toBeEnabled();
    expect(visitBtn.className).toContain("bg-success");
    expect(visitBtn.className).toContain("text-success-foreground");
    fireEvent.click(visitBtn);
    expect(onLogStoreVisit).toHaveBeenCalledTimes(1);
  });

  it("allows selecting quick visit notes, submitting visit, and starting next order", () => {
    const onSubmitVisit = vi.fn().mockResolvedValue(null);
    const onStartNextOrder = vi.fn();
    const onClose = vi.fn();

    const { rerender } = render(
      <StoreVisitDialog
        open={true}
        selectedStore={SAMPLE_STORE}
        accurateLocation={SAMPLE_LOCATION}
        savedVisit={null}
        isSubmitting={false}
        submitError={null}
        onClose={onClose}
        onSubmitVisit={onSubmitVisit}
        onResendWhatsapp={vi.fn()}
        onStartNextOrder={onStartNextOrder}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Stock sufficient" }));
    fireEvent.click(screen.getByRole("button", { name: /save visit & whatsapp/i }));
    expect(onSubmitVisit).toHaveBeenCalledWith("Stock sufficient");

    rerender(
      <StoreVisitDialog
        open={true}
        selectedStore={SAMPLE_STORE}
        accurateLocation={SAMPLE_LOCATION}
        savedVisit={{
          orderNumber: "GK-0005",
          remark: "Stock sufficient",
          whatsappUrl: "https://wa.me/919999999999?text=visit",
        }}
        isSubmitting={false}
        submitError={null}
        onClose={onClose}
        onSubmitVisit={onSubmitVisit}
        onResendWhatsapp={vi.fn()}
        onStartNextOrder={onStartNextOrder}
      />,
    );

    expect(screen.getByText("Visit GK-0005 Saved!")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /start next order/i }));
    expect(onStartNextOrder).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("keeps Step 1 CTA buttons disabled without captured GPS or when a GPS error exists", () => {
    render(
      <OrderStoreStep
        state="Tamil Nadu"
        district="Coimbatore"
        city="Coimbatore"
        storeName={SAMPLE_STORE.name}
        storeId={SAMPLE_STORE.id}
        agency="Store"
        states={["Tamil Nadu"]}
        districts={["Coimbatore"]}
        cities={["Coimbatore"]}
        storeNames={[SAMPLE_STORE.name]}
        storeOutlets={[SAMPLE_STORE]}
        agencies={["Store"]}
        onStateChange={vi.fn()}
        onDistrictChange={vi.fn()}
        onCityChange={vi.fn()}
        onStoreNameChange={vi.fn()}
        onStoreIdChange={vi.fn()}
        accurateLocation={SAMPLE_LOCATION}
        locating={false}
        locationError="Could not acquire GPS fix. Please ensure location/GPS is turned on in your device."
        onCaptureLocation={vi.fn()}
        detailsReady={true}
        onContinue={vi.fn()}
        onLogStoreVisit={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: /continue to catalog/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /store visited \(no order\)/i })).toBeDisabled();
  });

  it("clears stale cached location in useAccurateGeolocation when permission is denied", async () => {
    sessionStorage.setItem("gk_active_gps_location", JSON.stringify(SAMPLE_LOCATION));
    const watchSpy = vi.fn((_ok, errCb: (err: { code: number }) => void) => {
      errCb({ code: 1 });
      return 1;
    });
    const originalGeo = navigator.geolocation;
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn(),
        watchPosition: watchSpy,
        clearWatch: vi.fn(),
      },
    });

    try {
      const { result } = renderHook(() => useAccurateGeolocation());
      await act(async () => {
        await result.current.captureLocation();
      });

      expect(result.current.location).toBeNull();
      expect(result.current.error).toMatch(/location permission denied/i);
      expect(sessionStorage.getItem("gk_active_gps_location")).toBeNull();
    } finally {
      Object.defineProperty(navigator, "geolocation", {
        configurable: true,
        value: originalGeo,
      });
    }
  });
});

