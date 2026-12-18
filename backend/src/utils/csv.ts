/**
 * Shared CSV formatting and safety utilities (Rule 1 & Rule 8).
 */

export function stripUtf8Bom(buffer: Buffer): Buffer {
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return buffer.subarray(3);
  }
  return buffer;
}

/**
 * Escapes a CSV cell using RFC-4180 quoting while neutralizing formula injection.
 */
export function escapeCsvCell(raw: string | number | null | undefined): string {
  const value = raw === undefined || raw === null ? "" : String(raw);
  const neutralized = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function formatCsvDocument(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<string | number | null | undefined>>,
): string {
  const headerLine = headers.map((h) => escapeCsvCell(h)).join(",");
  const dataLines = rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(","));
  return [headerLine, ...dataLines].join("\r\n");
}

