import { useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, ClipboardList, Download, ExternalLink, FileText, MapPin, X } from "lucide-react";
import { CELL, MONEY, PAGE_SIZE, ROW_CLASS, ROW_INTERACTIVE, TableEmpty, TableFilter, TableHead, TablePager, TableScroll, TableSearch, TableShell, TableSummary, TableToolbar } from "@/components/admin-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatExpenseDate } from "@/lib/expenses";
import { filterOrders, orderTotals, type Order } from "@/lib/orders";
import { formatRupees, useWorkspaceData } from "@/lib/workspace-data";
import { useOrdersQuery, useUpdateOrderStatusMutation } from "@/hooks/useOrders";
import { useProductsQuery } from "@/hooks/useProducts";
import { useRealtimeOrders } from "@/hooks/useRealtimeOrders";
import { OrderStatusBadge } from "@/components/order-status-badge";
import { AdminOrderRejectionModal } from "@/components/admin-order-rejection-modal";
import { downloadOrdersCsv } from "@/lib/order-export";

function isoOffset(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** View-only list of all orders sent by field staff, with CSV download. */
export function AdminOrders() {
  const { orders: localOrders } = useWorkspaceData();
  useRealtimeOrders();
  const ordersQuery = useOrdersQuery({ limit: 1000 });
  const updateStatusMutation = useUpdateOrderStatusMutation();

  const [query, setQuery] = useState("");
  const [staffId, setStaffId] = useState("All");
  const [city, setCity] = useState("All");
  const [store, setStore] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [range, setRange] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(0);
  const [viewing, setViewing] = useState<Order | null>(null);
  const [rejectingOrder, setRejectingOrder] = useState<Order | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  // Merge live database orders from backend with realtime WebSocket updates (Rule 7 & Rule 10)
  const orders: Order[] = useMemo(() => {
    const apiData = ordersQuery.data?.data;
    if (apiData && Array.isArray(apiData) && apiData.length > 0) {
      return apiData.map((o) => ({
        id: o.id || (o as any)._id || o.orderNumber,
        number: o.orderNumber,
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
        remark: (o as any).remark,
      }));
    }
    return localOrders;
  }, [ordersQuery.data?.data, localOrders]);

  const today = isoOffset(0);
  const staffOptions = useMemo(() => [...new Map(orders.map((o) => [o.staffId, o.staffName])).entries()].sort((a, b) => a[1].localeCompare(b[1])), [orders]);
  const cities = useMemo(() => [...new Set(orders.map((o) => o.city))].sort(), [orders]);
  const stores = useMemo(() => [...new Set(orders.map((o) => o.storeName))].sort(), [orders]);

  const rows = useMemo(
    () => filterOrders(orders, { query, staffId, city, store, status: statusFilter, from, to }).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [orders, query, staffId, city, store, statusFilter, from, to],
  );
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visible = rows.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);
  const reset = (fn: () => void) => { fn(); setPage(0); };
  const sum = rows.reduce((s, o) => s + orderTotals(o).total, 0);
  const anyFilter = query || staffId !== "All" || city !== "All" || store !== "All" || statusFilter !== "All" || from || to;

  function pickRange(v: string) {
    setRange(v);
    if (v === "all") { setFrom(""); setTo(""); }
    if (v === "today") { setFrom(today); setTo(today); }
    if (v === "7") { setFrom(isoOffset(6)); setTo(today); }
    if (v === "month") { setFrom(`${today.slice(0, 7)}-01`); setTo(today); }
    setPage(0);
  }
  function clearAll() { setQuery(""); setStaffId("All"); setCity("All"); setStore("All"); setStatusFilter("All"); pickRange("all"); }

  function handleApprove(o: Order) {
    updateStatusMutation.mutate(
      { id: o.id, status: "approved" },
      {
        onSuccess: () => {
          if (viewing?.id === o.id) {
            setViewing((prev) => (prev ? { ...prev, status: "approved" } : null));
          }
        },
      }
    );
  }

  function handleRejectClick(o: Order) {
    setRejectingOrder(o);
    setRejectionReason(o.rejectionReason || "");
  }

  function handleRejectConfirm() {
    if (!rejectingOrder) return;
    const reason = rejectionReason.trim() || "Rejected by admin";
    updateStatusMutation.mutate(
      { id: rejectingOrder.id, status: "rejected", rejectionReason: reason },
      {
        onSuccess: () => {
          if (viewing?.id === rejectingOrder.id) {
            setViewing((prev) => (prev ? { ...prev, status: "rejected", rejectionReason: reason } : null));
          }
          setRejectingOrder(null);
          setRejectionReason("");
        },
      }
    );
  }

  const COLS = "0.75fr 0.75fr 0.85fr minmax(0,1.2fr) 0.65fr 0.4fr 0.7fr 0.8fr 1.35fr";
  return (
    <section aria-label="Orders">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <p className="text-xs font-semibold text-primary">FIELD OPERATIONS</p>
           
          </div>
          <h1 className="font-display text-[27px] font-semibold leading-tight md:text-[31px]">Orders</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            Realtime orders sent by field sales staff with GPS proof &amp; invoice tracking.
          </p>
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
          <TableFilter label="Status" value={statusFilter} onChange={(v) => reset(() => setStatusFilter(v))}>
            <option value="All">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </TableFilter>
          <TableFilter label="Date" value={range} onChange={pickRange}>
            <option value="all">All dates</option>
            <option value="today">Today</option>
            <option value="7">Last 7 days</option>
            <option value="month">This month</option>
            <option value="custom">Custom range</option>
          </TableFilter>
          {range === "custom" && <>
            <Input aria-label="From date" type="date" value={from} max={to || today} onChange={(e) => reset(() => setFrom(e.target.value))} className="h-10 sm:w-40" />
            <Input aria-label="To date" type="date" value={to} min={from || undefined} max={today} onChange={(e) => reset(() => setTo(e.target.value))} className="h-10 sm:w-40" />
          </>}
          {anyFilter && <button type="button" onClick={clearAll} className="text-sm font-medium text-primary hover:underline">Clear</button>}
        </TableToolbar>
        <TableSummary shown={rows.length} total={orders.length} noun="orders" totalValue={formatRupees(sum)} />
        <TableScroll>
          <TableHead cols={COLS} minWidth="1140px">
            <span>Order no.</span>
            <span>Date</span>
            <span>Staff</span>
            <span>Store</span>
            <span>City</span>
            <span className="text-right">Items</span>
            <span className="text-right">Total</span>
            <span className="text-center">Status</span>
            <span className="text-right">Action</span>
          </TableHead>
          {visible.length === 0 ? (
            <TableEmpty icon={ClipboardList} title={orders.length ? "No orders match these filters" : "No orders yet"} hint="Orders sent by marketing staff appear here." />
          ) : visible.map((o) => {
            const t = orderTotals(o);
            return (
              <div
                key={o.id}
                role="row"
                tabIndex={0}
                onClick={() => setViewing(o)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setViewing(o);
                  }
                }}
                className={`${ROW_CLASS} ${ROW_INTERACTIVE} cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary/40`}
                style={{ gridTemplateColumns: COLS, minWidth: "1140px" }}
              >
                {/* Brand Primary Color styled order number matching user request & screenshot */}
                <span className="truncate text-sm font-semibold text-primary">{o.number}</span>
                <span className={CELL}>{formatExpenseDate(o.date)}</span>
                <span className={CELL}>{o.staffName}</span>
                <span className="min-w-0"><span className="block truncate text-sm font-medium text-foreground">{o.storeName}</span><span className="block truncate text-xs text-muted-foreground">{o.area}</span></span>
                <span className={CELL}>{o.city}</span>
                <span className={`${CELL} text-right tabular-nums`}>{t.items}</span>
                <span className={MONEY}>{formatRupees(t.total)}</span>
                <div className="flex items-center justify-center">
                  <OrderStatusBadge status={o.status} rejectionReason={o.rejectionReason} />
                </div>
                {/* Direct 1-Click Admin Update Status Mode */}
                <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                  {(!o.status || o.status === "pending") ? (
                    <>
                      <Button
                        size="sm"
                        className="h-8 gap-1 bg-emerald-600 px-2.5 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-700 cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleApprove(o);
                        }}
                        disabled={updateStatusMutation.isPending}
                        title="Accept & approve order"
                      >
                        <Check className="size-3.5" /> Accept
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        className="h-8 gap-1 px-2.5 text-xs font-semibold cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRejectClick(o);
                        }}
                        disabled={updateStatusMutation.isPending}
                        title="Reject order with reason"
                      >
                        <X className="size-3.5" /> Reject
                      </Button>
                    </>
                  ) : o.status === "approved" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs text-rose-600 hover:bg-rose-500/10 dark:text-rose-400 cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRejectClick(o);
                      }}
                      disabled={updateStatusMutation.isPending}
                    >
                      Reject
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-400 cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleApprove(o);
                      }}
                      disabled={updateStatusMutation.isPending}
                    >
                      Accept
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      setViewing(o);
                    }}
                  >
                    View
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
          onClose={() => setViewing(null)}
          onApprove={handleApprove}
          onReject={handleRejectClick}
          isMutating={updateStatusMutation.isPending}
        />
      )}
      <AdminOrderRejectionModal
        order={rejectingOrder}
        rejectionReason={rejectionReason}
        setRejectionReason={setRejectionReason}
        onConfirm={handleRejectConfirm}
        onClose={() => {
          setRejectingOrder(null);
          setRejectionReason("");
        }}
        isPending={updateStatusMutation.isPending}
      />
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
  onApprove,
  onReject,
  isMutating,
}: {
  order: Order;
  onClose: () => void;
  onApprove: (order: Order) => void;
  onReject: (order: Order) => void;
  isMutating: boolean;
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
              <div className="flex flex-wrap items-center gap-2.5">
                <Dialog.Title className="font-display text-lg font-semibold">Order {o.number}</Dialog.Title>
                <OrderStatusBadge status={o.status} rejectionReason={o.rejectionReason} />
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">{formatExpenseDate(o.date)} · {new Date(o.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</p>
            </div>
            <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Close"><X /></Button></Dialog.Close>
          </div>
          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5 text-sm">
            {o.status === "pending" && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-amber-800 dark:text-amber-200">
                    Review Decision Required
                  </span>
                  <span className="text-[11px] text-amber-700 dark:text-amber-300">Default Status: Pending</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Accept this order to approve dispatch, or reject with a reason to notify marketing staff.
                </p>
                <div className="mt-3 flex gap-2">
                  <Button
                    className="h-9 flex-1 gap-1.5 bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-700 cursor-pointer"
                    onClick={() => onApprove(o)}
                    disabled={isMutating}
                  >
                    <Check className="size-3.5" /> Accept Order
                  </Button>
                  <Button
                    variant="destructive"
                    className="h-9 flex-1 gap-1.5 text-xs font-semibold cursor-pointer"
                    onClick={() => onReject(o)}
                    disabled={isMutating}
                  >
                    <X className="size-3.5" /> Reject Order
                  </Button>
                </div>
              </div>
            )}
            {o.status === "approved" && (
              <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
                <div>
                  <p className="font-semibold flex items-center gap-1.5"><Check className="size-3.5" /> Order Approved</p>
                  <p className="mt-0.5 text-[11px] text-emerald-600 dark:text-emerald-400">
                    Accepted{o.approvedBy ? ` by ${o.approvedBy}` : ""}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                  onClick={() => onReject(o)}
                  disabled={isMutating}
                >
                  Reject Instead
                </Button>
              </div>
            )}
            {o.status === "rejected" && (
              <div className="flex flex-col gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
                <div className="flex items-center justify-between">
                  <p className="font-semibold flex items-center gap-1.5"><X className="size-3.5" /> Order Rejected</p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-400"
                    onClick={() => onApprove(o)}
                    disabled={isMutating}
                  >
                    Accept Order
                  </Button>
                </div>
                <p className="font-medium text-[11px]">
                  Reason: {o.rejectionReason || "Rejected by admin"}
                </p>
              </div>
            )}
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
            <dl className="space-y-1.5">
              <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd className="tabular-nums">{formatRupees(t.subtotal)}</dd></div>
              {o.couponCode && <div className="flex justify-between"><dt className="text-muted-foreground">Coupon {o.couponCode}</dt><dd className="tabular-nums">−{formatRupees(t.discount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-muted-foreground">GST</dt><dd className="tabular-nums">{formatRupees(t.gst)}</dd></div>
              <div className="flex justify-between border-t border-border pt-2 text-base font-semibold"><dt>Order total</dt><dd className="tabular-nums">{formatRupees(t.total)}</dd></div>
            </dl>
            {o.remark && <div><h3 className="mb-1 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Remark</h3><p>{o.remark}</p></div>}
          </div>
          <div className="border-t border-border px-6 py-4 flex flex-col sm:flex-row gap-3">
            <a
              href={`/api/orders/${o.number}/invoice`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              <FileText className="size-3.5" /> View / Print Tax Invoice <ExternalLink className="size-3" />
            </a>
            <Button variant="outline" className="h-10 flex-1 gap-2 text-xs font-semibold cursor-pointer" onClick={() => downloadOrdersCsv([o], `order-${o.number}.csv`)}>
              <Download className="size-3.5" /> Download CSV
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
