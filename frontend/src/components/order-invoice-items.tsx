import { ProductNoBadge } from "@/components/product-no-badge";
import { computeOrderLineBreakdowns, formatSignedRupees, orderTotals, type Order } from "@/lib/orders";
import { formatRupees } from "@/lib/workspace-data";

/** Legacy demo products that were saved before product codes existed. */
const PRODUCT_CODE_FALLBACKS: Record<string, string> = {
  "Camphor Tablets (Pure Ritual Jar)": "PRD-1001",
  "Pure Bhimseni Camphor Crystals": "PRD-1002",
  "Gopal Premium Camphor Cubes": "PRD-1003",
  "Sandalwood Incense Sticks (Chandan)": "PRD-1004",
  "Rose & Jasmine Agarbatti Combo": "PRD-1005",
  "Traditional Pancha Deepam Pooja Oil": "PRD-1006",
  "Handmade Round Cotton Wicks": "PRD-1007",
  "Long Akhand Jyot Braided Wicks": "PRD-1008",
  "Sambrani Herbal Dhoop Cups": "PRD-1009",
};

export interface CatalogProductRef {
  id?: string | undefined;
  _id?: string | undefined;
  code?: string | undefined;
  productNo?: string | undefined;
  unit?: string | undefined;
  name: string;
}

/** Formats a GST slab rate the way the Tally Excel does: 2.5 → "2.5", 9 → "9". */
const formatSlabRate = (rate: number) => String(Math.round(rate * 100) / 100);

const CELL = "lg:table-cell lg:px-2 lg:py-2.5 lg:align-top";

/**
 * Order items + totals laid out like the downloaded Tally "SALES ORDER" Excel:
 *  - Each line shows its Gross (Qty × Rate), its Discount amount, and Amount is the value AFTER that discount
 *    (e.g. Qty 2 × Rate 60 = 120, Discount ₹20 → Amount 100), matching column O of the sheet.
 *  - Totals list the discounted Subtotal, OUTPUT CGST / SGST per GST slab, Round off and Total.
 * Discounts are therefore already inside each line amount, so no separate discount rows are shown.
 */
