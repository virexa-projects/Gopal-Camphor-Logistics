import * as React from "react";
import { Calendar, FileSpreadsheet, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { todayIso } from "@/lib/coupons";

interface OrderReportDialogProps {
  open: boolean;
  onClose: () => void;
  initialFrom: string;
  initialTo: string;
  today: string;
  activeCity: string;
  activeStore: string;
  activeQuery: string;
  onGenerate: (opts: { from: string; to: string; includeActiveFilters: boolean }) => Promise<void>;
}

function isoDateDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return todayIso(d);
}

function lastMonthRange(): { from: string; to: string } {
  const now = new Date();
  const firstOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);
  return { from: todayIso(firstOfLastMonth), to: todayIso(lastOfLastMonth) };
}

/**
 * Reusable Start/End Date Excel Report generator dialog for Order History (Rule 3, Rule 4, Rule 6).
 */
export function OrderReportDialog({
  open,
  onClose,
  initialFrom,
  initialTo,
  today,
  activeCity,
  activeStore,
  activeQuery,
  onGenerate,
}: OrderReportDialogProps) {
  const monthStart = `${today.slice(0, 7)}-01`;
  const [from, setFrom] = React.useState(initialFrom || monthStart);
  const [to, setTo] = React.useState(initialTo || today);
  const [includeActiveFilters, setIncludeActiveFilters] = React.useState(false);
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setFrom(initialFrom || monthStart);
      setTo(initialTo || today);
      setIncludeActiveFilters(false);
      setError(null);
    }
  }, [open, initialFrom, initialTo, monthStart, today]);

  const hasExtraFilters =
    activeCity !== "All" || activeStore !== "All" || Boolean(activeQuery.trim());

  const prevMonth = React.useMemo(() => lastMonthRange(), []);
  const presets = [
    { label: "Today", from: today, to: today },
    { label: "Last 7 days", from: isoDateDaysAgo(6), to: today },
    { label: "This month", from: monthStart, to: today },
    { label: "Last month", from: prevMonth.from, to: prevMonth.to },
    { label: "All dates", from: "", to: "" },
  ];

  const isInvalidRange = Boolean(from && to && from > to);

  const handleDownload = async () => {
    if (isInvalidRange) {
      setError("Start date cannot be later than End date.");
      return;
    }
    setError(null);
    setIsGenerating(true);
    try {
      await onGenerate({ from, to, includeActiveFilters });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to generate Excel report");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !isGenerating && onClose()}>
      <DialogContent className="w-[calc(100vw-1.5rem)] max-w-md rounded-2xl p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold sm:text-lg">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-success/15 text-success">
              <FileSpreadsheet className="size-4" />
            </span>
            <span>Generate Excel Report</span>
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm">
            Choose a start date and end date to download your orders and store visits as an Excel (.xlsx) report.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Quick Date Range Presets */}
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <Calendar className="size-3.5 text-primary" /> Quick range
            </p>
            <div className="flex flex-wrap gap-1.5">
              {presets.map((p) => {
                const isActive = from === p.from && to === p.to;
                return (
                  <button
                    key={p.label}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      setFrom(p.from);
                      setTo(p.to);
                      setError(null);
                    }}
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      isActive
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Start Date & End Date Inputs */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5 text-xs font-semibold text-foreground">
              <span>Start date</span>
              <Input
                type="date"
                aria-label="Start date"
                value={from}
                max={to || today}
                onChange={(e) => {
                  setFrom(e.target.value);
                  setError(null);
                }}
                className="h-10 bg-background text-sm"
              />
            </label>
            <label className="block space-y-1.5 text-xs font-semibold text-foreground">
              <span>End date</span>
              <Input
                type="date"
                aria-label="End date"
                value={to}
                min={from || undefined}
                max={today}
                onChange={(e) => {
                  setTo(e.target.value);
                  setError(null);
                }}
                className="h-10 bg-background text-sm"
              />
            </label>
          </div>

          {hasExtraFilters && (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border bg-muted/40 p-3 text-xs text-foreground">
              <input
                type="checkbox"
                checked={includeActiveFilters}
                onChange={(e) => setIncludeActiveFilters(e.target.checked)}
                className="mt-0.5 size-4 rounded border-input accent-primary cursor-pointer"
              />
              <span>
                Apply current filters (
                {[
                  activeCity !== "All" ? `City: ${activeCity}` : "",
                  activeStore !== "All" ? `Store: ${activeStore}` : "",
                  activeQuery.trim() ? `Search: "${activeQuery.trim()}"` : "",
                ]
                  .filter(Boolean)
                  .join(", ")}
                )
              </span>
            </label>
          )}

          {(error || isInvalidRange) && (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
              {error || "Start date cannot be later than End date."}
            </p>
          )}
        </div>

        <DialogFooter className="mt-2 gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isGenerating}
            className="w-full sm:w-auto"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="success"
            disabled={isGenerating || isInvalidRange}
            onClick={handleDownload}
            className="w-full gap-2 sm:w-auto"
          >
            {isGenerating ? (
              <>
                <Loader2 className="size-4 animate-spin" /> Generating Excel...
              </>
            ) : (
              <>
                <FileSpreadsheet className="size-4" /> Download Excel (.xlsx)
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

