import * as Dialog from "@radix-ui/react-dialog";
import { Download, ExternalLink, MapPin, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resolveApiUrl } from "@/lib/config";
import { formatOrderDate, isStoreVisitOrder, orderTotals, type Order } from "@/lib/orders";
import { formatRupees, useWorkspaceData } from "@/lib/workspace-data";
import { useProductsQuery } from "@/hooks/useProducts";
import { useStoresQuery } from "@/hooks/useStores";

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

import { ProductNoBadge } from "@/components/product-no-badge";

interface CatalogProductRef {
  id?: string | undefined;
  _id?: string | undefined;
  code?: string | undefined;
  productNo?: string | undefined;
  unit?: string | undefined;
  name: string;
}

/**
 * Slide-over inspection drawer for an admin order with live store & catalog metadata,
 * verified GPS coordinates, and Excel export (Rules 1, 3 & 4).
 */
export function OrderPanel({
  order: o,
  onClose,
}: {
  order: Order;
  onClose: () => void;
}) {
  const { stores: localStores, products: localProducts } = useWorkspaceData();
  const { data: dbProductsRes } = useProductsQuery({ limit: 1000 });
  const { data: dbStoresRes } = useStoresQuery({ limit: 1000 });

  const allCatalog: CatalogProductRef[] =
    dbProductsRes?.data && dbProductsRes.data.length > 0 ? dbProductsRes.data : localProducts;
  const allStores =
    dbStoresRes?.data && dbStoresRes.data.length > 0 ? dbStoresRes.data : localStores;

  const matchedStore = allStores.find(
    (s) => s.id === o.storeId || s.name.trim().toLowerCase() === o.storeName.trim().toLowerCase()
  );

  const t = orderTotals(o);
  const isVisit = isStoreVisitOrder(o);
  const googleMapsUrl =
    o.mapsUrl ||
    (o.latitude && o.longitude ? `https://www.google.com/maps?q=${o.latitude},${o.longitude}` : null);
  const tokenQuery = o.shareToken ? `?token=${encodeURIComponent(o.shareToken)}` : "";

  return (
    <Dialog.Root open onOpenChange={(next) => { if (!next) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/40" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-2xl flex-col border-l border-border bg-background outline-none shadow-2xl"
        >
          <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-4 sm:px-6">
            <div className="min-w-0">
              <Dialog.Title className="font-display text-lg font-semibold">
                {isVisit ? `Store Visit ${o.number}` : `Order ${o.number}`}
              </Dialog.Title>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {formatOrderDate(o.date)} ·{" "}
                {new Date(o.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
              </p>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close">
                <X />
              </Button>
            </Dialog.Close>
          </div>

          <div className="flex-1 space-y-6 overflow-y-auto px-4 py-5 text-sm sm:px-6">
            <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-4 gap-y-2">
              <dt className="text-muted-foreground">Store</dt>
              <dd className="font-medium">{o.storeName}</dd>
              <dt className="text-muted-foreground">State</dt>
              <dd>{matchedStore?.state || o.state || "—"}</dd>
              <dt className="text-muted-foreground">District</dt>
              <dd>{matchedStore?.district || o.district || "—"}</dd>
              <dt className="text-muted-foreground">City</dt>
              <dd>{o.city}</dd>
              <dt className="text-muted-foreground">Address</dt>
              <dd>{o.area}</dd>
              <dt className="text-muted-foreground">Agency</dt>
              <dd>{o.agency}</dd>
              <dt className="text-muted-foreground">Taken by</dt>
              <dd>{o.staffName}</dd>
              <dt className="text-muted-foreground">Visit location</dt>
              <dd className="break-words">
                {googleMapsUrl ? (
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-flex items-center gap-1.5 font-medium text-foreground transition-colors hover:text-primary hover:underline"
                    title="Click to view in Google Maps"
                  >
                    <span>{o.visitLocation || "Open in Google Maps"}</span>
                    <ExternalLink className="size-3 shrink-0 text-muted-foreground group-hover:text-primary" />
                  </a>
                ) : (
                  <span>{o.visitLocation || "Not captured"}</span>
                )}
              </dd>
              <dt className="text-muted-foreground">Lat / Long</dt>
              <dd>
                {o.latitude && o.longitude ? (
                  <a
                    href={googleMapsUrl || `https://www.google.com/maps?q=${o.latitude},${o.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-flex flex-wrap items-center gap-1.5 rounded-md border border-primary/25 bg-primary/5 px-2.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/10"
                    title="Click to view location in Google Maps"
                  >
                    <MapPin className="size-3.5 shrink-0 text-primary transition-transform group-hover:scale-110" />
                    <span className="font-mono font-semibold">
                      {o.latitude.toFixed(6)}, {o.longitude.toFixed(6)}
                    </span>
                    {o.accuracy ? (
                      <span className="text-[11px] text-muted-foreground">(±{Math.round(o.accuracy)}m)</span>
                    ) : null}
                    <ExternalLink className="size-3 shrink-0 opacity-70 group-hover:opacity-100" />
                  </a>
                ) : googleMapsUrl ? (
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                    title="Click to view in Google Maps"
                  >
                    <MapPin className="size-3.5 shrink-0 text-primary" />
                    <span>View on Google Maps</span>
                    <ExternalLink className="size-3 shrink-0" />
                  </a>
                ) : (
                  <span className="text-xs text-muted-foreground">Not recorded</span>
                )}
              </dd>
            </dl>

            {isVisit ? (
              <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-primary">
                  Store Visited — No Order Taken
                </p>
                <p className="text-sm text-foreground break-words">
                  {o.remark || "Store visited"}
                </p>
              </div>
            ) : (
              <>
                <div>
                  <div className="mb-2.5 flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                      Products ({o.lines.length})
                    </h3>
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-border bg-card">
                    <table className="w-full min-w-[600px] text-left text-xs">
                      <thead className="border-b border-border bg-muted/40 font-semibold uppercase tracking-wider text-muted-foreground">
                        <tr>
                          <th className="px-3.5 py-2.5">Item Details</th>
                          <th className="px-2.5 py-2.5">Code</th>
                          <th className="px-2.5 py-2.5">Product No</th>
                          <th className="px-2.5 py-2.5">Unit</th>
                          <th className="px-2.5 py-2.5 text-right">Qty</th>
                          <th className="px-2.5 py-2.5 text-right">Rate</th>
                          <th className="px-2.5 py-2.5 text-right">GST</th>
                          <th className="px-3.5 py-2.5 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {o.lines.map((l, idx) => {
                          const matchedProd = allCatalog.find(
                            (p) =>
                              p.id === l.productId ||
                              p._id === l.productId ||
                              p.name.trim().toLowerCase() === l.name.trim().toLowerCase()
                          );
                          const code = l.code || matchedProd?.code || PRODUCT_CODE_FALLBACKS[l.name.trim()] || "PRD";
                          const productNo = l.productNo || matchedProd?.productNo || "";
                          const unit = l.unit || matchedProd?.unit || "pack";
                          const lineAmt = l.unitPrice * l.quantity;
                          return (
                            <tr key={l.productId + idx} className="transition-colors hover:bg-muted/30">
                              <td className="px-3.5 py-2.5 align-middle">
                                <span className="font-medium leading-snug text-foreground">{l.name}</span>
                                {l.specification?.trim() && (
                                  <p className="mt-0.5 text-[11px] text-primary break-words">
                                    Spec: {l.specification.trim()}
                                  </p>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-2.5 py-2.5 align-middle">
                                <span className="inline-flex items-center rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-foreground">
                                  {code}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-2.5 py-2.5 align-middle">
                                {productNo ? (
                                  <ProductNoBadge value={productNo} size="sm" />
                                ) : (
                                  <span className="text-muted-foreground">—</span>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-2.5 py-2.5 align-middle text-muted-foreground">
                                {unit}
                              </td>
                              <td className="px-2.5 py-2.5 text-right align-middle font-semibold tabular-nums text-foreground">
                                {l.quantity}
                              </td>
                              <td className="whitespace-nowrap px-2.5 py-2.5 text-right align-middle tabular-nums text-muted-foreground">
                                {formatRupees(l.unitPrice)}
                              </td>
                              <td className="whitespace-nowrap px-2.5 py-2.5 text-right align-middle tabular-nums text-muted-foreground">
                                {l.gstRate}%
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-2.5 text-right align-middle font-semibold tabular-nums text-foreground">
                                {formatRupees(lineAmt)}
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
                    <dd className="font-medium tabular-nums">{formatRupees(t.subtotal)}</dd>
                  </div>
                  <div className="flex justify-between font-medium text-success">
                    <dt>Camphor discount{matchedStore?.camphorDiscount ? ` (${matchedStore.camphorDiscount}%)` : ""}</dt>
                    <dd className="tabular-nums">
                      {t.camphorDiscount > 0 ? `−${formatRupees(t.camphorDiscount)}` : "₹0.00"}
                    </dd>
                  </div>
                  <div className="flex justify-between font-medium text-success">
                    <dt>Other product discount{matchedStore?.otherDiscount ? ` (${matchedStore.otherDiscount}%)` : ""}</dt>
                    <dd className="tabular-nums">
                      {t.otherDiscount > 0 ? `−${formatRupees(t.otherDiscount)}` : "₹0.00"}
                    </dd>
                  </div>
                  <div className="flex justify-between font-medium text-success">
                    <dt>Coupon discount{o.couponCode ? ` (${o.couponCode})` : ""}</dt>
                    <dd className="tabular-nums">
                      {t.couponDiscount > 0
                        ? `−${formatRupees(t.couponDiscount)}`
                        : o.couponCode && t.discount > 0 && !t.camphorDiscount && !t.otherDiscount
                        ? `−${formatRupees(t.discount)}`
                        : "₹0.00"}
                    </dd>
                  </div>
                  {t.discount > 0 && (
                    <div className="flex justify-between border-t border-dashed border-border/70 pt-1.5">
                      <dt className="text-muted-foreground">Taxable subtotal</dt>
                      <dd className="font-medium tabular-nums">
                        {formatRupees(Math.max(0, t.subtotal - t.discount))}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">GST</dt>
                    <dd className="tabular-nums">{formatRupees(t.gst)}</dd>
                  </div>
                  <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
                    <dt>Order total</dt>
                    <dd className="tabular-nums">{formatRupees(t.total)}</dd>
                  </div>
                </dl>

                {o.remark && (
                  <div>
                    <h3 className="mb-1 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                      Remark
                    </h3>
                    <p>{o.remark}</p>
                  </div>
                )}
              </>
            )}
          </div>

          {!isVisit && (
            <div className="flex flex-col gap-3 border-t border-border px-4 py-4 sm:flex-row sm:px-6">
              <a
                href={resolveApiUrl(`/api/orders/${o.number}/excel${tokenQuery}`)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                <Download className="size-3.5" /> Download Excel (.xlsx) <ExternalLink className="size-3" />
              </a>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

