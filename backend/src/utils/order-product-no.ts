import { Product } from "../models/product.model.js";

export interface EnrichableOrderLine {
  productId?: string | undefined;
  code?: string | undefined;
  productNo?: string | undefined;
  name?: string | undefined;
}

export interface EnrichableOrder {
  lines?: EnrichableOrderLine[] | undefined;
}

/**
 * Enriches order lines missing `productNo` (for historical orders created before `productNo` was saved)
 * with a single indexed lean lookup on Product (Rule 1, Rule 10).
 */
export async function enrichOrdersWithProductNo<T extends EnrichableOrder>(orders: T[]): Promise<T[]> {
  if (!orders || orders.length === 0) return orders;

  const idSet = new Set<string>();
  const codeSet = new Set<string>();
  const nameSet = new Set<string>();
  let needsLookup = false;

  for (const order of orders) {
    for (const line of order.lines || []) {
      if (line.productNo && line.productNo.trim()) continue;
      needsLookup = true;
      if (line.productId && /^[0-9a-fA-F]{24}$/.test(line.productId)) idSet.add(line.productId);
      if (line.code && line.code.trim()) codeSet.add(line.code.trim());
      if (line.name && line.name.trim()) nameSet.add(line.name.trim());
    }
  }

  if (!needsLookup) return orders;

  const orConditions: Record<string, unknown>[] = [];
  if (idSet.size > 0) orConditions.push({ _id: { $in: Array.from(idSet) } });
  if (codeSet.size > 0) orConditions.push({ code: { $in: Array.from(codeSet) } });
  if (nameSet.size > 0) orConditions.push({ name: { $in: Array.from(nameSet) } });

  if (orConditions.length === 0) return orders;

  const products = await Product.find({ $or: orConditions })
    .select("code productNo name")
    .lean();

  const byId = new Map<string, { code: string; productNo: string }>();
  const byCode = new Map<string, { code: string; productNo: string }>();
  const byName = new Map<string, { code: string; productNo: string }>();

  for (const p of products as Array<{ _id?: unknown; code?: string; productNo?: string; name?: string }>) {
    const info = { code: p.code || "", productNo: p.productNo || "" };
    if (p._id) byId.set(String(p._id), info);
    if (p.code) byCode.set(p.code.trim().toLowerCase(), info);
    if (p.name) byName.set(p.name.trim().toLowerCase(), info);
  }

  return orders.map((order) => {
    if (!order.lines || order.lines.length === 0) return order;
    let changed = false;
    const nextLines = order.lines.map((line) => {
      if (line.productNo && line.productNo.trim()) return line;
      const matched =
        (line.productId ? byId.get(line.productId) : undefined) ||
        (line.code ? byCode.get(line.code.trim().toLowerCase()) : undefined) ||
        (line.name ? byName.get(line.name.trim().toLowerCase()) : undefined);
      if (!matched || (!matched.productNo && !matched.code)) return line;
      changed = true;
      return {
        ...line,
        code: line.code || matched.code,
        productNo: line.productNo || matched.productNo,
      };
    });
    return changed ? { ...order, lines: nextLines } : order;
  });
}

