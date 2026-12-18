import { useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Pencil, Send, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { QuantityStepper } from "@/components/quantity-stepper";
import { computeOrderLineBreakdowns, formatOrderDate, formatSignedRupees, isStoreVisitOrder, orderTotals, resolveOrderDiscountRates, type Order } from "@/lib/orders";
import { formatRupees, useWorkspaceData, type Store } from "@/lib/workspace-data";
import { buildWhatsappUrlFromOrder, calculateStoreOrderDiscounts } from "@/lib/order-whatsapp";
import { isCouponEligible } from "@/lib/coupons";
import { roundQty } from "@/lib/quantity";
import { useStoresQuery } from "@/hooks/useStores";
import { useProductsQuery } from "@/hooks/useProducts";
import { useCouponsQuery } from "@/hooks/useCoupons";
import { ProductCodeBadges } from "@/components/product-no-badge";

interface OrderDetailDialogProps {
  order: Order;
  canEdit: boolean;
  onClose: () => void;
}

/**
 * Slide-over drawer and mobile sheet for viewing or editing local workspace order details (Rules 1, 3 & 4).
 */
export function OrderDetailDialog({ order, canEdit, onClose }: OrderDetailDialogProps) {
  const { updateOrder, deleteOrder, stores: localStores, orders: localOrders, products: localProducts } = useWorkspaceData();
  const { data: dbStoresRes } = useStoresQuery({ limit: 1000 });
  const { data: dbProductsRes } = useProductsQuery({ limit: 1000 });
  const { data: dbCouponsRes } = useCouponsQuery({ limit: 100, active: "true" });

  const allStores = dbStoresRes?.data && dbStoresRes.data.length > 0 ? dbStoresRes.data : localStores;
  const allProducts = dbProductsRes?.data && dbProductsRes.data.length > 0 ? dbProductsRes.data : localProducts;

  const matchedStore: Store | undefined = useMemo(() => {
    const raw = allStores.find(
      (s) => s.id === order.storeId || s.name.trim().toLowerCase() === order.storeName.trim().toLowerCase()
    );
    if (!raw) return undefined;
    return {
      id: raw.id,
      name: raw.name,
      code: raw.code,
      state: raw.state,
      district: raw.district,
      city: raw.city,
      area: raw.area,
      address: raw.address || "",
      contactPhone: raw.contactPhone,
      gst: raw.gst,
      type: raw.type,
      status: raw.status,
      camphorDiscount: raw.camphorDiscount,
      otherDiscount: raw.otherDiscount,
      otherProductDiscount: raw.otherProductDiscount,
    };
  }, [allStores, order.storeId, order.storeName]);

  const isLocalWorkspaceOrder = localOrders.some((o) => o.id === order.id);
  const allowLocalEdit = canEdit && isLocalWorkspaceOrder;

  const [editing, setEditing] = useState(false);
  const [lines, setLines] = useState(order.lines);
  const [remark, setRemark] = useState(order.remark ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const draft: Order = useMemo(() => {
    if (!editing) return order;
    const keptLines = lines.filter((l) => l.quantity > 0);
    const editSubtotal =
      Math.round(keptLines.reduce((s, l) => s + l.unitPrice * l.quantity, 0) * 100) / 100;

    const matchedCoupon = order.couponCode
      ? dbCouponsRes?.data?.find((c) => c.code.toUpperCase() === order.couponCode?.toUpperCase()) ?? null
      : null;
    const couponValid = matchedCoupon
      ? isCouponEligible(matchedCoupon, editSubtotal, order.agency)
      : false;

    const recomputed = calculateStoreOrderDiscounts({
      cartDetails: keptLines.map((l) => {
        const prod = allProducts.find(
          (p) => p.id === l.productId || p.name.trim().toLowerCase() === l.name.trim().toLowerCase()
        );
        return {
          lineTotal: l.unitPrice * l.quantity,
          gstRate: l.gstRate,
          product: { category: prod?.category, name: l.name },
        };
      }),
      store: matchedStore,
      subtotal: editSubtotal,
      appliedCoupon: matchedCoupon,
      isCouponValid: couponValid,
    });

    return {
      ...order,
      lines: keptLines,
      camphorDiscount: recomputed.camphorDiscountAmount,
      otherDiscount: recomputed.otherDiscountAmount,
      camphorDiscountRate: recomputed.camphorDiscountRate,
      otherDiscountRate: recomputed.otherDiscountRate,
      couponDiscount: recomputed.couponDiscountAmount,
      discount: recomputed.totalDiscount,
    };
  }, [editing, order, lines, dbCouponsRes?.data, allProducts, matchedStore]);

  const t = orderTotals(draft);
  const { camphorDiscountRate, otherDiscountRate } = resolveOrderDiscountRates(draft, matchedStore);
  const isVisit = isStoreVisitOrder(order);

  const setQty = (id: string, q: number) =>
    setLines((cur) =>
      cur.map((l) => (l.productId === id ? { ...l, quantity: Math.max(0, roundQty(q)) } : l))
    );

  function save() {
    const kept = lines.filter((l) => l.quantity > 0);
    const { remark: _r, ...rest } = draft;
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
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {order.number} · {order.area} · {formatOrderDate(order.date)},{" "}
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
                    <dd className="font-medium">{matchedStore?.state || order.state || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">District</dt>
                    <dd className="font-medium">{matchedStore?.district || order.district || "—"}</dd>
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

                {isVisit ? (
                  <div className="mt-5 rounded-xl border border-primary/25 bg-primary/5 p-4 space-y-1.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-primary">
                      Store Visited — No Order
                    </p>
                    <p className="text-sm text-foreground">{order.remark || "Store visited"}</p>
                  </div>
                ) : (
                  <>
                    <h3 className="mb-2 mt-5 text-sm font-semibold">Items</h3>
                    <ul className="divide-y divide-border rounded-lg border border-border bg-card">
                      {(() => {
                        const activeLines = editing ? lines : order.lines;
                        const breakdowns = computeOrderLineBreakdowns(activeLines, {
                          camphorDiscount: t.camphorDiscount,
                          otherDiscount: t.otherDiscount,
                          totalDiscount: t.discount,
                        });
                        return activeLines.map((l, idx) => {
                          const matchedProd = allProducts.find(
                            (p) =>
                              p.id === l.productId ||
                              (l.code && p.code === l.code) ||
                              p.name.trim().toLowerCase() === l.name.trim().toLowerCase()
                          );
                          const itemCode = l.code || matchedProd?.code;
                          const itemProductNo = l.productNo || matchedProd?.productNo;
                          const b = breakdowns[idx];
                          return (
                            <li key={l.productId} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap">
                              <div className="min-w-0 flex-1">
                                {(itemCode || itemProductNo) && (
                                  <div className="mb-1">
                                    <ProductCodeBadges code={itemCode} productNo={itemProductNo} size="xs" />
                                  </div>
                                )}
                                <p
                                  className={`truncate text-sm font-medium ${
                                    editing && l.quantity === 0 ? "text-muted-foreground line-through" : ""
                                  }`}
                                >
                                  {l.name}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {formatRupees(l.unitPrice)} · {l.unit}
                                  {b && b.discount > 0 ? ` · Disc ${b.discountRate}% (−${formatRupees(b.discount)})` : ""}
                                  {b ? ` · CGST ${b.cgstRate}% (${formatRupees(b.cgstAmount)}) + SGST ${b.sgstRate}% (${formatRupees(b.sgstAmount)})` : ""}
                                </p>
                                {l.specification?.trim() && (
                                  <p className="mt-1 text-xs text-primary break-words">
                                    Spec: {l.specification.trim()}
                                  </p>
                                )}
                              </div>
                              {editing ? (
                                <QuantityStepper
                                  label={l.name}
                                  value={l.quantity}
                                  min={0}
                                  max={99999}
                                  onChange={(next) => setQty(l.productId, next)}
                                />
                              ) : (
                                <span className="shrink-0 text-xs text-muted-foreground">× {l.quantity}</span>
                              )}
                              <span className="w-20 shrink-0 text-right text-sm font-semibold tabular-nums">
                                {formatRupees(l.unitPrice * l.quantity)}
                              </span>
                            </li>
                          );
                        });
                      })()}
                    </ul>

                    <div className="mt-4 space-y-2 text-sm">
                      <div className="flex justify-between text-muted-foreground">
                        <span>Subtotal</span>
                        <span>{formatRupees(t.subtotal)}</span>
                      </div>
                      <div className="flex justify-between font-medium text-success">
                        <span>Camphor discount{camphorDiscountRate > 0 ? ` (${camphorDiscountRate}%)` : ""}</span>
                        <span>{t.camphorDiscount > 0 ? `−${formatRupees(t.camphorDiscount)}` : "₹0.00"}</span>
                      </div>
                      <div className="flex justify-between font-medium text-success">
                        <span>Other product discount{otherDiscountRate > 0 ? ` (${otherDiscountRate}%)` : ""}</span>
                        <span>{t.otherDiscount > 0 ? `−${formatRupees(t.otherDiscount)}` : "₹0.00"}</span>
                      </div>
                      <div className="flex justify-between font-medium text-success">
                        <span>Coupon discount{order.couponCode ? ` (${order.couponCode})` : ""}</span>
                        <span>
                          {t.couponDiscount > 0
                            ? `−${formatRupees(t.couponDiscount)}`
                            : order.couponCode && t.discount > 0 && !t.camphorDiscount && !t.otherDiscount
                            ? `−${formatRupees(t.discount)}`
                            : "₹0.00"}
                        </span>
                      </div>
                      {t.discount > 0 && (
                        <div className="flex justify-between border-t border-dashed border-border/70 pt-1.5 text-muted-foreground">
                          <span>Taxable subtotal</span>
                          <span>{formatRupees(Math.max(0, t.subtotal - t.discount))}</span>
                        </div>
                      )}
                      {t.gstSlabs.length > 0 ? (
                        t.gstSlabs.map((slab) => (
                          <div key={slab.gstRate} className="space-y-2">
                            <div className="flex justify-between text-muted-foreground">
                              <span>
                                {slab.gstRate}% CGST ({slab.cgstRate}%)
                              </span>
                              <span>{formatRupees(slab.cgstAmount)}</span>
                            </div>
                            <div className="flex justify-between text-muted-foreground">
                              <span>
                                {slab.gstRate}% SGST ({slab.sgstRate}%)
                              </span>
                              <span>{formatRupees(slab.sgstAmount)}</span>
                            </div>
                          </div>
                        ))
                      ) : (
                        <>
                          <div className="flex justify-between text-muted-foreground">
                            <span>CGST</span>
                            <span>{formatRupees(t.cgst)}</span>
                          </div>
                          <div className="flex justify-between text-muted-foreground">
                            <span>SGST</span>
                            <span>{formatRupees(t.sgst)}</span>
                          </div>
                        </>
                      )}
                      <div className="flex justify-between text-muted-foreground">
                        <span>Round off</span>
                        <span className="tabular-nums">{formatSignedRupees(t.roundOff)}</span>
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
                  {allowLocalEdit && !isVisit && (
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
                  {allowLocalEdit && !isVisit && (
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
