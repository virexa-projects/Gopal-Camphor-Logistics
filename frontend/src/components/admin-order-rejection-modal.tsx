import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Order } from "@/lib/orders";
import { formatRupees } from "@/lib/workspace-data";
import { orderTotals } from "@/lib/orders";

export const ORDER_REJECTION_PRESETS = [
  "Out of stock / Product unavailable",
  "Credit limit exceeded / Overdue payment",
  "Duplicate order entry",
  "Pricing tier or agency mismatch",
  "Store address / Location unverified",
  "Store requested cancellation",
] as const;

interface AdminOrderRejectionModalProps {
  order: Order | null;
  rejectionReason: string;
  setRejectionReason: (val: string) => void;
  onConfirm: () => void;
  onClose: () => void;
  isPending: boolean;
}

/**
 * Rejection reason modal for Admin Sales Orders (Rule 1 & Rule 3).
 * Captures explicit reason and notifies field marketing staff in real-time.
 */
export function AdminOrderRejectionModal({
  order,
  rejectionReason,
  setRejectionReason,
  onConfirm,
  onClose,
  isPending,
}: AdminOrderRejectionModalProps) {
  if (!order) return null;
  const t = orderTotals(order);

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-1/2 z-50 flex max-h-[92vh] w-[min(520px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border bg-card p-0 shadow-2xl outline-none animate-in fade-in zoom-in-95 duration-200"
        >
          <div className="flex items-center justify-between border-b border-border bg-rose-500/10 px-5 py-4">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-full bg-rose-500/20 text-rose-600 dark:text-rose-400">
                <X className="size-5" />
              </span>
              <div>
                <Dialog.Title className="font-display text-base font-semibold text-foreground">
                  Reject Order {order.number}
                </Dialog.Title>
                <p className="text-xs text-muted-foreground">
                  {order.storeName} · {order.staffName} · {formatRupees(t.total)}
                </p>
              </div>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-foreground" aria-label="Close">
                <X className="size-4" />
              </Button>
            </Dialog.Close>
          </div>

          <div className="space-y-4 p-5">
            <div>
              <p className="text-xs font-semibold text-foreground">
                Quick reason presets:
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {ORDER_REJECTION_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRejectionReason(preset)}
                    className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${
                      rejectionReason === preset
                        ? "border-rose-500 bg-rose-500/15 font-medium text-rose-600 dark:text-rose-400"
                        : "border-border bg-secondary/60 text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="order-rejection-reason-input" className="text-xs font-semibold text-foreground">
                Rejection reason note (instantly notified to marketing staff):
              </label>
              <Textarea
                id="order-rejection-reason-input"
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Enter specific reason for rejecting this order..."
                className="mt-1.5 text-sm"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border bg-muted/30 px-5 py-3">
            <Dialog.Close asChild>
              <Button variant="outline" size="sm" className="h-9 text-xs">
                Cancel
              </Button>
            </Dialog.Close>
            <Button
              size="sm"
              variant="destructive"
              className="h-9 gap-1.5 text-xs font-semibold"
              onClick={onConfirm}
              disabled={isPending}
            >
              <X className="size-4" />
              {isPending ? "Rejecting..." : "Confirm Rejection"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
