import * as React from "react";
import { CheckCircle2, ExternalLink, Loader2, MapPin, Navigation, PlusCircle, Send, Store as StoreIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import type { Store } from "@/lib/workspace-data";
import type { AccurateLocation } from "@/lib/use-accurate-geolocation";
import type { SavedVisitReceipt } from "@/hooks/useOrderSubmission";

const QUICK_VISIT_NOTES = [
  "Store visited — no order today",
  "Stock sufficient",
  "Owner unavailable — follow up",
  "Store closed on visit",
] as const;

interface StoreVisitDialogProps {
  open: boolean;
  selectedStore: Store | undefined;
  accurateLocation: AccurateLocation | null;
  savedVisit: SavedVisitReceipt | null;
  isSubmitting: boolean;
  submitError: string | null;
  onClose: () => void;
  onSubmitVisit: (remark: string) => Promise<SavedVisitReceipt | null>;
  onResendWhatsapp: (url: string) => void;
  onStartNextOrder: () => void;
}

/**
 * Step 1 Modal to log a Store Visit (No Order) with verified GPS proof, notes/remarks, and WhatsApp dispatch (Rule 1, Rule 3, Rule 4, Rule 6).
 */
export function StoreVisitDialog({
  open,
  selectedStore,
  accurateLocation,
  savedVisit,
  isSubmitting,
  submitError,
  onClose,
  onSubmitVisit,
  onResendWhatsapp,
  onStartNextOrder,
}: StoreVisitDialogProps) {
  const [note, setNote] = React.useState("Store visited — no order today");

  React.useEffect(() => {
    if (open && !savedVisit) {
      setNote("Store visited — no order today");
    }
  }, [open, savedVisit]);

  const handleConfirm = async () => {
    await onSubmitVisit(note);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !isSubmitting && onClose()}>
      <DialogContent className="w-[calc(100vw-1.5rem)] sm:w-full sm:max-w-lg max-h-[90vh] overflow-y-auto overflow-x-hidden p-4 sm:p-6">
        <DialogHeader className="min-w-0 pr-6 text-left">
          <div className="flex items-center gap-2 text-primary mb-1">
            <MapPin className="size-4 shrink-0" />
            <span className="text-xs font-bold uppercase tracking-wider">Store Visit Log</span>
          </div>
          <DialogTitle className="text-base sm:text-lg font-semibold">
            {savedVisit ? `Visit ${savedVisit.orderNumber} Logged` : "Store Visited (No Order)"}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {savedVisit
              ? "Recorded in system with verified GPS proof and opened in WhatsApp."
              : "Record your store visit with GPS location and notes without adding products."}
          </DialogDescription>
        </DialogHeader>

        <div className="min-w-0 space-y-4 py-1">
          {savedVisit && (
            <div className="rounded-xl border border-success/30 bg-success/10 p-3.5 text-foreground">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" />
                <div className="min-w-0 text-xs">
                  <p className="font-semibold text-sm">Visit {savedVisit.orderNumber} Saved!</p>
                  <p className="mt-0.5 text-muted-foreground break-words">
                    Note: {savedVisit.remark}
                  </p>
                </div>
              </div>
            </div>
          )}

          {submitError && (
            <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
              {submitError}
            </div>
          )}

          {/* Selected Store & Verified GPS Card */}
          <div className="rounded-xl border border-border bg-muted/30 p-3.5 text-xs space-y-2">
            <div className="flex items-start gap-2.5 min-w-0">
              <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                <StoreIcon className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-sm text-foreground">
                  {selectedStore?.name || "Selected Outlet"}
                </p>
                <p className="truncate text-muted-foreground">
                  {[selectedStore?.area, selectedStore?.city, selectedStore?.district].filter(Boolean).join(", ")}
                </p>
              </div>
            </div>

            {accurateLocation?.latitude && accurateLocation?.longitude && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2">
                <span className="inline-flex items-center gap-1 rounded bg-success/10 px-2 py-0.5 font-semibold text-success">
                  <Navigation className="size-3" />
                  GPS Verified (±{accurateLocation.accuracy}m)
                </span>
                {accurateLocation.mapsUrl && (
                  <a
                    href={accurateLocation.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                  >
                    <span>Map</span>
                    <ExternalLink className="size-3" />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Visit Notes / Remarks Input */}
          {!savedVisit && (
            <div className="space-y-2.5">
              <div>
                <label htmlFor="store-visit-remark" className="block text-xs font-semibold text-foreground mb-1.5">
                  Visit Notes / Remark
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {QUICK_VISIT_NOTES.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setNote(preset)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                        note.trim() === preset
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <Textarea
                  id="store-visit-remark"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder="Enter visit remark (e.g. Store visited — stock sufficient)"
                  className="resize-y bg-background text-xs sm:text-sm"
                />
                <p className="mt-1 text-right text-[11px] text-muted-foreground">{note.length}/500</p>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="mt-2 flex-col-reverse sm:flex-row gap-2">
          {savedVisit ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full sm:w-auto gap-1.5 cursor-pointer"
                onClick={() => onResendWhatsapp(savedVisit.whatsappUrl)}
              >
                <Send className="size-3.5" /> Send again in WhatsApp
              </Button>
              <Button
                type="button"
                size="sm"
                className="w-full sm:w-auto gap-1.5 cursor-pointer"
                onClick={() => {
                  onStartNextOrder();
                  onClose();
                }}
              >
                <PlusCircle className="size-3.5" /> Start Next Order
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onClose}
                disabled={isSubmitting}
                className="w-full sm:w-auto cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="success"
                size="sm"
                disabled={isSubmitting}
                onClick={handleConfirm}
                className="w-full sm:w-auto gap-1.5 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" /> Saving visit...
                  </>
                ) : (
                  <>
                    <Send className="size-3.5" /> Save Visit &amp; WhatsApp
                  </>
                )}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

