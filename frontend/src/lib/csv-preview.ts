/**
 * Shared client-side CSV/XLSX preview & validation helpers for Admin Import dialogs (Rule 1 & Rule 3).
 */
export const SPREADSHEET_ACCEPT =
  ".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export const VALID_SPREADSHEET_EXTS = [".csv", ".xlsx"] as const;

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

