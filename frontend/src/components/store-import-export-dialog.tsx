import { CsvImportDialog } from "@/components/csv-import-dialog";
import { useImportStoresMutation } from "@/hooks/useStores";
import { downloadCsvTemplate } from "@/lib/csv-preview";
import { toast } from "sonner";

interface StoreImportDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const REQUIRED_STORE_HEADERS = [
  "S.No",
  "STORE NAME",
  "AREA NAME",
  "CITY",
  "DISTRICT",
  "STATE",
  "GST NUMBER",
  "ADDRESS",
  "CONTACT NUMBER1",
  "CONTACT NUMBER2",
  "CAMPHOR DISC %",
  "OTHER PRODUCT DIS",
] as const;

const STORE_SAMPLE_ROWS = [
  [
    "1",
    "DMart",
    "sowripalayam",
    "Ariyalur",
    "Ariyalur",
    "Tamil Nadu",
    "33AAEFR3142A1ZX",
    "474, D.B. Road, sowripalayam",
    "9894678762",
    "0422-4033900",
    "2",
    "10",
  ],
  [
    "2",
    "Sri Murugan Stores",
    "Gandhi Nagar",
    "Coimbatore",
    "Coimbatore",
    "Tamil Nadu",
    "",
    "12 Market Street",
    "9443312345",
    "",
    "0",
    "5",
  ],
] as const;

/**
 * Downloads official CSV sample template with the exact 12 store columns (Rule 1 & Rule 9).
 */
function downloadStoreSampleTemplate() {
  downloadCsvTemplate("Store_Import_Template.csv", REQUIRED_STORE_HEADERS, STORE_SAMPLE_ROWS);
}

/**
 * Store CSV Import Dialog with exact 12 columns (Rule 1, Rule 3, Rule 4, Rule 7).
 */
export function StoreImportDialog({
  open,
  onClose,
  onSuccess,
}: StoreImportDialogProps) {
  const importMutation = useImportStoresMutation();

  const handleImport = async (file: File) => {
    try {
      const result = await importMutation.mutateAsync(file);
      if (result.errors && result.errors.length > 0) {
        toast.warning(
          `${result.message}. Skipped ${result.errors.length} row(s): ${result.errors[0]}`,
        );
      } else {
        toast.success(result.message || "Stores imported successfully!");
      }
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to import stores CSV.";
      toast.error(message);
    }
  };

  return (
    <CsvImportDialog
      open={open}
      onClose={onClose}
      kicker="Stores Bulk Upload"
      title="Import Stores CSV"
      templateHint="Download template formatted with S.No, STORE NAME, AREA NAME, CITY, DISTRICT, STATE, GST NUMBER, ADDRESS, CONTACT NUMBER1, CONTACT NUMBER2, CAMPHOR DISC % & OTHER PRODUCT DIS."
      submitLabel="Import Stores"
      isPending={importMutation.isPending}
      previewRowsLimit={4}
      onDownloadTemplate={downloadStoreSampleTemplate}
      onImport={handleImport}
    />
  );
}
