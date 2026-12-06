import { useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, ClipboardList, Download, ExternalLink, FileText, MapPin, X } from "lucide-react";
import { CELL, MONEY, PAGE_SIZE, ROW_CLASS, ROW_INTERACTIVE, TableEmpty, TableFilter, TableHead, TablePager, TableScroll, TableSearch, TableShell, TableSummary, TableToolbar } from "@/components/admin-table";
import { Button } from "@/components/ui/button";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { filterOrders, formatOrderDate, orderTotals, type Order } from "@/lib/orders";
import { formatRupees, useWorkspaceData } from "@/lib/workspace-data";
import { useOrdersQuery } from "@/hooks/useOrders";
import { useProductsQuery } from "@/hooks/useProducts";
import { downloadOrdersCsv } from "@/lib/order-export";
import { resolveApiUrl } from "@/lib/config";

/** View-only list of all orders sent by field staff, with CSV download. */
export function AdminOrders() {
  const { orders: localOrders } = useWorkspaceData();
  const ordersQuery = useOrdersQuery({ limit: 200 });

  const [query, setQuery] = useState("");
  const [staffId, setStaffId] = useState("All");
  const [city, setCity] = useState("All");
  const [store, setStore] = useState("All");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(0);
  const [viewingId, setViewingId] = useState<string | null>(null);

  // Merge live database orders from backend with realtime WebSocket updates (Rule 7 & Rule 10)
  const orders: Order[] = useMemo(() => {
    if (ordersQuery.isSuccess && Array.isArray(ordersQuery.data?.data)) {
      return ordersQuery.data.data.map((o) => ({
        id: o.id || (o as any)._id || o.orderNumber,
        number: o.orderNumber,
        shareToken: o.shareToken,
        staffId: o.staffId,
        staffName: o.staffName,
        createdAt: (o as any).createdAt || o.date,
        date: o.date,
        storeId: o.storeId,
        storeName: o.storeName,
        area: o.area || "",
        city: o.city,
        agency: o.agency,
        status: (o as any).status || "pending",
        approvedBy: (o as any).approvedBy,
        approvedAt: (o as any).approvedAt,
        rejectionReason: (o as any).rejectionReason,
        visitLocation: (o as any).visitLocation,
        latitude: (o as any).latitude,
        longitude: (o as any).longitude,
        accuracy: (o as any).accuracy,
        mapsUrl: (o as any).mapsUrl,
        lines: o.lines.map((l) => ({
          productId: l.productId,
          name: l.name,
          unit: l.unit,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
          gstRate: l.gstRate,
        })),
        couponCode: (o as any).couponCode,
        couponTitle: (o as any).couponTitle,
        discount: o.discount || 0,
        camphorDiscount: (o as any).camphorDiscount || 0,
        otherDiscount: (o as any).otherDiscount || 0,
        couponDiscount: (o as any).couponDiscount || 0,
        remark: (o as any).remark,
      }));
    }
    return ordersQuery.isError ? localOrders : [];
  }, [ordersQuery.isSuccess, ordersQuery.isError, ordersQuery.data?.data, localOrders]);

  const viewing = useMemo(
    () => (viewingId ? orders.find((o) => o.id === viewingId || o.number === viewingId) ?? null : null),
    [orders, viewingId]
  );

  const staffOptions = useMemo(() => [...new Map(orders.map((o) => [o.staffId, o.staffName])).entries()].sort((a, b) => a[1].localeCompare(b[1])), [orders]);
  const cities = useMemo(() => [...new Set(orders.map((o) => o.city))].sort(), [orders]);
  const stores = useMemo(() => [...new Set(orders.map((o) => o.storeName))].sort(), [orders]);

  const rows = useMemo(() => {
    const filtered = filterOrders(orders, { query, staffId, city, store, from, to });
    return filtered.sort((a, b) => {
      // Strict LIFO: Newest orders always at the top!
      // 1. Primary: Most recent timestamp first
      const dateA = new Date(a.createdAt || a.date).getTime() || 0;
      const dateB = new Date(b.createdAt || b.date).getTime() || 0;
      if (dateB !== dateA) {
        return dateB - dateA;
      }
      // 2. Secondary / tie-breaker: Highest order number first (e.g. GK-0013 before GK-0012)
      const numA = parseInt(a.number.replace(/\D/g, ""), 10) || 0;
      const numB = parseInt(b.number.replace(/\D/g, ""), 10) || 0;
      return numB - numA;
    });
  }, [orders, query, staffId, city, store, from, to]);
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visible = rows.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);
  const reset = (fn: () => void) => { fn(); setPage(0); };
  const sum = rows.reduce((s, o) => s + orderTotals(o).total, 0);
  const anyFilter = query || staffId !== "All" || city !== "All" || store !== "All" || from || to;

  function clearAll() {
    setQuery("");
    setStaffId("All");
    setCity("All");
    setStore("All");
    setFrom("");
    setTo("");
    setPage(0);
  }

  const COLS = "0.9fr 0.9fr 0.9fr minmax(0,1.4fr) 0.8fr 0.5fr 0.9fr 0.9fr";
  return (
    <section aria-label="Orders">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-1.5 flex items-center gap-2">
            <p className="app-kicker">FIELD OPERATIONS</p>
          </div>
          <h1 className="app-page-title">Orders</h1>
          <p className="app-subtitle mt-1 max-w-2xl">
            Realtime orders sent by field sales staff with GPS proof &amp; invoice tracking.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            className="h-9 px-3.5 text-xs font-semibold gap-2 rounded-lg cursor-pointer"
            onClick={() => downloadOrdersCsv(rows, `orders-${from || "all"}-to-${to || "all"}.csv`)}
          >
            <Download className="size-4" /> Export CSV
          </Button>
        </div>
      </div>

      <TableShell>
        <TableToolbar>
          <TableSearch label="Search orders" placeholder="Order no., store, staff, product" value={query} onChange={(v) => reset(() => setQuery(v))} />
          <TableFilter label="Staff" value={staffId} onChange={(v) => reset(() => setStaffId(v))}>
            <option value="All">All staff</option>
            {staffOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </TableFilter>
          <TableFilter label="City" value={city} onChange={(v) => reset(() => setCity(v))}>
            <option value="All">All cities</option>
            {cities.map((c) => <option key={c} value={c}>{c}</option>)}
          </TableFilter>
          <TableFilter label="Store" value={store} onChange={(v) => reset(() => setStore(v))}>
            <option value="All">All stores</option>
            {stores.map((s) => <option key={s} value={s}>{s}</option>)}
          </TableFilter>
          <DateRangePicker
            from={from}
            to={to}
            onChange={(newFrom, newTo) => {
              reset(() => {
                setFrom(newFrom);
                setTo(newTo);
              });
            }}
          />
          {anyFilter && <button type="button" onClick={clearAll} className="text-sm font-medium text-primary hover:underline cursor-pointer">Clear</button>}
        </TableToolbar>
        <TableSummary shown={rows.length} total={orders.length} noun="orders" totalValue={formatRupees(sum)} />
        <TableScroll>
          <TableHead cols={COLS} minWidth="960px">
            <span>Order no.</span>
            <span>Date</span>
            <span>Staff</span>
            <span>Store</span>
            <span>City</span>
            <span className="text-right">Items</span>
            <span className="text-right">Total</span>
            <span className="text-right">Action</span>
          </TableHead>
          {ordersQuery.isLoading && !orders.length ? (
            <div className="py-12 text-center text-xs text-muted-foreground">Loading orders...</div>
          ) : ordersQuery.isError && !orders.length ? (
            <TableEmpty icon={ClipboardList} title="Unable to load orders" hint="Check your connection or sign-in session and refresh." />
          ) : visible.length === 0 ? (
            <TableEmpty icon={ClipboardList} title={orders.length ? "No orders match these filters" : "No orders yet"} hint="Orders sent by marketing staff appear here." />
          ) : visible.map((o) => {
            const t = orderTotals(o);
            return (
              <div
                key={o.id}
                role="row"
                tabIndex={0}
                onClick={() => setViewingId(o.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setViewingId(o.id);
                  }
                }}
                className={`${ROW_CLASS} ${ROW_INTERACTIVE} cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary/40`}
                style={{ gridTemplateColumns: COLS, minWidth: "960px" }}
              >
                {/* Brand Primary Color styled order number matching user request & screenshot */}
                <span className="truncate text-sm font-semibold text-primary">{o.number}</span>
                <span className={CELL}>{formatOrderDate(o.date)}</span>
                <span className={CELL}>{o.staffName}</span>
                <span className="min-w-0"><span className="block truncate text-sm font-medium text-foreground">{o.storeName}</span><span className="block truncate text-xs text-muted-foreground">{o.area}</span></span>
                <span className={CELL}>{o.city}</span>
                <span className={`${CELL} text-right tabular-nums`}>{t.items}</span>
                <span className={MONEY}>{formatRupees(t.total)}</span>
                <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 px-2.5 text-xs text-primary hover:bg-primary/10 cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      setViewingId(o.id);
                    }}
                  >
                    View details
                  </Button>
                </div>
              </div>
            );
          })}
        </TableScroll>
        <TablePager page={safePage} pageCount={pageCount} onPage={setPage} total={rows.length} pageSize={PAGE_SIZE} />
      </TableShell>
      {viewing && (
        <OrderPanel
          order={viewing}
          onClose={() => setViewingId(null)}
        />
      )}
    </section>
  );
}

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

