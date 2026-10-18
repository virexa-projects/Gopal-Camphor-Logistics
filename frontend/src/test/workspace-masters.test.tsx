import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { WorkspaceProvider, useWorkspaceData } from "@/lib/workspace-data";

describe("admin master records", () => {
  beforeEach(() => localStorage.clear());
  it("creates, updates and deletes an outlet and its field choice data", () => {
    const { result } = renderHook(useWorkspaceData, { wrapper: WorkspaceProvider });
    act(() => result.current.addStore({ name: "Test store", city: "Test city", state: "Tamil Nadu", area: "Test area", address: "Test address" }));
    const outlet = result.current.stores.find((store) => store.name === "Test store");
    if (!outlet) throw new Error("New outlet missing");
    act(() => result.current.updateStore({ ...outlet, address: "Updated address" }));
    expect(result.current.stores.find((store) => store.id === outlet.id)?.address).toBe("Updated address");
    act(() => result.current.deleteStore(outlet.id));
    expect(result.current.stores.some((store) => store.id === outlet.id)).toBe(false);
  });
  it("updates and deletes pricing and its agency choice", () => {
    const { result } = renderHook(useWorkspaceData, { wrapper: WorkspaceProvider });
    act(() => result.current.addPrice({ productId: "demo-camphor", state: "Tamil Nadu", agency: "Test agency", amount: 250, gstRate: 5 }));
    const price = result.current.prices.find((row) => row.agency === "Test agency");
    if (!price) throw new Error("New price missing");
    act(() => result.current.updatePrice({ ...price, amount: 275, gstRate: 12 }));
    expect(result.current.prices.find((row) => row.id === price.id)).toMatchObject({ amount: 275, gstRate: 12 });
    act(() => result.current.deletePrice(price.id));
    expect(result.current.prices.some((row) => row.agency === "Test agency")).toBe(false);
  });
  it("deletes a product together with its dependent price rules", () => {
    const { result } = renderHook(useWorkspaceData, { wrapper: WorkspaceProvider });
    act(() => result.current.deleteProduct("demo-camphor"));
    expect(result.current.products.some((product) => product.id === "demo-camphor")).toBe(false);
    expect(result.current.prices.some((price) => price.productId === "demo-camphor")).toBe(false);
  });
});