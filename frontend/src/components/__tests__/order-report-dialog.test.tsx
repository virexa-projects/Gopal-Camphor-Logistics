import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { OrderReportDialog } from "@/components/order-report-dialog";

describe("OrderReportDialog", () => {
  it("validates start/end dates and triggers Excel report download for selected range", async () => {
    const onGenerate = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <OrderReportDialog
        open={true}
        onClose={onClose}
        initialFrom="2026-12-01"
        initialTo="2026-12-18"
        today="2026-12-18"
        activeCity="Coimbatore"
        activeStore="All"
        activeQuery=""
        onGenerate={onGenerate}
      />
    );

    const startInput = screen.getByLabelText("Start date") as HTMLInputElement;
    const endInput = screen.getByLabelText("End date") as HTMLInputElement;
    expect(startInput.value).toBe("2026-12-01");
    expect(endInput.value).toBe("2026-12-18");

    // Invalid range (start > end) blocks submission and surfaces inline feedback
    fireEvent.change(startInput, { target: { value: "2026-12-18" } });
    fireEvent.change(endInput, { target: { value: "2026-12-10" } });
    expect(screen.getByText(/start date cannot be later than end date/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /download excel \(\.xlsx\)/i })).toBeDisabled();

    // Selecting a valid start/end date enables submission and forwards filter toggle
    fireEvent.change(startInput, { target: { value: "2026-12-05" } });
    fireEvent.change(endInput, { target: { value: "2026-12-15" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /download excel \(\.xlsx\)/i }));

    await waitFor(() => {
      expect(onGenerate).toHaveBeenCalledWith({
        from: "2026-12-05",
        to: "2026-12-15",
        includeActiveFilters: true,
      });
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("supports quick presets such as Today and All dates", async () => {
    const onGenerate = vi.fn().mockResolvedValue(undefined);

    render(
      <OrderReportDialog
        open={true}
        onClose={vi.fn()}
        initialFrom=""
        initialTo=""
        today="2026-12-18"
        activeCity="All"
        activeStore="All"
        activeQuery=""
        onGenerate={onGenerate}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Today" }));
    expect((screen.getByLabelText("Start date") as HTMLInputElement).value).toBe("2026-12-18");
    expect((screen.getByLabelText("End date") as HTMLInputElement).value).toBe("2026-12-18");

    fireEvent.click(screen.getByRole("button", { name: "All dates" }));
    expect((screen.getByLabelText("Start date") as HTMLInputElement).value).toBe("");
    expect((screen.getByLabelText("End date") as HTMLInputElement).value).toBe("");

    fireEvent.click(screen.getByRole("button", { name: /download excel \(\.xlsx\)/i }));
    await waitFor(() => {
      expect(onGenerate).toHaveBeenCalledWith({
        from: "",
        to: "",
        includeActiveFilters: false,
      });
    });
  });
});

