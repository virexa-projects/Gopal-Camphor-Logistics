import { ALL_AGENCIES, ALL_DISTRICTS, priceDistrict, type RegionalPrice } from "@/lib/workspace-data";

/** One editable line in the per-product prices panel. */
export type PriceRow = {
  key: string;
  id?: string;
  state: string;
  district: string;
  agency: string;
  amount: string;
  gstRate: string;
};

export function rowsFromPrices(prices: RegionalPrice[]): PriceRow[] {
  return prices.map((price) => ({
    key: price.id,
    id: price.id,
    state: price.state,
    district: priceDistrict(price),
    agency: price.agency,
    amount: String(price.amount),
    gstRate: String(price.gstRate),
  }));
}

const norm = (value: string, fallback: string) => (value.trim() || fallback).toLowerCase();
const comboKey = (row: PriceRow) =>
  `${norm(row.state, "")}|${norm(row.district, "")}|${norm(row.agency, "")}`;

/** Returns keys of rows that duplicate another row's state/district/agency, and rows missing state, district, agency or price. */
export function validatePriceRows(rows: PriceRow[]) {
  const seen = new Map<string, string[]>();
  for (const row of rows) {
    if (!row.state.trim() || !row.district.trim() || !row.agency.trim()) continue;
    const k = comboKey(row);
    seen.set(k, [...(seen.get(k) ?? []), row.key]);
  }
  const duplicates = new Set<string>();
  for (const keys of seen.values()) if (keys.length > 1) keys.forEach((key) => duplicates.add(key));
  const incomplete = new Set(
    rows
      .filter(
        (row) =>
          !row.state.trim() ||
          !row.district.trim() ||
          !row.agency.trim() ||
          row.amount.trim() === "" ||
          Number(row.amount) < 0 ||
          Number.isNaN(Number(row.amount)),
      )
      .map((row) => row.key),
  );
  return { duplicates, incomplete, valid: duplicates.size === 0 && incomplete.size === 0 };
}

/** Works out which prices to add, update and delete for one product. */
export function diffPriceRows(productId: string, original: RegionalPrice[], rows: PriceRow[]) {
  const toPrice = (row: PriceRow) => ({
    productId,
    state: row.state.trim(),
    district: row.district.trim(),
    agency: row.agency.trim(),
    amount: Number(row.amount),
    gstRate: Number(row.gstRate),
  });
  const keptIds = new Set(rows.flatMap((row) => (row.id ? [row.id] : [])));
  const added = rows.filter((row) => !row.id).map(toPrice);
  const updated = rows.flatMap((row) => {
    if (!row.id) return [];
    const before = original.find((price) => price.id === row.id);
    const next = { ...toPrice(row), id: row.id };
    if (
      before &&
      before.state === next.state &&
      priceDistrict(before) === next.district &&
      before.agency === next.agency &&
      before.amount === next.amount &&
      before.gstRate === next.gstRate
    ) return [];
    return [next];
  });
  const deleted = original.filter((price) => !keptIds.has(price.id)).map((price) => price.id);
  return { added, updated, deleted };
}
