import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ExternalLink, MapPin, Smartphone } from "lucide-react";
import type { StaffItem } from "@/lib/staff-api";

interface StaffPhotoModalProps {
  open: boolean;
  staff: StaffItem | null;
  onClose: () => void;
}

const ROLE_BADGE_COLORS: Record<string, string> = {
  admin: "bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20",
  marketing: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20",
  shop: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20",
  agency: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20",
  account: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20",
};

/**
 * Modal to view a staff member's full profile picture and key details (Rule 3 & Rule 6).
 */
export function StaffPhotoModal({ open, staff, onClose }: StaffPhotoModalProps) {
  if (!staff) return null;

  const roleColor =
    ROLE_BADGE_COLORS[staff.role] ||
    "bg-muted text-muted-foreground border border-border";

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md overflow-hidden p-0 sm:max-w-lg border-border bg-card">
        {/* Header */}
        <DialogHeader className="p-4 sm:p-5 border-b border-border/60">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="text-base sm:text-lg font-bold text-foreground truncate">
                  {staff.name || "Staff Member"}
                </DialogTitle>
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${roleColor}`}
                >
                  {staff.role}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground font-mono">
                {staff.staffId && (
                  <span className="rounded bg-muted px-1.5 py-0.5 font-semibold text-foreground">
                    Code: {staff.staffId}
                  </span>
                )}
                <span>•</span>
                <span
                  className={
                    staff.status === "active"
                      ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                      : "text-muted-foreground"
                  }
                >
                  {staff.status === "active" ? "Active" : "Inactive"}
                </span>
              </div>
            </div>
          </div>
        </DialogHeader>

        {/* Image Preview Body */}
        <div className="flex flex-col items-center justify-center p-4 sm:p-6 bg-muted/20">
          {staff.photo ? (
            <div className="relative group max-h-[60vh] w-full flex items-center justify-center overflow-hidden rounded-2xl border border-border bg-background shadow-inner">
              <img
                src={staff.photo}
                alt={staff.name || "Staff photo"}
                className="max-h-[50vh] w-auto max-w-full object-contain rounded-xl transition-transform duration-200"
              />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
              <div className="grid size-24 place-items-center rounded-full bg-primary/10 text-2xl font-bold text-primary mb-3">
                {(staff.name || staff.phone).slice(0, 2).toUpperCase()}
              </div>
              <p className="text-sm font-medium text-foreground">
                No profile photo uploaded
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                You can upload a photo by editing this staff member.
              </p>
            </div>
          )}
        </div>

        {/* Footer with Staff Contact Details & Action */}
        <div className="border-t border-border/60 p-4 sm:p-5 space-y-3 bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            {/* Phone */}
            <a
              href={`tel:+91${staff.phone}`}
              className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-foreground hover:text-primary transition-colors"
            >
              <Smartphone className="size-3.5 text-primary shrink-0" />
              <span>+91 {staff.phone}</span>
            </a>

            {/* Address */}
            {staff.address && (
              <span className="inline-flex items-center gap-1 text-muted-foreground truncate max-w-[240px]">
                <MapPin className="size-3.5 text-muted-foreground/70 shrink-0" />
                <span className="truncate">{staff.address}</span>
              </span>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/40">
            {staff.photo && (
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs font-semibold cursor-pointer"
                asChild
              >
                <a href={staff.photo} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="size-3.5" />
                  <span>Open Full Size</span>
                </a>
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              className="h-8 text-xs font-semibold cursor-pointer"
              onClick={onClose}
            >
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
