import * as Dialog from "@radix-ui/react-dialog";
import { ExternalLink, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatExpenseDate } from "@/lib/expenses";
import { formatRupees } from "@/lib/workspace-data";
import type { ExpenseItem } from "@/lib/expense-api";

export const REJECTION_REASONS = [
  "Invalid / unclear receipt",
  "Amount mismatch with bill",
  "Duplicate submission",
  "Personal expense / not approved",
  "Outside territory limit",
] as const;

interface BillPreviewModalProps {
  viewPhoto: (ExpenseItem & { id: string }) | null;
  onClose: () => void;
}

/**
 * Modal to inspect high-resolution bill receipts in detail (Rule 1 & Rule 3).
 */
export function BillPreviewModal({ viewPhoto, onClose }: BillPreviewModalProps) {
  if (!viewPhoto) return null;

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-1/2 z-50 flex max-h-[92vh] w-[min(600px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border bg-card p-0 shadow-2xl outline-none animate-in fade-in zoom-in-95 duration-200"
        >
          {/* Modal Header */}
          <div className="flex items-center justify-between border-b border-border bg-muted/40 px-5 py-3.5">
            <div className="min-w-0">
              <Dialog.Title className="truncate font-display text-base font-semibold text-foreground">
                {viewPhoto.type} Receipt · {formatRupees(viewPhoto.amount)}
              </Dialog.Title>
              <p className="truncate text-xs text-muted-foreground">
                Logged by <span className="font-medium text-foreground">{viewPhoto.staffName}</span> on {formatExpenseDate(viewPhoto.date)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={viewPhoto.photo}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
              >
                <ExternalLink className="size-3.5" /> Full view
              </a>
              <Dialog.Close asChild>
                <Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-foreground" aria-label="Close">
                  <X className="size-4" />
                </Button>
              </Dialog.Close>
            </div>
          </div>

          {/* Modal Image Body */}
          <div className="flex flex-1 items-center justify-center overflow-auto bg-black/5 p-4 dark:bg-black/40">
            <img
              src={viewPhoto.photo}
              alt="Bill full preview"
              className="max-h-[62vh] w-auto max-w-full rounded-md border border-border/50 object-contain shadow-sm"
            />
          </div>

          {/* Modal Footer */}
          <div className="flex items-center justify-between border-t border-border bg-card px-5 py-3 text-xs">
            <div className="min-w-0 flex-1 truncate pr-3">
              {viewPhoto.remark ? (
                <p className="truncate text-muted-foreground">
                  <span className="font-semibold text-foreground">Remark: </span>
                  {viewPhoto.remark}
                </p>
              ) : (
                <span className="text-muted-foreground">No additional remarks</span>
              )}
            </div>
            <Dialog.Close asChild>
              <Button variant="outline" size="sm" className="h-8 text-xs">Close</Button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

interface RejectionReasonModalProps {
  rejectingExpense: (ExpenseItem & { id: string }) | null;
  rejectionReason: string;
  setRejectionReason: (val: string) => void;
  onConfirm: () => void;
  onClose: () => void;
  isPending: boolean;
}

/**
 * Modal to record explicit rejection reason with quick presets (Rule 1 & Rule 3).
 */
export function RejectionReasonModal({
  rejectingExpense,
  rejectionReason,
  setRejectionReason,
  onConfirm,
  onClose,
  isPending,
}: RejectionReasonModalProps) {
  if (!rejectingExpense) return null;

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
                  Reject Expense
                </Dialog.Title>
                <p className="text-xs text-muted-foreground">
                  {rejectingExpense.staffName} · {formatRupees(rejectingExpense.amount)} ({rejectingExpense.type})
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
                {REJECTION_REASONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRejectionReason(r)}
                    className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${
                      rejectionReason === r
                        ? "border-rose-500 bg-rose-500/15 font-medium text-rose-600 dark:text-rose-400"
                        : "border-border bg-secondary/60 text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="rejection-reason-input" className="text-xs font-semibold text-foreground">
                Rejection reason note (notified to staff):
              </label>
              <Textarea
                id="rejection-reason-input"
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Enter reason for rejecting this expense (e.g. receipt photo unreadable, duplicate entry)..."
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
