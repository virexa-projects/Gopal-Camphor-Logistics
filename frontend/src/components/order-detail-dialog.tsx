import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, Clock, Minus, Pencil, Plus, Send, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatExpenseDate } from "@/lib/expenses";
import { orderTotals, type Order } from "@/lib/orders";
import { formatRupees, useWorkspaceData } from "@/lib/workspace-data";
import { buildWhatsappUrlFromOrder } from "@/lib/order-whatsapp";
import { OrderStatusBadge } from "@/components/order-status-badge";

interface OrderDetailDialogProps {
  order: Order;
  canEdit: boolean;
  onClose: () => void;
}

/**
 * Slide-over drawer and mobile sheet for viewing/editing order details.
 */
export function OrderDetailDialog({ order, canEdit, onClose }: OrderDetailDialogProps) {
  const { updateOrder, deleteOrder, stores } = useWorkspaceData();
  const matchedStore = stores.find((s) => s.id === order.storeId || s.name === order.storeName);
  const [editing, setEditing] = useState(false);
  const [lines, setLines] = useState(order.lines);
  const [remark, setRemark] = useState(order.remark ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const draft: Order = { ...order, lines: editing ? lines.filter((l) => l.quantity > 0) : order.lines };
  const t = orderTotals(draft);

  const setQty = (id: string, q: number) =>
    setLines((cur) =>
      cur.map((l) => (l.productId === id ? { ...l, quantity: Math.max(0, Math.floor(q) || 0) } : l))
    );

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
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-2xl border-t border-border bg-background outline-none lg:inset-y-0 lg:left-auto lg:right-0 lg:max-h-none lg:w-[460px] lg:rounded-none lg:border-l lg:border-t-0"
        >
          <div className="flex items-start justify-between gap-3 border-b border-border p-5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Dialog.Title className="truncate font-display text-lg font-semibold">
                  {order.storeName}
                </Dialog.Title>
                <OrderStatusBadge status={order.status} rejectionReason={order.rejectionReason} />
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {order.number} · {order.area} · {formatExpenseDate(order.date)},{" "}
                {new Date(order.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
              </p>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close">
                <X />
              </Button>
            </Dialog.Close>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            {order.status === "rejected" && (
              <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-700 dark:text-rose-300">
                <div className="flex items-center gap-1.5 font-semibold">
                  <X className="size-4 shrink-0" /> Order Rejected by Admin
                </div>
                <p className="mt-1.5 rounded-md bg-rose-500/15 p-2 font-medium">
                  {order.rejectionReason || "No specific reason provided."}
                </p>
              </div>
            )}
            {order.status === "approved" && (
              <div className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
                <div className="flex items-center gap-1.5 font-semibold">
                  <Check className="size-4 shrink-0" /> Order Approved by Admin
                </div>
                <p className="mt-0.5 text-[11px] text-emerald-600 dark:text-emerald-400">
                  Confirmed &amp; accepted{order.approvedBy ? ` by ${order.approvedBy}` : ""}.
                </p>
              </div>
            )}
            {(!order.status || order.status === "pending") && (
              <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
                <div className="flex items-center gap-1.5 font-semibold">
                  <Clock className="size-3.5 shrink-0 animate-pulse" /> Pending Admin Approval
                </div>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Order sent to admin. Status will update automatically once reviewed.
                </p>
              </div>
            )}
            {confirmDelete ? (
              <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
                <p className="text-sm font-semibold">Delete order {order.number}?</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  It will be removed from your order history. This cannot be undone.
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Button variant="outline" onClick={() => setConfirmDelete(false)}>
                    Keep
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => {
                      deleteOrder(order.id);
                      onClose();
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">State</dt>
                    <dd className="font-medium">{matchedStore?.state || (order as { state?: string }).state || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">District</dt>
                    <dd className="font-medium">{matchedStore?.district || (order as { district?: string }).district || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">City</dt>
                    <dd className="font-medium">{order.city}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Price list</dt>
                    <dd className="font-medium">{order.agency}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-muted-foreground">Visit location</dt>
                    <dd className="font-medium">{order.visitLocation || "Not captured"}</dd>
                  </div>
                </dl>

                <h3 className="mb-2 mt-5 text-sm font-semibold">Items</h3>
                <ul className="divide-y divide-border rounded-lg border border-border bg-card">
                  {(editing ? lines : order.lines).map((l) => (
                    <li key={l.productId} className="flex items-center gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p
                          className={`truncate text-sm font-medium ${
                            editing && l.quantity === 0 ? "text-muted-foreground line-through" : ""
                          }`}
                        >
                          {l.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatRupees(l.unitPrice)} · {l.unit}
                        </p>
                      </div>
                      {editing ? (
                        <div className="flex shrink-0 items-center rounded-md border border-border">
                          <button
                            type="button"
                            aria-label={`Decrease ${l.name}`}
                            onClick={() => setQty(l.productId, l.quantity - 1)}
                            className="grid size-9 place-items-center text-muted-foreground"
                          >
                            <Minus className="size-3.5" />
                          </button>
                          <input
                            aria-label={`${l.name} quantity`}
                            inputMode="numeric"
                            value={l.quantity}
                            onChange={(e) => setQty(l.productId, Number(e.target.value))}
                            className="w-10 bg-transparent text-center text-sm font-semibold outline-none"
                          />
                          <button
                            type="button"
                            aria-label={`Increase ${l.name}`}
                            onClick={() => setQty(l.productId, l.quantity + 1)}
                            className="grid size-9 place-items-center text-muted-foreground"
                          >
                            <Plus className="size-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="shrink-0 text-xs text-muted-foreground">× {l.quantity}</span>
                      )}
                      <span className="w-20 shrink-0 text-right text-sm font-semibold tabular-nums">
                        {formatRupees(l.unitPrice * l.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 space-y-2 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Subtotal</span>
                    <span>{formatRupees(t.subtotal)}</span>
                  </div>
                  {t.discount > 0 && (
                    <div className="flex justify-between text-success">
                      <span>Coupon {order.couponCode}</span>
                      <span>−{formatRupees(t.discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-muted-foreground">
                    <span>GST</span>
                    <span>{formatRupees(t.gst)}</span>
                  </div>
                  <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
                    <span>Total</span>
                    <span>{formatRupees(t.total)}</span>
                  </div>
                </div>

                <h3 className="mb-2 mt-5 text-sm font-semibold">Remark</h3>
                {editing ? (
                  <Textarea
                    rows={2}
                    maxLength={300}
                    value={remark}
                    onChange={(e) => setRemark(e.target.value)}
                    placeholder="Optional note for the sales team"
                  />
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
                  <Button
                    variant="outline"
                    className="h-12"
                    onClick={() => {
                      setEditing(false);
                      setLines(order.lines);
                      setRemark(order.remark ?? "");
                    }}
                  >
                    Cancel
                  </Button>
                  <Button className="h-12" disabled={!lines.some((l) => l.quantity > 0)} onClick={save}>
                    Save changes
                  </Button>
                </div>
              ) : (
                <div className="flex gap-2">
                  {canEdit && (
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-12 shrink-0"
                      aria-label="Edit order"
                      onClick={() => setEditing(true)}
                    >
                      <Pencil className="size-4" />
                    </Button>
                  )}
                  {canEdit && (
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-12 shrink-0 text-destructive"
                      aria-label="Delete order"
                      onClick={() => setConfirmDelete(true)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                  <Button
                    className="h-12 flex-1 gap-2"
                    onClick={() => {
                      const whatsappUrl = buildWhatsappUrlFromOrder(order, matchedStore);
                      window.open(whatsappUrl, "_blank", "noopener,noreferrer");
                    }}
                  >
                    <Send className="size-4" /> Send again in WhatsApp
                  </Button>
                </div>
              )}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
