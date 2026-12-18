import { CsvImportDialog } from "@/components/csv-import-dialog";
import { useImportProductsMutation } from "@/hooks/useProducts";
import { downloadCsvTemplate } from "@/lib/csv-preview";
import { toast } from "sonner";

interface ProductImportDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const PRODUCT_TEMPLATE_HEADERS = [
  "CODE",
  "CATEGORY",
  "PRODUCT",
  "PRODUCT NO",
  "PACK",
  "BASIC RATE",
  "GST",
] as const;

const PRODUCT_SAMPLE_ROWS = [
  ["G0", "Camphor", "NO.0. GOPAL CAMPHOR", "NO.0", "Box", "35.00", "18"],
  ["G39/100", "Camphor", "No.39/100 GOPAL CAMPHOR", "NO.39/100", "100 Pcs Slab", "66.10", "18"],
  ["NO.25 PL", "Camphor", "NO. 25 GOPAL CAMPHOR PL", "No.25 PL", "25g Jar (PL)", "240.00", "18"],
  ["KBSM", "Borneal", "GOPAL BORNEAL SAMPLE PACK", "Boreneal Samp Pck", "Sample Pack", "570.00", "18"],
  ["KS 5 Gr POU", "Kumkum", "GOPAL POOJA KUMKUM 5 Gr POUCH", "", "5g Pouch", "39.00", "0"],
  ["GGMS 25 Gr", "Sambrani", "GOPAL GOLDEN MIST SAMBRANI 50 GR", "", "50g Pouch", "285.00", "5"],
] as const;

/**
 * Product CSV Import Dialog (Rule 1, Rule 3, Rule 7, Rule 8).
 */
export function ProductImportDialog({
  open,
  onClose,
  onSuccess,
}: ProductImportDialogProps) {
  const importMutation = useImportProductsMutation();

  const handleImport = async (file: File) => {
    try {
      const result = await importMutation.mutateAsync(file);
      toast.success(result.message || "Products imported successfully!");
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to import products CSV.";
      toast.error(message);
    }
  };

  return (
    <CsvImportDialog
      open={open}
      onClose={onClose}
      kicker="Catalog Bulk Upload"
      title="Import Products CSV"
      templateHint="Download template formatted with CODE, CATEGORY, PRODUCT, PRODUCT NO, PACK, BASIC RATE & GST."
      submitLabel="Import Products"
      isPending={importMutation.isPending}
      previewRowsLimit={5}
      onDownloadTemplate={() =>
        downloadCsvTemplate(
          "Gopal_Camphor_Pricing_Template.csv",
          PRODUCT_TEMPLATE_HEADERS,
          PRODUCT_SAMPLE_ROWS,
        )
      }
      onImport={handleImport}
    />
  );
}
