import { useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ClipboardList, Download, X } from "lucide-react";
import { CELL, MONEY, PAGE_SIZE, ROW_CLASS, ROW_INTERACTIVE, TableEmpty, TableFilter, TableHead, TablePager, TableScroll, TableSearch, TableShell, TableSummary, TableToolbar } from "@/components/admin-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatExpenseDate } from "@/lib/expenses";
import { filterOrders, orderTotals, ordersToCsv, type Order } from "@/lib/orders";
import { formatRupees, useWorkspaceData } from "@/lib/workspace-data";

function isoOffset(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function downloadCsv(list: Order[], filename: string) {
  const blob = new Blob(["\uFEFF" + ordersToCsv(list)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** View-only list of all orders sent by field staff, with CSV download. */
export function AdminOrders() {
  const { orders } = useWorkspaceData();
  const [query, setQuery] = useState("");
  const [staffId, setStaffId] = useState("All");
  const [city, setCity] = useState("All");
  const [store, setStore] = useState("All");
  const [range, setRange] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(0);
  const [viewing, setViewing] = useState<Order | null>(null);

  const today = isoOffset(0);
  const staffOptions = useMemo(() => [...new Map(orders.map((o) => [o.staffId, o.staffName])).entries()].sort((a, b) => a[1].localeCompare(b[1])), [orders]);
  const cities = useMemo(() => [...new Set(orders.map((o) => o.city))].sort(), [orders]);
  const stores = useMemo(() => [...new Set(orders.map((o) => o.storeName))].sort(), [orders]);

  const rows = useMemo(
    () => filterOrders(orders, { query, staffId, city, store, from, to }).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [orders, query, staffId, city, store, from, to],
  );
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visible = rows.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);
  const reset = (fn: () => void) => { fn(); setPage(0); };
  const sum = rows.reduce((s, o) => s + orderTotals(o).total, 0);
  const anyFilter = query || staffId !== "All" || city !== "All" || store !== "All" || from || to;

  function pickRange(v: string) {
    setRange(v);
    if (v === "all") { setFrom(""); setTo(""); }
    if (v === "today") { setFrom(today); setTo(today); }
    if (v === "7") { setFrom(isoOffset(6)); setTo(today); }
    if (v === "month") { setFrom(`${today.slice(0, 7)}-01`); setTo(today); }
    setPage(0);
  }
  function clearAll() { setQuery(""); setStaffId("All"); setCity("All"); setStore("All"); pickRange("all"); }

  const COLS = "0.7fr 0.8fr 1fr minmax(0,1.6fr) 0.8fr 0.5fr 0.9fr";
  return (
    <section aria-label="Orders">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 text-xs font-semibold text-primary">FIELD OPERATIONS</p>
          <h1 className="font-display text-[27px] font-semibold leading-tight md:text-[31px]">Orders</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            Orders sent by marketing staff. View details and download reports.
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
          <Button variant="outline" className="gap-2 sm:ml-auto" disabled={rows.length === 0} onClick={() => downloadCsv(rows, `orders-${today}.csv`)}><Download className="size-4" /> Download CSV</Button>
        </TableToolbar>
        <TableSummary shown={rows.length} total={orders.length} noun="orders" totalValue={formatRupees(sum)} />
        <TableScroll>
          <TableHead cols={COLS} minWidth="900px"><span>Order no.</span><span>Date</span><span>Staff</span><span>Store</span><span>City</span><span className="text-right">Items</span><span className="text-right">Total</span></TableHead>
          {visible.length === 0 ? (
            <TableEmpty icon={ClipboardList} title={orders.length ? "No orders match these filters" : "No orders yet"} hint="Orders sent by marketing staff appear here." />
          ) : visible.map((o) => {
            const t = orderTotals(o);
            return (
              <button key={o.id} type="button" onClick={() => setViewing(o)} className={`${ROW_CLASS} ${ROW_INTERACTIVE}`} style={{ gridTemplateColumns: COLS, minWidth: "900px" }}>
                <span className="truncate text-sm font-semibold text-foreground">{o.number}</span>
                <span className={CELL}>{formatExpenseDate(o.date)}</span>
                <span className={CELL}>{o.staffName}</span>
                <span className="min-w-0"><span className="block truncate text-sm font-medium text-foreground">{o.storeName}</span><span className="block truncate text-xs text-muted-foreground">{o.area}</span></span>
                <span className={CELL}>{o.city}</span>
                <span className={`${CELL} text-right tabular-nums`}>{t.items}</span>
                <span className={MONEY}>{formatRupees(t.total)}</span>
              </button>
            );
          })}
        </TableScroll>
        <TablePager page={safePage} pageCount={pageCount} onPage={setPage} total={rows.length} pageSize={PAGE_SIZE} />
      </TableShell>
      {viewing && <OrderPanel order={viewing} onClose={() => setViewing(null)} />}
    </section>
  );
}

function OrderPanel({ order: o, onClose }: { order: Order; onClose: () => void }) {
  const { stores } = useWorkspaceData();
  const matchedStore = stores.find((s) => s.id === o.storeId || s.name === o.storeName);
  const t = orderTotals(o);
  return (
    <Dialog.Root open onOpenChange={(next) => { if (!next) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/40" />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col border-l border-border bg-background outline-none">
          <div className="flex items-start justify-between gap-3 border-b border-border px-6 py-4">
            <div className="min-w-0">
              <Dialog.Title className="font-display text-lg font-semibold">Order {o.number}</Dialog.Title>
              <p className="text-xs text-muted-foreground">{formatExpenseDate(o.date)} · {new Date(o.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</p>
            </div>
            <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Close"><X /></Button></Dialog.Close>
          </div>
          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5 text-sm">
            <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-4 gap-y-2">
              <dt className="text-muted-foreground">Store</dt><dd className="font-medium">{o.storeName}</dd>
              <dt className="text-muted-foreground">State</dt><dd>{matchedStore?.state || "Tamil Nadu"}</dd>
              <dt className="text-muted-foreground">District</dt><dd>{matchedStore?.district || "State-wide"}</dd>
              <dt className="text-muted-foreground">City</dt><dd>{o.city}</dd>
              <dt className="text-muted-foreground">Address</dt><dd>{o.area}</dd>
              <dt className="text-muted-foreground">Agency</dt><dd>{o.agency}</dd>
              <dt className="text-muted-foreground">Taken by</dt><dd>{o.staffName}</dd>
              <dt className="text-muted-foreground">Visit location</dt><dd>{o.visitLocation || "Not captured"}</dd>
            </dl>
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Products</h3>
              <ul className="divide-y divide-border rounded-lg border border-border">
                {o.lines.map((l) => (
                  <li key={l.productId + l.name} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0"><p className="truncate font-medium">{l.name}</p><p className="text-xs text-muted-foreground">{l.quantity} × {formatRupees(l.unitPrice)} · {l.unit} · GST {l.gstRate}%</p></div>
                    <span className="shrink-0 font-semibold tabular-nums">{formatRupees(l.unitPrice * l.quantity)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <dl className="space-y-1.5">
              <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd className="tabular-nums">{formatRupees(t.subtotal)}</dd></div>
              {o.couponCode && <div className="flex justify-between"><dt className="text-muted-foreground">Coupon {o.couponCode}</dt><dd className="tabular-nums">−{formatRupees(t.discount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-muted-foreground">GST</dt><dd className="tabular-nums">{formatRupees(t.gst)}</dd></div>
              <div className="flex justify-between border-t border-border pt-2 text-base font-semibold"><dt>Order total</dt><dd className="tabular-nums">{formatRupees(t.total)}</dd></div>
            </dl>
            {o.remark && <div><h3 className="mb-1 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Remark</h3><p>{o.remark}</p></div>}
          </div>
          <div className="border-t border-border px-6 py-4">
            <Button className="h-11 w-full gap-2" onClick={() => downloadCsv([o], `order-${o.number}.csv`)}><Download className="size-4" /> Download CSV</Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
