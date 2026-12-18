/**
 * Normalizes product codes and numbers for search comparisons so dots, spaces, and separators
 * do not block matches (e.g., "no.10", "NO 10", and "no10" all match "NO. 10").
 */
export function normalizeProductToken(value: string): string {
  return value.trim().toLowerCase().replace(/[\s.\-_/]+/g, "");
}

export interface SearchableProductFields {
  name?: string | undefined;
  code?: string | undefined;
  productNo?: string | undefined;
  description?: string | undefined;
  category?: string | undefined;
}

/**
 * Matches a catalog product against a search query across name, item code, product number,
 * category, and description with separator-tolerant matching for codes and product numbers.
 */
export function matchesProductSearch(product: SearchableProductFields, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  const name = (product.name || "").toLowerCase();
  const code = (product.code || "").toLowerCase();
  const productNo = (product.productNo || "").toLowerCase();
  const desc = (product.description || "").toLowerCase();
  const cat = (product.category || "").toLowerCase();

  if (
    name.includes(q) ||
    code.includes(q) ||
    productNo.includes(q) ||
    desc.includes(q) ||
    cat.includes(q)
  ) {
    return true;
  }

  const compactQuery = normalizeProductToken(q);
  if (!compactQuery) return false;

  return (
    normalizeProductToken(product.productNo || "").includes(compactQuery) ||
    normalizeProductToken(product.code || "").includes(compactQuery)
  );
}

/**
 * Ranks matching products so exact productNo/code matches (such as typing "10" or "NO.10" for "NO. 10")
 * appear at the top ahead of partial substring matches.
 */
export function rankProductSearchMatch(product: SearchableProductFields, rawQuery: string): number {
  const compactQuery = normalizeProductToken(rawQuery);
  if (!compactQuery) return 99;

  const compactNo = normalizeProductToken(product.productNo || "");
  const compactCode = normalizeProductToken(product.code || "");
  const numericPrefixed = compactQuery.startsWith("no") ? compactQuery : `no${compactQuery}`;

  if (compactNo === compactQuery || compactNo === numericPrefixed || compactCode === compactQuery) {
    return 0;
  }
  if (
    compactNo.startsWith(compactQuery) ||
    compactNo.startsWith(numericPrefixed) ||
    compactCode.startsWith(compactQuery)
  ) {
    return 1;
  }
  if (compactNo.includes(compactQuery) || compactCode.includes(compactQuery)) {
    return 2;
  }
  return 3;
}
