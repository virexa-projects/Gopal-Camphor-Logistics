import { resolveApiUrl } from "@/lib/config";

/**
 * Extract download filename safely from a Content-Disposition header when present.
 */
function resolveFilenameFromHeader(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const utfMatch = header.match(/filename\*=UTF-8''([^;\n]+)/i);
  if (utfMatch?.[1]) {
    try {
      return decodeURIComponent(utfMatch[1].trim());
    } catch {
      return fallback;
    }
  }
  const plainMatch = header.match(/filename="?([^";\n]+)"?/i);
  return plainMatch?.[1]?.trim() || fallback;
}

/**
 * Download an authenticated spreadsheet/report endpoint as a Blob with structured API error handling.
 * Prevents cross-origin anchor clicks from opening raw JSON auth errors or dropping filenames.
 */
export async function downloadAuthenticatedFile(
  endpoint: string,
  fallbackFilename: string
): Promise<string> {
  const response = await fetch(resolveApiUrl(endpoint), {
    method: "GET",
    credentials: "include",
  });

  if (!response.ok) {
    let message = `Failed to download file (HTTP ${response.status})`;
    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const errJson = await response.json().catch(() => null);
      if (errJson && typeof errJson.message === "string" && errJson.message.trim()) {
        message = errJson.message;
      }
    }
    const err = new Error(message);
    (err as any).status = response.status;
    throw err;
  }

  const blob = await response.blob();
  const filename = resolveFilenameFromHeader(
    response.headers.get("content-disposition"),
    fallbackFilename
  );

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return filename;
}

