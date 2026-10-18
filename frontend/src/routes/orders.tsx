import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, ChevronRight, ClipboardList, Minus, Pencil, Plus, Search, Send, SlidersHorizontal, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { OrderDesktopSidebar } from "@/components/order-desktop-sidebar";
import { useRequireStaff } from "@/components/field-session";
import { todayIso } from "@/lib/coupons";
import { formatExpenseDate } from "@/lib/expenses";
import { filterOrders, groupOrdersByDay, orderTotals, orderWhatsappText, type Order } from "@/lib/orders";
import { formatRupees, useWorkspaceData } from "@/lib/workspace-data";

export const Route = createFileRoute("/orders")({
  head: () => ({
    meta: [
      { title: "Order history | Gopal Karpooram field sales" },
      { name: "description", content: "Search and filter the field orders you have sent." },
      { property: "og:title", content: "Order history | Gopal Karpooram field sales" },
      { property: "og:description", content: "Search and filter the field orders you have sent." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: OrdersPage,
});

function isoOffset(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return todayIso(d);
}

const selectClass = "h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-ring";

function OrdersPage() {
  const me = useRequireStaff();
  const { orders } = useWorkspaceData();
  const [query, setQuery] = useState("");
  const [store, setStore] = useState("All");
  const [city, setCity] = useState("All");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  if (!me) return <main className="min-h-screen bg-background" aria-busy="true" />;

  const canEdit = me.permissions.includes("Edit orders");
  const mine = orders.filter((o) => o.staffId === me.id);
  const shown = filterOrders(mine, { query, store, city, from, to });
  const groups = groupOrdersByDay(shown);
  const stores = [...new Set(mine.map((o) => o.storeName))].sort();
  const cities = [...new Set(mine.map((o) => o.city))].sort();
  const today = todayIso();
  const activeFilters = (store !== "All" ? 1 : 0) + (city !== "All" ? 1 : 0) + (from || to ? 1 : 0);
  const anyFilter = activeFilters > 0 || query.trim() !== "";
  const clearFilters = () => { setQuery(""); setStore("All"); setCity("All"); setFrom(""); setTo(""); };
  const shownTotal = shown.reduce((s, o) => s + orderTotals(o).total, 0);
  const openOrder = mine.find((o) => o.id === openId) ?? null;
  const quick = [
    { label: "Today", from: today, to: today },
    { label: "Last 7 days", from: isoOffset(6), to: today },
    { label: "This month", from: `${today.slice(0, 7)}-01`, to: today },
  ];

  const selects = (
    <>
      <div className="lg:w-48">
        <label className="block text-xs text-muted-foreground mb-1">Store</label>
        <Select value={store} onValueChange={(val) => setStore(val)}>
          <SelectTrigger aria-label="Store" className="h-10 w-full bg-background">
            <SelectValue placeholder="All stores" />
          </SelectTrigger>
          <SelectContent className="max-h-60">
            <SelectItem value="All">All stores</SelectItem>
            {stores.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="lg:w-40">
        <label className="block text-xs text-muted-foreground mb-1">City</label>
        <Select value={city} onValueChange={(val) => setCity(val)}>
          <SelectTrigger aria-label="City" className="h-10 w-full bg-background">
            <SelectValue placeholder="All cities" />
          </SelectTrigger>
          <SelectContent className="max-h-60">
            <SelectItem value="All">All cities</SelectItem>
            {cities.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
  const dateFields = (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {quick.map((q) => {
          const on = from === q.from && to === q.to;
          return <button key={q.label} type="button" aria-pressed={on} onClick={() => { setFrom(q.from); setTo(q.to); }} className={`h-8 rounded-full px-3 text-xs font-medium ${on ? "bg-accent text-primary" : "bg-secondary text-muted-foreground hover:text-foreground"}`}>{q.label}</button>;
        })}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-muted-foreground">From<Input type="date" value={from} max={to || today} onChange={(e) => setFrom(e.target.value)} className="mt-1 h-10" /></label>
        <label className="text-xs text-muted-foreground">To<Input type="date" value={to} min={from || undefined} max={today} onChange={(e) => setTo(e.target.value)} className="mt-1 h-10" /></label>
      </div>
    </div>
  );

  return (
    <main className="min-h-screen bg-background text-foreground lg:flex lg:items-start">
      <OrderDesktopSidebar />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur lg:hidden">
          <div className="grid h-14 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 px-2">
            <Link to="/" aria-label="Back to new order" className="grid size-10 place-items-center rounded-full hover:bg-secondary"><ArrowLeft className="size-5" /></Link>
            <div className="min-w-0"><span className="block truncate text-sm font-semibold">Order history</span><span className="block truncate text-[11px] text-muted-foreground">{me.name}</span></div>
          </div>
        </header>
        <header className="sticky top-0 z-30 hidden h-[66px] items-center justify-between gap-4 border-b border-border bg-card/95 px-6 backdrop-blur lg:flex xl:px-8">
          <div className="flex items-center gap-2 text-xs"><span className="text-muted-foreground">Field sales</span><span className="text-muted-foreground">/</span><span className="font-semibold">Order history</span></div>
          <span className="truncate text-xs text-muted-foreground">Signed in as <span className="font-semibold text-foreground">{me.name}</span></span>
        </header>

        <div className="mx-auto max-w-3xl px-4 pb-12 pt-5 lg:max-w-5xl lg:px-6 lg:pt-8 xl:px-8">
          <div className="mb-5 lg:mb-6 lg:border-b lg:border-border lg:pb-6">
            <p className="mb-1.5 text-[10px] font-semibold text-primary">FIELD SALES</p>
            <h1 className="font-display text-2xl font-semibold">Order history</h1>
            <p className="mt-1 text-sm text-muted-foreground">Orders you have sent from this device.</p>
          </div>

          {mine.length > 0 && (
            <div className="sticky top-14 z-20 -mx-4 mb-5 space-y-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur lg:top-[66px] lg:mx-0 lg:px-0">
              <div className="flex gap-2">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search order no., store or product" aria-label="Search orders" className="h-10 bg-background pl-9 pr-9" />
                  {query && <button type="button" aria-label="Clear search" onClick={() => setQuery("")} className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:text-foreground"><X className="size-3.5" /></button>}
                </div>
                <Button variant="outline" className="h-10 shrink-0 gap-2 lg:hidden" onClick={() => setFiltersOpen(true)}>
                  <SlidersHorizontal className="size-4" /> Filters{activeFilters > 0 && <span className="grid size-5 place-items-center rounded-full bg-primary text-[11px] text-primary-foreground">{activeFilters}</span>}
                </Button>
              </div>
              <div className="hidden gap-4 lg:flex lg:flex-wrap lg:items-end">
                {selects}
                <div className="w-[340px]">{dateFields}</div>
              </div>
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-muted-foreground">{shown.length} of {mine.length} orders{anyFilter && <button type="button" onClick={clearFilters} className="ml-3 font-medium text-primary hover:underline">Clear filters</button>}</span>
                <span className="font-semibold">{formatRupees(shownTotal)}</span>
              </div>
            </div>
          )}

          {mine.length === 0 ? (
            <div className="flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-12 text-center">
              <span className="grid size-12 place-items-center rounded-full bg-accent text-primary"><ClipboardList className="size-5" /></span>
              <p className="mt-3 text-sm font-semibold">No orders yet</p>
              <p className="mt-1 text-xs text-muted-foreground">Orders appear here after you tap "Send order in WhatsApp".</p>
              <Button asChild variant="outline" className="mt-4"><Link to="/">Take a new order</Link></Button>
            </div>
          ) : groups.length === 0 ? (
            <div className="flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-12 text-center">
              <span className="grid size-12 place-items-center rounded-full bg-accent text-primary"><Search className="size-5" /></span>
              <p className="mt-3 text-sm font-semibold">No orders match these filters</p>
              <Button variant="outline" className="mt-4" onClick={clearFilters}>Clear filters</Button>
            </div>
          ) : (
            <div className="space-y-6">
              {groups.map((g) => (
                <section key={g.date}>
                  <div className="mb-2 flex items-center justify-between px-1">
                    <h2 className="text-sm font-semibold">{g.date === today ? "Today" : formatExpenseDate(g.date)}</h2>
                    <span className="text-sm font-semibold">{formatRupees(g.items.reduce((s, o) => s + orderTotals(o).total, 0))}</span>
                  </div>
                  <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
                    {g.items.map((o) => {
                      const t = orderTotals(o);
                      return (
                        <li key={o.id}>
                          <button type="button" onClick={() => setOpenId(o.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-secondary/60">
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold">{o.storeName} <span className="font-normal text-muted-foreground">· {o.area}</span></p>
                              <p className="truncate text-xs text-muted-foreground">{o.number} · {t.items} items · {new Date(o.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</p>
                            </div>
                            <span className="shrink-0 text-sm font-semibold tabular-nums">{formatRupees(t.total)}</span>
                            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
          <p className="mt-6 text-center text-[11px] text-muted-foreground lg:text-left">Preview only — orders are saved in this browser.</p>
        </div>
      </div>

      {filtersOpen && (
        <Dialog.Root open onOpenChange={(next) => { if (!next) setFiltersOpen(false); }}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/40" />
            <Dialog.Content aria-describedby={undefined} className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col gap-4 overflow-y-auto rounded-t-2xl border-t border-border bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] outline-none">
              <div className="mx-auto h-1 w-10 rounded-full bg-border" />
              <div className="flex items-center justify-between">
                <Dialog.Title className="font-display text-lg font-semibold">Filters</Dialog.Title>
                <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Close"><X /></Button></Dialog.Close>
              </div>
              <div className="grid grid-cols-2 gap-3">{selects}</div>
              <div><p className="mb-2 text-sm font-medium">Date range</p>{dateFields}</div>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <Button variant="outline" className="h-12" onClick={() => { setStore("All"); setCity("All"); setFrom(""); setTo(""); }}>Clear</Button>
                <Button className="h-12" onClick={() => setFiltersOpen(false)}>Show {shown.length} {shown.length === 1 ? "order" : "orders"}</Button>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}

      {openOrder && <OrderDetail key={openOrder.id} order={openOrder} canEdit={canEdit} onClose={() => setOpenId(null)} />}
    </main>
  );
}

function OrderDetail({ order, canEdit, onClose }: { order: Order; canEdit: boolean; onClose: () => void }) {
  const { updateOrder, deleteOrder, stores } = useWorkspaceData();
  const matchedStore = stores.find((s) => s.id === order.storeId || s.name === order.storeName);
  const [editing, setEditing] = useState(false);
  const [lines, setLines] = useState(order.lines);
  const [remark, setRemark] = useState(order.remark ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const draft: Order = { ...order, lines: editing ? lines.filter((l) => l.quantity > 0) : order.lines };
  const t = orderTotals(draft);
  const setQty = (id: string, q: number) => setLines((cur) => cur.map((l) => (l.productId === id ? { ...l, quantity: Math.max(0, Math.floor(q) || 0) } : l)));

  function save() {
    const kept = lines.filter((l) => l.quantity > 0);
    const { remark: _r, ...rest } = order;
    updateOrder({ ...rest, lines: kept, ...(remark.trim() ? { remark: remark.trim() } : {}) });
    setEditing(false);
  }

  return (
    <Dialog.Root open onOpenChange={(next) => { if (!next) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/40" />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-2xl border-t border-border bg-background outline-none lg:inset-y-0 lg:left-auto lg:right-0 lg:max-h-none lg:w-[460px] lg:rounded-none lg:border-l lg:border-t-0">
          <div className="flex items-start justify-between gap-3 border-b border-border p-5">
            <div className="min-w-0">
              <Dialog.Title className="truncate font-display text-lg font-semibold">{order.storeName} · {order.area}</Dialog.Title>
              <p className="mt-0.5 text-xs text-muted-foreground">{order.number} · {formatExpenseDate(order.date)}, {new Date(order.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</p>
            </div>
            <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Close"><X /></Button></Dialog.Close>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            {confirmDelete ? (
              <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
                <p className="text-sm font-semibold">Delete order {order.number}?</p>
                <p className="mt-1 text-xs text-muted-foreground">It will be removed from your order history. This cannot be undone.</p>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Button variant="outline" onClick={() => setConfirmDelete(false)}>Keep</Button>
                  <Button variant="destructive" onClick={() => { deleteOrder(order.id); onClose(); }}>Delete</Button>
                </div>
              </div>
            ) : (
              <>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div><dt className="text-xs text-muted-foreground">State</dt><dd className="font-medium">{matchedStore?.state || "Tamil Nadu"}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">District</dt><dd className="font-medium">{matchedStore?.district || "State-wide"}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">City</dt><dd className="font-medium">{order.city}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Price list</dt><dd className="font-medium">{order.agency}</dd></div>
                  <div className="col-span-2"><dt className="text-xs text-muted-foreground">Visit location</dt><dd className="font-medium">{order.visitLocation || "Not captured"}</dd></div>
                </dl>
                <h3 className="mb-2 mt-6 text-sm font-semibold">Items</h3>
                <ul className="divide-y divide-border rounded-lg border border-border bg-card">
                  {(editing ? lines : order.lines).map((l) => (
                    <li key={l.productId} className="flex items-center gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className={`truncate text-sm font-medium ${editing && l.quantity === 0 ? "text-muted-foreground line-through" : ""}`}>{l.name}</p>
                        <p className="text-xs text-muted-foreground">{formatRupees(l.unitPrice)} · {l.unit}</p>
                      </div>
                      {editing ? (
                        <div className="flex shrink-0 items-center rounded-md border border-border">
                          <button type="button" aria-label={`Decrease ${l.name}`} onClick={() => setQty(l.productId, l.quantity - 1)} className="grid size-9 place-items-center text-muted-foreground"><Minus className="size-3.5" /></button>
                          <input aria-label={`${l.name} quantity`} inputMode="numeric" value={l.quantity} onChange={(e) => setQty(l.productId, Number(e.target.value))} className="w-10 bg-transparent text-center text-sm font-semibold outline-none" />
                          <button type="button" aria-label={`Increase ${l.name}`} onClick={() => setQty(l.productId, l.quantity + 1)} className="grid size-9 place-items-center text-muted-foreground"><Plus className="size-3.5" /></button>
                        </div>
                      ) : (
                        <span className="shrink-0 text-xs text-muted-foreground">× {l.quantity}</span>
                      )}
                      <span className="w-20 shrink-0 text-right text-sm font-semibold tabular-nums">{formatRupees(l.unitPrice * l.quantity)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 space-y-2 text-sm">
                  <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>{formatRupees(t.subtotal)}</span></div>
                  {t.discount > 0 && <div className="flex justify-between text-success"><span>Coupon {order.couponCode}</span><span>−{formatRupees(t.discount)}</span></div>}
                  <div className="flex justify-between text-muted-foreground"><span>GST</span><span>{formatRupees(t.gst)}</span></div>
                  <div className="flex justify-between border-t border-border pt-2 text-base font-semibold"><span>Total</span><span>{formatRupees(t.total)}</span></div>
                </div>
                <h3 className="mb-2 mt-6 text-sm font-semibold">Remark</h3>
                {editing ? (
                  <Textarea rows={2} maxLength={300} value={remark} onChange={(e) => setRemark(e.target.value)} placeholder="Optional note for the sales team" />
                ) : (
                  <p className="text-sm text-muted-foreground">{order.remark || "No remark"}</p>
                )}
              </>
            )}
          </div>

          {!confirmDelete && (
            <div className="border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {editing ? (
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" className="h-12" onClick={() => { setEditing(false); setLines(order.lines); setRemark(order.remark ?? ""); }}>Cancel</Button>
                  <Button className="h-12" disabled={!lines.some((l) => l.quantity > 0)} onClick={save}>Save changes</Button>
                </div>
              ) : (
                <div className="flex gap-2">
                  {canEdit && <Button variant="outline" size="icon" className="size-12 shrink-0" aria-label="Edit order" onClick={() => setEditing(true)}><Pencil className="size-4" /></Button>}
                  {canEdit && <Button variant="outline" size="icon" className="size-12 shrink-0 text-destructive" aria-label="Delete order" onClick={() => setConfirmDelete(true)}><Trash2 className="size-4" /></Button>}
                  <Button className="h-12 flex-1 gap-2" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(orderWhatsappText(order))}`, "_blank", "noopener,noreferrer")}><Send className="size-4" /> Send again in WhatsApp</Button>
                </div>
              )}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
