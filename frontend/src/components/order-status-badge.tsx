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
export function OrderStatusBadge(_props?: OrderStatusBadgeProps) {
  // Order status (pending/approved/rejected) has been removed per client specification
  return null;
}
