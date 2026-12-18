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
import {
  CSV_ACCEPT,
  VALID_CSV_EXTS,
  formatFileSize,
  getFileExtension,
  readCsvPreview,
} from "@/lib/csv-preview";
import { toast } from "sonner";

export interface CsvImportDialogProps {
  open: boolean;
  onClose: () => void;
  kicker: string;
  title: string;
  templateHint: string;
  submitLabel: string;
  isPending: boolean;
  previewRowsLimit?: number;
  onDownloadTemplate: () => void;
  onImport: (file: File) => Promise<void>;
}

/**
 * Reusable CSV-only Admin Bulk Import Dialog (Rule 1, Rule 3, Rule 4, Rule 6).
 */
export function CsvImportDialog({
  open,
  onClose,
  kicker,
  title,
  templateHint,
  submitLabel,
  isPending,
  previewRowsLimit = 5,
  onDownloadTemplate,
  onImport,
}: CsvImportDialogProps) {
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [dragOver, setDragOver] = React.useState(false);
  const [previewRows, setPreviewRows] = React.useState<string[][]>([]);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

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
    if (!VALID_CSV_EXTS.includes(ext as (typeof VALID_CSV_EXTS)[number])) {
      toast.error("Please upload a .csv file.");
      return;
    }

    setSelectedFile(file);
    const parsed = await readCsvPreview(file, previewRowsLimit);
    setPreviewRows(parsed);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      void handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async () => {
    if (!selectedFile) return;
    await onImport(selectedFile);
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && !isPending && onClose()}>
      <DialogContent className="w-[calc(100vw-1.5rem)] sm:w-full sm:max-w-xl max-h-[90vh] overflow-y-auto overflow-x-hidden p-4 sm:p-6">
        <DialogHeader className="min-w-0 pr-6 text-left">
          <div className="flex items-center gap-2 text-primary mb-1">
            <FileSpreadsheet className="size-5 shrink-0" />
            <span className="text-xs font-bold uppercase tracking-wider truncate">{kicker}</span>
          </div>
          <DialogTitle className="text-base sm:text-lg font-semibold break-words">{title}</DialogTitle>
          <DialogDescription className="sr-only">
            Upload a CSV file using the template headers.
          </DialogDescription>
        </DialogHeader>

        <div className="min-w-0 w-full space-y-4 py-2">
          {/* Download sample CSV template banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-border/80 bg-muted/40 p-3 text-xs min-w-0">
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <Download className="size-4 text-primary shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-foreground">Need standard column headers?</p>
                <p className="text-muted-foreground text-[11px] break-words">{templateHint}</p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onDownloadTemplate}
              className="h-8 gap-1.5 text-xs shrink-0 self-start sm:self-auto cursor-pointer"
            >
              <Download className="size-3.5" /> Template (.csv)
            </Button>
          </div>

          {/* CSV Drag & Drop Zone */}
          <div
            onDrop={handleDrop}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onClick={() => fileInputRef.current?.click()}
            className={`relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-all cursor-pointer ${dragOver
                ? "border-primary bg-primary/5"
                : selectedFile
                  ? "border-primary/50 bg-primary/5"
                  : "border-border hover:border-primary/50 hover:bg-muted/30"
              }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={CSV_ACCEPT}
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  void handleFileSelect(e.target.files[0]);
                }
              }}
            />

            {selectedFile ? (
              <div className="flex flex-col items-center gap-2 w-full min-w-0">
                <div className="flex size-12 items-center justify-center rounded-full bg-primary/15 text-primary shrink-0">
                  <FileCheck className="size-6" />
                </div>
                <div className="w-full min-w-0 px-2">
                  <p className="text-sm font-semibold text-foreground truncate" title={selectedFile.name}>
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
                    Click to browse or drag &amp; drop CSV file
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Supports Comma-Separated (.csv) up to 15MB
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Live CSV Preview Table */}
          {selectedFile && previewRows.length > 0 && (
            <div className="min-w-0 w-full rounded-lg border border-border bg-card p-3">
              <div className="flex items-center justify-between gap-2 mb-2 min-w-0">
                <span className="text-xs font-semibold text-foreground truncate">File Preview (First Rows)</span>
                <span className="text-[11px] text-muted-foreground shrink-0">Showing parsed sample</span>
              </div>
              <div className="w-full max-w-full overflow-x-auto text-[11px]">
                <table className="w-max min-w-full border-collapse text-left">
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
            disabled={isPending}
            className="cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!selectedFile || isPending}
            onClick={handleSubmit}
            className="gap-2 cursor-pointer shadow-xs"
          >
            {isPending ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                Importing...
              </>
            ) : (
              <>
                <Upload className="size-3.5" />
                {submitLabel}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