function OrderPanel({
  order: o,
  onClose,
}: {
  order: Order;
  onClose: () => void;
}) {
  const { stores, products } = useWorkspaceData();
  const { data: dbRes } = useProductsQuery({ limit: 100 });
  const dbProducts = dbRes?.data;
  const allCatalog = dbProducts && dbProducts.length > 0 ? dbProducts : products;
  const matchedStore = stores.find((s) => s.id === o.storeId || s.name === o.storeName);
  const t = orderTotals(o);
  const googleMapsUrl = o.mapsUrl || (o.latitude && o.longitude ? `https://www.google.com/maps?q=${o.latitude},${o.longitude}` : null);
  return (
    <Dialog.Root open onOpenChange={(next) => { if (!next) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/40" />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 right-0 z-50 flex w-full max-w-2xl flex-col border-l border-border bg-background outline-none shadow-2xl">
          <div className="flex items-start justify-between gap-3 border-b border-border px-6 py-4">
            <div className="min-w-0">
              <Dialog.Title className="font-display text-lg font-semibold">Order {o.number}</Dialog.Title>
              <p className="mt-0.5 text-xs text-muted-foreground">{formatOrderDate(o.date)} · {new Date(o.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</p>
            </div>
            <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Close"><X /></Button></Dialog.Close>
          </div>
          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5 text-sm">
            <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-4 gap-y-2">
              <dt className="text-muted-foreground">Store</dt><dd className="font-medium">{o.storeName}</dd>
              <dt className="text-muted-foreground">State</dt><dd>{matchedStore?.state || (o as { state?: string }).state || "—"}</dd>
              <dt className="text-muted-foreground">District</dt><dd>{matchedStore?.district || (o as { district?: string }).district || "—"}</dd>
              <dt className="text-muted-foreground">City</dt><dd>{o.city}</dd>
              <dt className="text-muted-foreground">Address</dt><dd>{o.area}</dd>
              <dt className="text-muted-foreground">Agency</dt><dd>{o.agency}</dd>
              <dt className="text-muted-foreground">Taken by</dt><dd>{o.staffName}</dd>
              <dt className="text-muted-foreground">Visit location</dt>
              <dd className="break-words">
                {googleMapsUrl ? (
                  <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer" className="group inline-flex items-center gap-1.5 font-medium text-foreground hover:text-primary hover:underline transition-colors" title="Click to view in Google Maps">
                    <span>{o.visitLocation || "Open in Google Maps"}</span>
                    <ExternalLink className="size-3 text-muted-foreground shrink-0 group-hover:text-primary" />
                  </a>
                ) : (<span>{o.visitLocation || "Not captured"}</span>)}
              </dd>
              <dt className="text-muted-foreground">Lat / Long</dt>
              <dd>
                {o.latitude && o.longitude ? (
                  <a href={googleMapsUrl || `https://www.google.com/maps?q=${o.latitude},${o.longitude}`} target="_blank" rel="noopener noreferrer" className="group inline-flex flex-wrap items-center gap-1.5 rounded-md border border-primary/25 bg-primary/5 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/10 transition-colors" title="Click to view location in Google Maps">
                    <MapPin className="size-3.5 shrink-0 text-primary transition-transform group-hover:scale-110" />
                    <span className="font-mono font-semibold">{o.latitude.toFixed(6)}, {o.longitude.toFixed(6)}</span>
                    {o.accuracy ? <span className="text-[11px] text-muted-foreground">(±{Math.round(o.accuracy)}m)</span> : null}
                    <ExternalLink className="size-3 shrink-0 opacity-70 group-hover:opacity-100" />
                  </a>
                ) : googleMapsUrl ? (
                  <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer" className="group inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline" title="Click to view in Google Maps">
                    <MapPin className="size-3.5 shrink-0 text-primary" />
                    <span>View on Google Maps</span>
                    <ExternalLink className="size-3 shrink-0" />
                  </a>
                ) : (<span className="text-xs text-muted-foreground">Not recorded</span>)}
              </dd>
            </dl>
            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Products ({o.lines.length})</h3>
              </div>
              <div className="overflow-x-auto rounded-lg border border-border bg-card">
                <table className="w-full min-w-[560px] text-left text-xs">
                  <thead className="border-b border-border bg-muted/40 font-semibold uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="px-3.5 py-2.5">Item Details</th>
                      <th className="px-2.5 py-2.5">Code</th>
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
                        (p: any) => p.id === l.productId || p._id === l.productId || p.name.trim().toLowerCase() === l.name.trim().toLowerCase()
                      );
                      const code = l.code || matchedProd?.code || PRODUCT_CODE_FALLBACKS[l.name.trim()] || "PRD";
                      const unit = l.unit || matchedProd?.unit || "pack";
                      const lineAmt = l.unitPrice * l.quantity;
                      return (
                        <tr key={l.productId + idx} className="hover:bg-muted/30 transition-colors">
                          <td className="px-3.5 py-2.5 align-middle">
                            <span className="font-medium text-foreground leading-snug">{l.name}</span>
                          </td>
                          <td className="px-2.5 py-2.5 align-middle whitespace-nowrap">
                            <span className="inline-flex items-center rounded border border-border bg-muted/80 px-2 py-0.5 font-mono text-[11px] font-semibold text-primary">
                              {code}
                            </span>
                          </td>
                          <td className="px-2.5 py-2.5 align-middle text-muted-foreground whitespace-nowrap">
                            {unit}
                          </td>
                          <td className="px-2.5 py-2.5 align-middle text-right font-semibold tabular-nums text-foreground">
                            {l.quantity}
                          </td>
                          <td className="px-2.5 py-2.5 align-middle text-right tabular-nums text-muted-foreground whitespace-nowrap">
                            {formatRupees(l.unitPrice)}
                          </td>
                          <td className="px-2.5 py-2.5 align-middle text-right tabular-nums text-muted-foreground whitespace-nowrap">
                            {l.gstRate}%
                          </td>
                          <td className="px-3.5 py-2.5 align-middle text-right font-semibold tabular-nums text-foreground whitespace-nowrap">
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
              <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd className="tabular-nums font-medium">{formatRupees(t.subtotal)}</dd></div>
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-medium">
                <dt>Camphor discount{matchedStore?.camphorDiscount ? ` (${matchedStore.camphorDiscount}%)` : ""}</dt>
                <dd className="tabular-nums">{o.camphorDiscount && o.camphorDiscount > 0 ? `−${formatRupees(o.camphorDiscount)}` : "₹0.00"}</dd>
              </div>
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-medium">
                <dt>Other product discount{matchedStore?.otherDiscount ? ` (${matchedStore.otherDiscount}%)` : ""}</dt>
                <dd className="tabular-nums">{o.otherDiscount && o.otherDiscount > 0 ? `−${formatRupees(o.otherDiscount)}` : "₹0.00"}</dd>
              </div>
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-medium">
                <dt>Coupon discount{o.couponCode ? ` (${o.couponCode})` : ""}</dt>
                <dd className="tabular-nums">{t.couponDiscount > 0 ? `−${formatRupees(t.couponDiscount)}` : (o.couponCode && t.discount > 0 && !o.camphorDiscount && !o.otherDiscount ? `−${formatRupees(t.discount)}` : "₹0.00")}</dd>
              </div>
              <div className="flex justify-between"><dt className="text-muted-foreground">GST</dt><dd className="tabular-nums">{formatRupees(t.gst)}</dd></div>
              <div className="flex justify-between border-t border-border pt-2 text-base font-semibold"><dt>Order total</dt><dd className="tabular-nums">{formatRupees(t.total)}</dd></div>
            </dl>
            {o.remark && <div><h3 className="mb-1 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Remark</h3><p>{o.remark}</p></div>}
          </div>
          <div className="border-t border-border px-6 py-4 flex flex-col sm:flex-row gap-3">
            <a
              href={resolveApiUrl(`/api/orders/${o.number}/excel${o.shareToken ? `?token=${encodeURIComponent(o.shareToken)}` : ""}`)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
            >
              <Download className="size-3.5" /> Download Excel (.xlsx) <ExternalLink className="size-3" />
            </a>
            <a
              href={resolveApiUrl(`/api/orders/${o.number}/invoice${o.shareToken ? `?token=${encodeURIComponent(o.shareToken)}` : ""}`)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
            >
              <FileText className="size-3.5" /> View Tax Invoice <ExternalLink className="size-3" />
            </a>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
