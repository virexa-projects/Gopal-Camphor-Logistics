import * as Dialog from "@radix-ui/react-dialog";
import {
  Check,
  Clock,
  ExternalLink,
  FileText,
  Fuel,
  Coffee,
  Receipt,
  User,
  Calendar,
  X,
  AlertCircle,
  Tag,
  Pencil,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatExpenseDate } from "@/lib/expenses";
import { formatRupees } from "@/lib/workspace-data";
import type { Expense } from "@/lib/expenses";
import type { ExpenseItem } from "@/lib/expense-api";

export type DetailExpense = (Expense | ExpenseItem) & {
  id: string;
  staffName?: string | undefined;
  rejectionReason?: string | undefined;
  approvedBy?: string | undefined;
  approvedAt?: string | Date | undefined;
  createdAt?: string | Date | undefined;
};

interface ExpenseDetailDrawerProps {
  expense: DetailExpense | null;
  open: boolean;
  onClose: () => void;
  isAdmin?: boolean;
  onApprove?: (id: string) => void;
  onReject?: (expense: DetailExpense) => void;
  onEdit?: (expense: DetailExpense) => void;
  onDelete?: (expense: DetailExpense) => void;
  isMutating?: boolean;
}

const TYPE_CONFIG = {
  Petrol: {
    icon: Fuel,
    label: "Petrol / Fuel",
    color: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  },
  "Tea / food": {
    icon: Coffee,
    label: "Tea & Food",
    color: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  },
  Other: {
    icon: Tag,
    label: "Other Expense",
    color: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
  },
} as const;

/**
 * Reusable Right-side Detail Drawer for Expenses (Rule 1 & Rule 3).
 * Used across both Field Staff (/expenses) and Admin (/admin/expenses).
 */
