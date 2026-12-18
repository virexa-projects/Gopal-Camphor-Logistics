import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { areasForCity, outletsForHierarchy, storeNamesForHierarchy } from "@/lib/store-selection";
import { useOrderStoreSelection } from "@/hooks/useOrderStoreSelection";
import { OrderStoreStep } from "@/components/order-store-step";
import type { Store } from "@/lib/workspace-data";

const STORES: Store[] = [
  {
    id: "store-kalapatti",
    name: "AMMAN POOJA STORE",
    state: "Tamil Nadu",
    district: "Coimbatore",
    city: "Coimbatore",
    area: "Kalapatti",
    address: "Muthumariamman Kovil Opp, Kalapatti",
    type: "store",
    status: "active",
  },
  {
    id: "store-singanallur",
    name: "ANJANEYA STORES",
    state: "Tamil Nadu",
    district: "Coimbatore",
    city: "Coimbatore",
    area: "Singanallur",
    address: "GV Residency, Singanallur",
    type: "store",
    status: "active",
  },
];

describe("Area / Locality filter after City", () => {
  it("extracts distinct areas per city and narrows stores when an area is chosen", () => {
    expect(areasForCity(STORES, "Tamil Nadu", "Coimbatore", "Coimbatore")).toEqual([
      "Kalapatti",
      "Singanallur",
    ]);

    expect(storeNamesForHierarchy(STORES, "Tamil Nadu", "Coimbatore", "Coimbatore")).toEqual([
      "AMMAN POOJA STORE",
      "ANJANEYA STORES",
    ]);

    expect(
      storeNamesForHierarchy(STORES, "Tamil Nadu", "Coimbatore", "Coimbatore", "Kalapatti"),
    ).toEqual(["AMMAN POOJA STORE"]);

    expect(
      outletsForHierarchy(STORES, "Tamil Nadu", "Coimbatore", "Coimbatore", "AMMAN POOJA STORE", "Kalapatti"),
    ).toHaveLength(1);
    expect(
      outletsForHierarchy(STORES, "Tamil Nadu", "Coimbatore", "Coimbatore", "AMMAN POOJA STORE", "Singanallur"),
    ).toHaveLength(0);
  });

  it("narrows stores in useOrderStoreSelection when area changes and restores on All areas", () => {
    const onSyncStoreId = vi.fn();
    const { result } = renderHook(() =>
      useOrderStoreSelection({
        stores: STORES,
        onSyncStoreId,
      }),
    );

    act(() => {
      result.current.onStateChange("Tamil Nadu");
    });

    expect(result.current.areas).toEqual(["Kalapatti", "Singanallur"]);
    expect(result.current.storeNames).toEqual(["AMMAN POOJA STORE", "ANJANEYA STORES"]);

    act(() => {
      result.current.onAreaChange("Singanallur");
    });

    expect(result.current.area).toBe("Singanallur");
    expect(result.current.storeName).toBe("ANJANEYA STORES");
    expect(result.current.storeId).toBe("store-singanallur");

    act(() => {
      result.current.onAreaChange("");
    });

    expect(result.current.area).toBe("");
    expect(result.current.storeNames).toEqual(["AMMAN POOJA STORE", "ANJANEYA STORES"]);
  });

  it("renders AREA / LOCALITY selector right after CITY in OrderStoreStep", () => {
    const onAreaChange = vi.fn();

    render(
      <OrderStoreStep
        state="Tamil Nadu"
        district="Coimbatore"
        city="Coimbatore"
        area=""
        storeName=""
        storeId=""
        agency=""
        states={["Tamil Nadu"]}
        districts={["Coimbatore"]}
        cities={["Coimbatore"]}
        areas={["Kalapatti", "Singanallur"]}
        storeNames={["AMMAN POOJA STORE", "ANJANEYA STORES"]}
        storeOutlets={[]}
        agencies={["Store"]}
        onStateChange={vi.fn()}
        onDistrictChange={vi.fn()}
        onCityChange={vi.fn()}
        onAreaChange={onAreaChange}
        onStoreNameChange={vi.fn()}
        onStoreIdChange={vi.fn()}
        accurateLocation={null}
        locating={false}
        locationError={null}
        onCaptureLocation={vi.fn()}
        detailsReady={false}
        onContinue={vi.fn()}
      />,
    );

    const cityTrigger = screen.getByRole("button", { name: "Select city" });
    const areaTrigger = screen.getByRole("button", { name: "Select area or locality" });
    const storeTrigger = screen.getByRole("button", { name: "Select store" });

    // Confirm DOM order: CITY -> AREA / LOCALITY -> STORE
    expect(cityTrigger.compareDocumentPosition(areaTrigger) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(areaTrigger.compareDocumentPosition(storeTrigger) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(areaTrigger).toHaveTextContent(/select an area/i);

    fireEvent.click(areaTrigger);
    expect(screen.queryByRole("button", { name: /all areas/i })).not.toBeInTheDocument();

    const dialog = screen.getByRole("dialog");
    expect(dialog.className).toContain("h-[82dvh]");
    expect(dialog.className).toContain("lg:h-[520px]");

    const searchInput = screen.getByRole("textbox", { name: /search select area or locality/i });
    fireEvent.change(searchInput, { target: { value: "Kala" } });
    expect(dialog.className).toContain("h-[82dvh]");
    expect(screen.getByRole("button", { name: "Kalapatti" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Singanallur" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Kalapatti" }));
    expect(onAreaChange).toHaveBeenCalledWith("Kalapatti");
  });
});

