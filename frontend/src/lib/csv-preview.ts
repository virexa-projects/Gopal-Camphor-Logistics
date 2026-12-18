/**
 * Shared client-side CSV preview, validation, and download helpers for Admin Import dialogs (Rule 1 & Rule 3).
 */
export const CSV_ACCEPT = ".csv,text/csv,application/csv";

export const VALID_CSV_EXTS = [".csv"] as const;

export function getFileExtension(filename: string): string {
  const idx = filename.lastIndexOf(".");
  return idx >= 0 ? filename.substring(idx).toLowerCase() : "";
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Generates and triggers download of a formatted RFC-4180 CSV template file.
 */
export function downloadCsvTemplate(
  filename: string,
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<string>>,
): void {
  const csvContent = [
    headers.join(","),
    ...rows.map((r) => r.map((c) => `"${c.replaceAll('"', '""')}"`).join(",")),
  ].join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

/**
 * Quote-aware CSV line parser that preserves empty cells (e.g. blank GST Number or Product No).
 */
export function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

/**
 * Reads the first N non-empty rows of a .csv File for immediate UI preview without loading the full sheet.
 */
export function readCsvPreview(file: File, maxRows = 5): Promise<string[][]> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const raw = (e.target?.result as string) || "";
      const text = raw.replace(/^\uFEFF/, "");
      if (!text) {
        resolve([]);
        return;
      }
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(0, maxRows);
      resolve(lines.map((line) => splitCsvLine(line)));
    };
    reader.onerror = () => resolve([]);
    reader.readAsText(file.slice(0, 1024 * 32));
  });
}
