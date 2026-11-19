import * as React from "react";
import {
  FileSpreadsheet,
  Upload,
  Download,
  X,
  FileCheck,
  AlertCircle,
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
 * Format bytes to readable string (e.g. 45.2 KB)
 */
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Store Import Dialog for CSV & Excel files with exact 11 columns (Rule 1, Rule 3, Rule 4, Rule 7).
 */
export function StoreImportDialog({
  open,
  onClose,
  onSuccess,
}: StoreImportDialogProps) {
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [dragOver, setDragOver] = React.useState(false);
  const [previewRows, setPreviewRows] = React.useState<string[][]>([]);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const importMutation = useImportStoresMutation();

  React.useEffect(() => {
    if (!open) {
      setSelectedFile(null);
      setPreviewRows([]);
      setDragOver(false);
    }
  }, [open]);

  const handleFileSelect = (file: File) => {
    const ext = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();
    const valid = [".csv", ".xlsx", ".xls"];
    if (!valid.includes(ext)) {
      toast.error("Please upload a CSV (.csv) or Excel (.xlsx, .xls) spreadsheet file.");
      return;
    }

    setSelectedFile(file);

    if (ext === ".csv") {
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result as string;
        if (!text) return;
        const lines = text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
          .slice(0, 4);
        const parsed = lines.map((line) => {
          const matches = line.match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g);
          return matches
            ? matches.map((m) => m.replace(/^"|"$/g, "").trim())
            : line.split(",").map((c) => c.trim());
        });
        setPreviewRows(parsed);
      };
      reader.readAsText(file.slice(0, 1024 * 32));
    } else {
      setPreviewRows([]);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async () => {
    if (!selectedFile) return;

    try {
      const result = await importMutation.mutateAsync(selectedFile);
      toast.success(result.message || "Stores imported successfully!");
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.message || "Failed to import stores spreadsheet.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => (!o ? onClose() : undefined)}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-lg bg-primary/10 text-primary">
              <FileSpreadsheet className="size-5" />
            </span>
            <div>
              <DialogTitle className="text-base font-bold text-foreground">
                Import Stores Spreadsheet
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Upload a CSV or Excel file (.xlsx, .xls) to bulk add or update store outlets.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Header Requirements Notice */}


          <div className="flex flex-col gap-1 shrink-0">
            <a
              href="/api/stores/template"
              download="Store_Import_Template.xlsx"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
            >
              <Download className="size-3" />
              Excel Template
            </a>

          </div>
          {/* Upload Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-all ${dragOver
                ? "border-primary bg-primary/5 scale-[0.99]"
                : "border-border hover:border-primary/50 hover:bg-muted/30"
              }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel, text/csv"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  handleFileSelect(e.target.files[0]);
                }
              }}
            />

            <div className="mx-auto grid size-12 place-items-center rounded-full bg-secondary text-foreground">
              <Upload className="size-5 text-primary" />
            </div>

            <p className="mt-3 text-xs font-semibold text-foreground">
              Click to upload or drag & drop spreadsheet
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Supports CSV, Excel (.xlsx, .xls) up to 15MB
            </p>
          </div>

          {/* Selected File Card */}
          {selectedFile && (
            <div className="flex items-center justify-between rounded-xl border border-border bg-card p-3 shadow-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="grid size-8 place-items-center rounded-md bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
                  <FileCheck className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-foreground">
                    {selectedFile.name}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    {formatFileSize(selectedFile.size)}
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedFile(null);
                  setPreviewRows([]);
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
                className="size-7 text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </Button>
            </div>
          )}

          {/* CSV Quick Preview */}
          {previewRows.length > 0 && (
            <div className="rounded-xl border border-border overflow-hidden text-xs">
              <div className="bg-muted/60 px-3 py-2 border-b border-border font-semibold text-[11px] text-muted-foreground flex items-center justify-between">
                <span>File Header Preview</span>
                <span className="text-[10px]">{previewRows.length} sample rows shown</span>
              </div>
              <div className="overflow-x-auto max-h-36">
                <table className="w-full text-left border-collapse text-[11px]">
                  <tbody>
                    {previewRows.map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className={rIdx === 0 ? "bg-muted/40 font-semibold" : "border-t border-border/50"}
                      >
                        {row.slice(0, 8).map((cell, cIdx) => (
                          <td key={cIdx} className="px-2.5 py-1.5 whitespace-nowrap truncate max-w-[140px]">
                            {cell || <span className="text-muted-foreground italic">—</span>}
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

        <DialogFooter className="mt-2 flex flex-row items-center justify-end gap-2 border-t border-border pt-3">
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
            onClick={handleSubmit}
            disabled={!selectedFile || importMutation.isPending}
            className="gap-1.5 font-semibold cursor-pointer"
          >
            {importMutation.isPending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Upload className="size-3.5" />
            )}
            Import Stores
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