export function ExpenseDetailDrawer({
  expense: e,
  open,
  onClose,
  isAdmin = false,
  onApprove,
  onReject,
  onEdit,
  onDelete,
  isMutating = false,
}: ExpenseDetailDrawerProps) {
  if (!e || !open) return null;

  const typeMeta = TYPE_CONFIG[e.type as keyof typeof TYPE_CONFIG] || TYPE_CONFIG.Other;
  const TypeIcon = typeMeta.icon;

  const isPending = e.status === "pending" || !e.status;
  const isApproved = e.status === "approved";
  const isRejected = e.status === "rejected";

  const formattedApprovedAt = e.approvedAt
    ? new Date(e.approvedAt).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : null;

  const formattedCreatedAt = e.createdAt
    ? new Date(e.createdAt).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : null;

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-xs transition-opacity duration-200" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col border-l border-border bg-background shadow-2xl outline-none duration-200 animate-in slide-in-from-right"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-border px-6 py-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Dialog.Title className="font-display text-lg font-semibold text-foreground">
                  Expense Details
                </Dialog.Title>
                {isApproved && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    <Check className="size-3" /> Approved
                  </span>
                )}
                {isRejected && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/15 px-2.5 py-0.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                    <X className="size-3" /> Rejected
                  </span>
                )}
                {isPending && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                    <Clock className="size-3" /> Pending Review
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Date: {formatExpenseDate(e.date)}
              </p>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close" className="size-8 text-muted-foreground hover:text-foreground">
                <X className="size-4" />
              </Button>
            </Dialog.Close>
          </div>

          {/* Body */}
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-sm">
            {/* Status Alert Banner */}
            {isApproved && (
              <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-700 dark:text-emerald-300">
                <Check className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <p className="font-semibold">Expense Approved</p>
                  <p className="mt-0.5 text-[11px] text-emerald-600/90 dark:text-emerald-400/90">
                    Accepted{e.approvedBy ? ` by ${e.approvedBy}` : ""}
                    {formattedApprovedAt ? ` on ${formattedApprovedAt}` : ""}
                  </p>
                </div>
              </div>
            )}

            {isRejected && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-700 dark:text-rose-300">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertCircle className="size-4 text-rose-600 dark:text-rose-400" />
                  <span>Expense Rejected</span>
                </div>
                <p className="mt-1.5 font-medium leading-relaxed">
                  Reason: {e.rejectionReason || "No specific reason provided."}
                </p>
              </div>
            )}

            {isPending && (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
                <Clock className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <p className="font-semibold">Pending Admin Audit</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    This claim will be credited once verified by company account administration.
                  </p>
                </div>
              </div>
            )}

            {/* Hero Amount & Category Card */}
            <div className="flex items-center justify-between rounded-xl border border-border bg-card p-4 shadow-2xs">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Claim Amount</p>
                <p className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground">
                  {formatRupees(e.amount)}
                </p>
              </div>
              <span className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${typeMeta.color}`}>
                <TypeIcon className="size-4" />
                {e.type}
              </span>
            </div>

            {/* Detailed Properties */}
            <div className="rounded-xl border border-border bg-card p-4">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Submission Information
              </h3>
              <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-3 gap-y-2.5 text-xs">
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <User className="size-3.5 shrink-0" /> Staff Member
                </dt>
                <dd className="font-semibold text-foreground">
                  {e.staffName || e.staffId}
                </dd>

                {e.staffId && !/^[0-9a-fA-F]{24}$/.test(e.staffId) && e.staffId !== "—" && (
                  <>
                    <dt className="text-muted-foreground">Staff ID</dt>
                    <dd className="font-mono font-semibold text-foreground">
                      {e.staffId}
                    </dd>
                  </>
                )}

                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <Calendar className="size-3.5 shrink-0" /> Expense Date
                </dt>
                <dd className="font-medium text-foreground">
                  {formatExpenseDate(e.date)}
                </dd>

                <dt className="text-muted-foreground">Category</dt>
                <dd className="font-medium text-foreground">{typeMeta.label}</dd>

                {formattedCreatedAt && (
                  <>
                    <dt className="text-muted-foreground">Logged At</dt>
                    <dd className="text-muted-foreground">{formattedCreatedAt}</dd>
                  </>
                )}
              </dl>
            </div>

            {/* Remark / Notes */}
            <div className="rounded-xl border border-border bg-card p-4">
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <FileText className="size-3.5" /> Remark / Description
              </h3>
              {e.remark ? (
                <p className="rounded-md bg-muted/40 p-3 text-xs leading-relaxed text-foreground whitespace-pre-wrap">
                  {e.remark}
                </p>
              ) : (
                <p className="text-xs italic text-muted-foreground">No description entered.</p>
              )}
            </div>

            {/* Bill / Receipt Photo */}
            <div className="rounded-xl border border-border bg-card p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <Receipt className="size-3.5" /> Receipt / Bill Photo
                </h3>
                {e.photo && (
                  <a
                    href={e.photo}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    <span>Full view</span>
                    <ExternalLink className="size-3" />
                  </a>
                )}
              </div>

              {e.photo ? (
                <div className="group relative overflow-hidden rounded-lg border border-border bg-muted/20">
                  <a
                    href={e.photo}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block"
                    title="Click to view full image in new tab"
                  >
                    <img
                      src={e.photo}
                      alt="Bill receipt"
                      className="max-h-72 w-full object-contain transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                  </a>
                </div>
              ) : (
                <div className="flex h-24 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-muted/10 text-xs text-muted-foreground">
                  <Receipt className="mb-1.5 size-6 text-muted-foreground/50" />
                  <span>No bill photo attached to this expense</span>
                </div>
              )}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="border-t border-border bg-muted/20 px-6 py-4">
            {isAdmin ? (
              <div className="flex flex-col sm:flex-row gap-2.5">
                {isPending ? (
                  <>
                    <Button
                      className="h-10 flex-1 gap-1.5 bg-emerald-600 font-semibold text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-700 cursor-pointer"
                      onClick={() => onApprove?.(e.id)}
                      disabled={isMutating}
                    >
                      <Check className="size-4" /> Approve Expense
                    </Button>
                    <Button
                      variant="destructive"
                      className="h-10 flex-1 gap-1.5 font-semibold cursor-pointer"
                      onClick={() => onReject?.(e)}
                      disabled={isMutating}
                    >
                      <X className="size-4" /> Reject Expense
                    </Button>
                  </>
                ) : isApproved ? (
                  <Button
                    variant="outline"
                    className="h-10 w-full gap-1.5 text-xs text-rose-600 hover:bg-rose-500/10 dark:text-rose-400 cursor-pointer"
                    onClick={() => onReject?.(e)}
                    disabled={isMutating}
                  >
                    <X className="size-3.5" /> Reject Instead
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    className="h-10 w-full gap-1.5 text-xs text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-400 cursor-pointer"
                    onClick={() => onApprove?.(e.id)}
                    disabled={isMutating}
                  >
                    <Check className="size-3.5" /> Re-Approve Expense
                  </Button>
                )}
              </div>
            ) : (
              <div className="flex gap-2">
                {isPending && onEdit && (
                  <Button
                    variant="outline"
                    className="h-10 flex-1 gap-1.5 text-xs font-semibold cursor-pointer"
                    onClick={() => onEdit(e)}
                  >
                    <Pencil className="size-3.5" /> Edit Expense
                  </Button>
                )}
                {isPending && onDelete && (
                  <Button
                    variant="destructive"
                    className="h-10 flex-1 gap-1.5 text-xs font-semibold cursor-pointer"
                    onClick={() => onDelete(e)}
                  >
                    <Trash2 className="size-3.5" /> Delete
                  </Button>
                )}
                <Button
                  variant="outline"
                  className="h-10 flex-1 text-xs font-semibold cursor-pointer"
                  onClick={onClose}
                >
                  Close
                </Button>
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
