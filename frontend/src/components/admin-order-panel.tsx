import * as Dialog from "@radix-ui/react-dialog";
import { Download, ExternalLink, MapPin, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resolveApiUrl } from "@/lib/config";
import { formatOrderDate, isStoreVisitOrder, type Order } from "@/lib/orders";
import { useWorkspaceData } from "@/lib/workspace-data";
import { OrderInvoiceItems, type CatalogProductRef } from "@/components/order-invoice-items";
import { useProductsQuery } from "@/hooks/useProducts";
import { useStoresQuery } from "@/hooks/useStores";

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
          className="fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-border bg-background outline-none shadow-2xl sm:max-w-3xl lg:max-w-[1000px] xl:max-w-[1240px]"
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
                <OrderInvoiceItems order={o} catalog={allCatalog} />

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

