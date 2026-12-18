/**
 * Builds MongoDB $or conditions for product search, supporting flexible matching of
 * `productNo` and `code` even when dots or spaces differ (e.g. "NO.10", "no 10", "no10", "1.H").
 */
export function buildProductSearchConditions(search: string): Record<string, unknown>[] {
  const trimmed = search.trim();
  const sanitized = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const baseRegex = new RegExp(sanitized, "i");

  const conditions: Record<string, unknown>[] = [
    { name: baseRegex },
    { code: baseRegex },
    { productNo: baseRegex },
    { category: baseRegex },
    { description: baseRegex },
  ];

  const compact = trimmed.replace(/[\s.]+/g, "");
  if (compact.length > 0 && compact.length <= 24) {
    // Allow optional whitespace or dots between characters so "NO10" / "no 10" matches "NO. 10"
    const flexiblePattern = compact
      .split("")
      .map((ch) => ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("[\\s.]*");
    const flexRegex = new RegExp(flexiblePattern, "i");
    conditions.push({ productNo: flexRegex }, { code: flexRegex });
  }

  return conditions;
}

