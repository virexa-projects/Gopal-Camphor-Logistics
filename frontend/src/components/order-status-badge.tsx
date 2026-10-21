import { Check, Clock, X } from "lucide-react";

interface OrderStatusBadgeProps {
  status?: string | undefined;
  rejectionReason?: string | undefined;
  approvedBy?: string | undefined;
  className?: string;
  showDetails?: boolean;
}

/**
 * Reusable Order Status Badge across Admin table, Field Sales table, mobile lists, and modals (Rule 3 & Rule 4).
 * Supports "pending", "approved", and "rejected" with rejection reason tooltip / caption.
 */
export function OrderStatusBadge({
  status,
  rejectionReason,
  approvedBy,
  className = "",
  showDetails = false,
}: OrderStatusBadgeProps) {
  const s = status || "pending";

  if (s === "approved") {
    return (
      <div className={`inline-flex flex-col items-start ${className}`}>
        <span
          className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400"
          title={approvedBy ? `Approved by ${approvedBy}` : "Order approved by admin"}
        >
          <Check className="size-3" /> Approved
        </span>
        {showDetails && approvedBy && (
          <span className="mt-0.5 text-[10px] text-muted-foreground">
            by {approvedBy}
          </span>
        )}
      </div>
    );
  }

  if (s === "rejected") {
    return (
      <div className={`inline-flex flex-col items-start ${className}`}>
        <span
          className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400"
          title={rejectionReason ? `Reason: ${rejectionReason}` : "Rejected by admin"}
        >
          <X className="size-3" /> Rejected
        </span>
        {rejectionReason && (
          <span
            className="mt-0.5 max-w-[130px] truncate text-[10px] font-medium text-rose-600 dark:text-rose-400"
            title={`Rejection reason: ${rejectionReason}`}
          >
            {rejectionReason}
          </span>
        )}
      </div>
    );
  }

  // Default is pending
  return (
    <div className={`inline-flex flex-col items-start ${className}`}>
      <span
        className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400"
        title="Awaiting admin approval"
      >
        <Clock className="size-3 animate-pulse" /> Pending
      </span>
    </div>
  );
}
