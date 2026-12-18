import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { ProductImportDialog } from "@/components/product-import-dialog";
import { StoreImportDialog } from "@/components/store-import-export-dialog";

const mockProductMutateAsync = vi.fn();
const mockStoreMutateAsync = vi.fn();
const mockToastError = vi.fn();

vi.mock("@/hooks/useProducts", () => ({
  useImportProductsMutation: () => ({
    isPending: false,
    mutateAsync: mockProductMutateAsync,
  }),
}));

vi.mock("@/hooks/useStores", () => ({
  useImportStoresMutation: () => ({
    isPending: false,
    mutateAsync: mockStoreMutateAsync,
  }),
}));

vi.mock("sonner", () => ({
  toast: {
    error: (...args: unknown[]) => mockToastError(...args),
    success: vi.fn(),
    warning: vi.fn(),
  },
}));

describe("Admin CSV Import Dialogs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders ProductImportDialog with CSV-only controls and no visible subtitle", () => {
    render(<ProductImportDialog open={true} onClose={vi.fn()} />);

    expect(screen.getByRole("heading", { name: "Import Products CSV" })).toBeInTheDocument();
    expect(screen.queryByText(/upload your csv/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\.xlsx|microsoft excel/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /template \(\.csv\)/i })).toBeInTheDocument();

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput.accept).toContain(".csv");
    expect(fileInput.accept).not.toContain(".xlsx");

    const xlsxFile = new File(["dummy"], "products.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    fireEvent.change(fileInput, { target: { files: [xlsxFile] } });
    expect(mockToastError).toHaveBeenCalledWith("Please upload a .csv file.");
    expect(mockProductMutateAsync).not.toHaveBeenCalled();
  });

  it("renders StoreImportDialog with CSV-only controls and no Excel template button or subtitle", () => {
    render(<StoreImportDialog open={true} onClose={vi.fn()} />);

    expect(screen.getByRole("heading", { name: "Import Stores CSV" })).toBeInTheDocument();
    expect(screen.queryByText(/upload your csv/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /excel/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/\.xlsx|microsoft excel/i)).not.toBeInTheDocument();
    expect(screen.getByText(/contact number1, contact number2/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /template \(\.csv\)/i })).toBeInTheDocument();

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput.accept).toContain(".csv");
    expect(fileInput.accept).not.toContain(".xlsx");
  });
});