export function OrderInvoiceItems({ order: o, catalog }: { order: Order; catalog: CatalogProductRef[] }) {
  const t = orderTotals(o);
  const breakdowns = computeOrderLineBreakdowns(o.lines, {
    camphorDiscount: t.camphorDiscount,
    otherDiscount: t.otherDiscount,
    totalDiscount: t.discount,
  });
  // Same figure as the Excel "subtotal" row: gross subtotal minus all discounts.
  const taxableSubtotal = Math.max(0, Math.round((t.subtotal - t.discount) * 100) / 100);
  const roundPrefix = t.roundOff < 0 ? "Less : " : t.roundOff > 0 ? "Add : " : "";

  return (
    <>
      <div>
        <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          Products ({o.lines.length})
        </h3>
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <table className="w-full text-left text-xs">
            <thead className="hidden border-b border-border bg-muted/40 font-semibold uppercase tracking-wider text-muted-foreground lg:table-header-group">
              <tr>
                <th className="w-10 px-3 py-2.5">Sl</th>
                <th className="px-2 py-2.5">Item Details</th>
                <th className="px-2 py-2.5">Code</th>
                <th className="whitespace-nowrap px-2 py-2.5">Product No</th>
                <th className="px-2 py-2.5">Specification</th>
                <th className="px-2 py-2.5 text-right">Qty</th>
                <th className="px-2 py-2.5 text-right">Rate</th>
                <th className="px-2 py-2.5 text-right">Gross</th>
                <th className="px-2 py-2.5">Per</th>
                <th className="whitespace-nowrap px-2 py-2.5 text-right">Discount</th>
                <th className="px-3 py-2.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="block divide-y divide-border lg:table-row-group">
              {o.lines.map((l, idx) => {
                const matched = catalog.find(
                  (p) =>
                    p.id === l.productId ||
                    p._id === l.productId ||
                    p.name.trim().toLowerCase() === l.name.trim().toLowerCase()
                );
                const code = l.code || matched?.code || PRODUCT_CODE_FALLBACKS[l.name.trim()] || "PRD";
                const productNo = l.productNo || matched?.productNo || "";
                const unit = l.unit || matched?.unit || "pack";
                const specText = (l.specification || "").trim();
                const b = breakdowns[idx];
                // Amount after discount (Excel column O). Falls back to gross if no breakdown.
                const amount = b?.taxableAmount ?? l.unitPrice * l.quantity;
                const discRate = b?.discountRate ?? 0;
                const discAmount = b?.discount ?? 0;
                // Gross line value before discount (Qty × Rate), e.g. 2 × 60 = 120.
                const gross = b?.amount ?? l.unitPrice * l.quantity;

                return (
                  <tr
                    key={l.productId + idx}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2.5 transition-colors hover:bg-muted/30 lg:table-row lg:p-0"
                  >
                    <td className="hidden tabular-nums text-muted-foreground lg:table-cell lg:px-3 lg:py-2.5 lg:align-top">
                      {idx + 1}
                    </td>
                    <td className={`block w-full min-w-0 break-words lg:w-auto ${CELL}`}>
                      <span className="font-medium leading-snug text-foreground">{l.name}</span>
                      {specText && <span className="mt-0.5 block text-[11px] text-primary lg:hidden">{specText}</span>}
                    </td>
                    <td className={`inline-flex items-center ${CELL}`}>
                      <span className="inline-flex items-center rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-bold leading-tight text-foreground">
                        {code}
                      </span>
                    </td>
                    <td className={`inline-flex items-center whitespace-nowrap ${CELL}`}>
                      {productNo ? <ProductNoBadge value={productNo} size="sm" /> : <span className="text-muted-foreground">—</span>}
                    </td>
                    {/* Desktop-only Specification column; on mobile it shows under the item name. */}
                    <td className={`hidden break-words lg:max-w-[180px] ${specText ? "text-foreground/90" : "text-muted-foreground"} ${CELL}`}>
                      {specText || "—"}
                    </td>
                    <td className={`inline-flex items-center whitespace-nowrap font-semibold tabular-nums text-foreground lg:text-right ${CELL}`}>
                      <span className="mr-1 font-normal text-muted-foreground lg:hidden">Qty:</span>
                      {l.quantity} <span className="ml-1 font-normal text-muted-foreground lg:hidden">{unit}</span>
                    </td>
                    <td className={`inline-flex items-center whitespace-nowrap tabular-nums text-muted-foreground lg:text-right ${CELL}`}>
                      <span className="mr-1 lg:hidden">@</span>
                      {formatRupees(l.unitPrice)}
                    </td>
                    <td className={`inline-flex items-center whitespace-nowrap tabular-nums text-foreground/90 lg:text-right ${CELL}`}>
                      <span className="mr-1 text-muted-foreground lg:hidden">=</span>
                      {formatRupees(gross)}
                    </td>
                    <td className={`hidden text-muted-foreground ${CELL}`}>{unit}</td>
                    {/* Discount amount taken off this line (gross − Amount), with its rate below. */}
                    <td className={`inline-flex items-center whitespace-nowrap tabular-nums lg:text-right ${CELL}`}>
                      <span className="mr-1 font-normal text-muted-foreground lg:hidden">Disc:</span>
                      <div className={discAmount > 0 ? "font-medium text-success" : "text-muted-foreground"}>
                        <div>{discAmount > 0 ? `−${formatRupees(discAmount)}` : "₹0.00"}</div>
                        <div className="text-[10px] opacity-80">({discRate}%)</div>
                      </div>
                    </td>
                    <td className="ml-auto inline-flex items-center whitespace-nowrap font-semibold tabular-nums text-foreground lg:ml-0 lg:table-cell lg:px-3 lg:py-2.5 lg:text-right lg:align-top">
                      {formatRupees(amount)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <dl className="space-y-1.5 text-xs">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Subtotal</dt>
          <dd className="font-medium tabular-nums">{formatRupees(taxableSubtotal)}</dd>
        </div>
        {t.gstSlabs.length > 0 ? (
          t.gstSlabs.map((slab) => (
            <div key={slab.gstRate} className="space-y-1.5">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">OUTPUT CGST @ {formatSlabRate(slab.cgstRate)} %</dt>
                <dd className="tabular-nums">{formatRupees(slab.cgstAmount)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">OUTPUT SGST @ {formatSlabRate(slab.sgstRate)} %</dt>
                <dd className="tabular-nums">{formatRupees(slab.sgstAmount)}</dd>
              </div>
            </div>
          ))
        ) : t.cgst + t.sgst > 0 ? (
          <>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">OUTPUT CGST</dt>
              <dd className="tabular-nums">{formatRupees(t.cgst)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">OUTPUT SGST</dt>
              <dd className="tabular-nums">{formatRupees(t.sgst)}</dd>
            </div>
          </>
        ) : null}
        <div className="flex justify-between">
          <dt className="text-muted-foreground">{roundPrefix}Round off</dt>
          <dd className="tabular-nums">{formatSignedRupees(t.roundOff)}</dd>
        </div>
        <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
          <dt>Total</dt>
          <dd className="tabular-nums">{formatRupees(t.total)}</dd>
        </div>
      </dl>
    </>
  );
}
