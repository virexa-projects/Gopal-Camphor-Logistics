import * as React from "react";
import {
  FileSpreadsheet,
  Upload,
  Download,
  X,
  FileCheck,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useImportStoresMutation } from "@/hooks/useStores";
import {
  SPREADSHEET_ACCEPT,
  VALID_SPREADSHEET_EXTS,
  formatFileSize,
  getFileExtension,
  readCsvPreview,
} from "@/lib/csv-preview";
import { downloadAuthenticatedFile } from "@/lib/file-download";
import { toast } from "sonner";

interface StoreImportDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const REQUIRED_STORE_HEADERS = [
  "S.No",
  "STORE NAME",
  "AREA NAME",
  "CITY",
  "DISTRICT",
  "STATE",
  "GST NUMBER",
  "ADDRESS",
  "CONTACT NUMBER",
  "CAMPHOR DISC %",
  "OTHER PRODUCT DIS %",
] as const;

/**
 * Downloads official blank CSV sample template with the exact 11 header columns (Rule 1 & Rule 9).
 */
export function downloadStoreSampleTemplate() {
  const sampleRows = [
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
      "0",
      "5",
    ],
  ];

  const csvContent = [
    REQUIRED_STORE_HEADERS.join(","),
    ...sampleRows.map((r) => r.map((c) => `"${c.replaceAll('"', '""')}"`).join(",")),
  ].join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "Store_Import_Template.csv";
  anchor.click();
  URL.revokeObjectURL(url);
}

/**
 * Store Import Dialog for CSV & Excel (.xlsx) files with exact 11 columns (Rule 1, Rule 3, Rule 4, Rule 7).
 */
export function StoreImportDialog({
  open,
  onClose,
  onSuccess,
}: StoreImportDialogProps) {
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [dragOver, setDragOver] = React.useState(false);
  const [previewRows, setPreviewRows] = React.useState<string[][]>([]);
  const [downloadingXlsxTemplate, setDownloadingXlsxTemplate] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const importMutation = useImportStoresMutation();

  React.useEffect(() => {
    if (!open) {
      setSelectedFile(null);
      setPreviewRows([]);
      setDragOver(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }, [open]);

  const handleFileSelect = async (file: File) => {
    const ext = getFileExtension(file.name);
    if (!VALID_SPREADSHEET_EXTS.includes(ext as (typeof VALID_SPREADSHEET_EXTS)[number])) {
      toast.error("Please upload a .csv or .xlsx spreadsheet file (legacy .xls is not supported).");
      return;
    }

    setSelectedFile(file);

    if (ext === ".csv") {
      const parsed = await readCsvPreview(file, 4);
      setPreviewRows(parsed);
    } else {
      setPreviewRows([]);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      void handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleDownloadXlsxTemplate = async () => {
    try {
      setDownloadingXlsxTemplate(true);
      await downloadAuthenticatedFile("/api/stores/template", "Store_Import_Template.xlsx");
      toast.success("Downloaded official Store_Import_Template.xlsx");
    } catch (err: any) {
      toast.error(err?.message || "Failed to download Excel template");
    } finally {
      setDownloadingXlsxTemplate(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = () => {
    setDragOver(false);
  };

  const handleSubmit = async () => {
    if (!selectedFile) return;

    try {
      const result = await importMutation.mutateAsync(selectedFile);
      if (result.errors && result.errors.length > 0) {
        toast.warning(
          `${result.message}. Skipped ${result.errors.length} row(s): ${result.errors[0]}`
        );
      } else {
        toast.success(result.message || "Stores imported successfully!");
      }
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.message || "Failed to import stores spreadsheet.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && !importMutation.isPending && onClose()}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2 text-primary mb-1">
            <FileSpreadsheet className="size-5" />
            <span className="text-xs font-bold uppercase tracking-wider">Stores Bulk Upload</span>
          </div>
          <DialogTitle className="text-lg font-semibold">Import Stores Spreadsheet</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground mt-1">
            Upload your CSV (.csv) or Excel (.xlsx) spreadsheet. Only new stores not already in the database will be added — existing stores remain untouched.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Download sample template banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-border/80 bg-muted/40 p-3 text-xs">
            <div className="flex items-center gap-2">
              <Download className="size-4 text-primary shrink-0" />
              <div>
                <p className="font-semibold text-foreground">Need standard column headers?</p>
                <p className="text-muted-foreground text-[11px]">Download template formatted with S.No, STORE NAME, AREA, CITY, DISTRICT, STATE &amp; CONTACT.</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={downloadStoreSampleTemplate}
                className="h-8 gap-1.5 text-xs shrink-0 cursor-pointer"
              >
                <Download className="size-3.5" /> CSV
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={downloadingXlsxTemplate}
                onClick={handleDownloadXlsxTemplate}
                className="h-8 gap-1.5 text-xs shrink-0 cursor-pointer"
              >
                {downloadingXlsxTemplate ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Download className="size-3.5" />
                )}
                Excel (.xlsx)
              </Button>
            </div>
          </div>
          {/* Drag & Drop Zone */}
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={() => fileInputRef.current?.click()}
            className={`relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-all cursor-pointer ${
              dragOver
                ? "border-primary bg-primary/5"
                : selectedFile
                ? "border-primary/50 bg-primary/5"
                : "border-border hover:border-primary/50 hover:bg-muted/30"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={SPREADSHEET_ACCEPT}
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  void handleFileSelect(e.target.files[0]);
                }
              }}
            />

            {selectedFile ? (
              <div className="flex flex-col items-center gap-2">
                <div className="flex size-12 items-center justify-center rounded-full bg-primary/15 text-primary">
                  <FileCheck className="size-6" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground max-w-sm truncate">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {formatFileSize(selectedFile.size)} · Ready to import
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    setSelectedFile(null);
                    setPreviewRows([]);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className="mt-1 h-7 text-xs text-destructive hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                >
                  <X className="size-3.5 mr-1" /> Remove file
                </Button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Upload className="size-6" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Click to browse or drag & drop spreadsheet
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Supports Microsoft Excel (.xlsx) and Comma-Separated (.csv) up to 15MB
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Live Preview Table for CSV */}
          {selectedFile && previewRows.length > 0 && (
            <div className="rounded-lg border border-border bg-card p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-foreground">File Preview (First Rows)</span>
                <span className="text-[11px] text-muted-foreground">Showing parsed sample</span>
              </div>
              <div className="overflow-x-auto text-[11px]">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-border bg-muted/50 font-semibold text-muted-foreground">
                      {previewRows[0]?.map((head, idx) => (
                        <th key={idx} className="p-1.5 whitespace-nowrap">
                          {head}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.slice(1).map((row, rIdx) => (
                      <tr key={rIdx} className="border-b border-border/50 last:border-b-0 hover:bg-muted/20">
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="p-1.5 whitespace-nowrap text-foreground/80">
                            {cell || "—"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="mt-2 gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={importMutation.isPending}
            className="cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!selectedFile || importMutation.isPending}
            onClick={handleSubmit}
            className="gap-2 cursor-pointer shadow-xs"
          >
            {importMutation.isPending ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                Importing...
              </>
            ) : (
              <>
                <Upload className="size-3.5" />
                Import Stores
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
