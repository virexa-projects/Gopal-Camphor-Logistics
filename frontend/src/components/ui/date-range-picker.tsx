import * as React from "react";
import {
  format,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  isWithinInterval,
  parseISO,
  subDays,
  startOfYear,
  subWeeks,
} from "date-fns";
import { Calendar as CalendarIcon, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface DateRange {
  from: string; // YYYY-MM-DD or ""
  to: string; // YYYY-MM-DD or ""
}

export interface DateRangePickerProps {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
  className?: string;
  align?: "start" | "center" | "end";
}

type PresetKey =
  | "yesterday"
  | "last7"
  | "last28"
  | "last90"
  | "thisWeek"
  | "thisMonth"
  | "thisYear"
  | "lastWeek"
  | "lastMonth"
  | "all"
  | "custom";

interface PresetItem {
  key: PresetKey;
  label: string;
}

const PRESETS: PresetItem[] = [
  { key: "yesterday", label: "Yesterday" },
  { key: "last7", label: "Last 7 days" },
  { key: "last28", label: "Last 28 days" },
  { key: "last90", label: "Last 90 days" },
  { key: "thisWeek", label: "This week" },
  { key: "thisMonth", label: "This month" },
  { key: "thisYear", label: "This year" },
  { key: "lastWeek", label: "Last week" },
  { key: "lastMonth", label: "Last month" },
  { key: "all", label: "Lifetime / All time" },
];

function toIso(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

function parseDate(s: string): Date | null {
  if (!s) return null;
  try {
    return parseISO(s);
  } catch {
    return null;
  }
}

/**
 * Premium Two-Month Date Range Picker with Presets (Rule 1, Rule 3, Rule 4).
 * Matches exact UI: Left preset radio list + Two-month side-by-side calendar + Footer with summary and Apply button.
 */
export function DateRangePicker({
  from,
  to,
  onChange,
  className,
  align = "start",
}: DateRangePickerProps) {
  const [open, setOpen] = React.useState(false);

  // Temporary selection state within the picker
  const [tempFrom, setTempFrom] = React.useState<Date | null>(parseDate(from));
  const [tempTo, setTempTo] = React.useState<Date | null>(parseDate(to));
  const [hoverDate, setHoverDate] = React.useState<Date | null>(null);

  // Calendar view base month (left month)
  const [viewMonth, setViewMonth] = React.useState<Date>(() => {
    return parseDate(to) || parseDate(from) || new Date();
  });

  // Active preset state
  const [activePreset, setActivePreset] = React.useState<PresetKey>(() => {
    if (!from && !to) return "all";
    return "custom";
  });

  // Sync internal state when external from/to changes
  React.useEffect(() => {
    const fDate = parseDate(from);
    const tDate = parseDate(to);
    setTempFrom(fDate);
    setTempTo(tDate);
    if (!from && !to) {
      setActivePreset("all");
    } else {
      setActivePreset("custom");
    }
  }, [from, to]);

  const today = React.useMemo(() => new Date(), []);

  // Compute preset ranges
  const getPresetRange = React.useCallback(
    (key: PresetKey): { fDate: Date | null; tDate: Date | null } => {
      switch (key) {
        case "yesterday": {
          const y = subDays(today, 1);
          return { fDate: y, tDate: y };
        }
        case "last7":
          return { fDate: subDays(today, 6), tDate: today };
        case "last28":
          return { fDate: subDays(today, 27), tDate: today };
        case "last90":
          return { fDate: subDays(today, 89), tDate: today };
        case "thisWeek":
          return { fDate: startOfWeek(today, { weekStartsOn: 0 }), tDate: today };
        case "thisMonth":
          return { fDate: startOfMonth(today), tDate: today };
        case "thisYear":
          return { fDate: startOfYear(today), tDate: today };
        case "lastWeek": {
          const prevWeek = subWeeks(today, 1);
          return {
            fDate: startOfWeek(prevWeek, { weekStartsOn: 0 }),
            tDate: endOfWeek(prevWeek, { weekStartsOn: 0 }),
          };
        }
        case "lastMonth": {
          const prevMonth = subMonths(today, 1);
          return { fDate: startOfMonth(prevMonth), tDate: endOfMonth(prevMonth) };
        }
        case "all":
        default:
          return { fDate: null, tDate: null };
      }
    },
    [today]
  );

  const handleSelectPreset = (key: PresetKey) => {
    setActivePreset(key);
    const { fDate, tDate } = getPresetRange(key);
    setTempFrom(fDate);
    setTempTo(tDate);
    if (fDate) {
      setViewMonth(startOfMonth(fDate));
    }
  };

  const handleDayClick = (day: Date) => {
    setActivePreset("custom");
    if (!tempFrom || (tempFrom && tempTo)) {
      // Start a new range
      setTempFrom(day);
      setTempTo(null);
    } else if (tempFrom && !tempTo) {
      // Finish the range
      if (day < tempFrom) {
        setTempFrom(day);
        setTempTo(null);
      } else {
        setTempTo(day);
      }
    }
  };

  const handleApply = () => {
    const fStr = tempFrom ? toIso(tempFrom) : "";
    const tStr = tempTo ? toIso(tempTo) : tempFrom ? toIso(tempFrom) : "";
    onChange(fStr, tStr);
    setOpen(false);
  };

  const handleClear = () => {
    setTempFrom(null);
    setTempTo(null);
    setActivePreset("all");
    onChange("", "");
    setOpen(false);
  };

  // Trigger button label
  const triggerLabel = React.useMemo(() => {
    if (!from && !to) return "Lifetime / All time";
    const fDate = parseDate(from);
    const tDate = parseDate(to);
    if (fDate && tDate) {
      if (isSameDay(fDate, tDate)) {
        return format(fDate, "MMM d, yyyy");
      }
      return `${format(fDate, "MMM d, yyyy")} – ${format(tDate, "MMM d, yyyy")}`;
    }
    if (fDate) return `From ${format(fDate, "MMM d, yyyy")}`;
    if (tDate) return `Until ${format(tDate, "MMM d, yyyy")}`;
    return "Select date range";
  }, [from, to]);

  // Selected range text for footer
  const footerSummary = React.useMemo(() => {
    if (!tempFrom && !tempTo) return "All time selected";
    if (tempFrom && !tempTo) return `${format(tempFrom, "MMM d, yyyy")} selected (Choose end date)`;
    if (tempFrom && tempTo) {
      if (isSameDay(tempFrom, tempTo)) {
        return format(tempFrom, "MMM d, yyyy");
      }
      return `${format(tempFrom, "MMM d, yyyy")} – ${format(tempTo, "MMM d, yyyy")}`;
    }
    return "All time selected";
  }, [tempFrom, tempTo]);

  // Two side-by-side months
  const leftMonth = viewMonth;
  const rightMonth = addMonths(viewMonth, 1);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn(
            "h-10 px-3 text-sm font-medium gap-2 border-border/80 bg-background hover:bg-muted/50 rounded-lg cursor-pointer shrink-0 transition-colors shadow-2xs",
            (from || to) && "border-primary/50 text-foreground font-semibold bg-primary/5",
            className
          )}
        >
          <CalendarIcon className="size-4 text-muted-foreground shrink-0" />
          <span className="truncate max-w-[210px]">{triggerLabel}</span>
          <ChevronDown className="size-3.5 text-muted-foreground shrink-0 opacity-70" />
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align={align}
        sideOffset={6}
        className="w-auto max-w-[calc(100vw-1.5rem)] max-h-[85vh] overflow-y-auto p-0 rounded-2xl border border-border bg-card shadow-2xl z-50"
      >
        <div className="flex flex-col lg:flex-row">
          {/* Left Presets Radio List */}
          <div className="w-full lg:w-48 border-b lg:border-b-0 lg:border-r border-border p-3 grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-col gap-0.5 bg-muted/10 shrink-0">
            {PRESETS.map((p) => {
              const isSelected = activePreset === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => handleSelectPreset(p.key)}
                  className={cn(
                    "flex items-center gap-2.5 px-3 py-2 text-xs rounded-lg transition-colors text-left cursor-pointer",
                    isSelected
                      ? "bg-primary/10 text-primary font-bold shadow-2xs"
                      : "text-muted-foreground hover:bg-muted/50 hover:text-foreground font-medium"
                  )}
                >
                  {/* Radio dot */}
                  <span
                    className={cn(
                      "size-4 rounded-full border flex items-center justify-center shrink-0 transition-all",
                      isSelected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-muted-foreground/40 bg-background"
                    )}
                  >
                    {isSelected && <span className="size-1.5 rounded-full bg-primary-foreground" />}
                  </span>
                  <span className="truncate">{p.label}</span>
                </button>
              );
            })}
          </div>

          {/* Right Two-Month Calendar View */}
          <div className="p-3 sm:p-4 flex flex-col md:flex-row gap-4 sm:gap-6 overflow-x-auto">
            {/* Left Month Calendar */}
            <CalendarMonth
              monthDate={leftMonth}
              tempFrom={tempFrom}
              tempTo={tempTo}
              hoverDate={hoverDate}
              onDayClick={handleDayClick}
              onDayHover={setHoverDate}
              showPrev={true}
              showNext={false}
              onPrevMonth={() => setViewMonth((m) => subMonths(m, 1))}
              onNextMonth={() => {}}
            />

            {/* Right Month Calendar */}
            <CalendarMonth
              monthDate={rightMonth}
              tempFrom={tempFrom}
              tempTo={tempTo}
              hoverDate={hoverDate}
              onDayClick={handleDayClick}
              onDayHover={setHoverDate}
              showPrev={false}
              showNext={true}
              onPrevMonth={() => {}}
              onNextMonth={() => setViewMonth((m) => addMonths(m, 1))}
            />
          </div>
        </div>

        {/* Bottom Footer Bar with Summary & Actions */}
        <div className="border-t border-border px-4 py-3 flex items-center justify-between gap-3 bg-card">
          <p className="text-xs font-medium text-foreground truncate">
            {footerSummary}
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClear}
              className="h-8 px-3 text-xs text-muted-foreground hover:text-foreground cursor-pointer font-medium"
            >
              Reset
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleApply}
              className="h-8 px-4 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer shadow-xs rounded-lg"
            >
              Apply
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

interface CalendarMonthProps {
  monthDate: Date;
  tempFrom: Date | null;
  tempTo: Date | null;
  hoverDate: Date | null;
  onDayClick: (d: Date) => void;
  onDayHover: (d: Date | null) => void;
  showPrev: boolean;
  showNext: boolean;
  onPrevMonth: () => void;
  onNextMonth: () => void;
}

const WEEK_DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function CalendarMonth({
  monthDate,
  tempFrom,
  tempTo,
  hoverDate,
  onDayClick,
  onDayHover,
  showPrev,
  showNext,
  onPrevMonth,
  onNextMonth,
}: CalendarMonthProps) {
  const monthStart = startOfMonth(monthDate);
  const monthEnd = endOfMonth(monthDate);
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });

  const days = React.useMemo(() => {
    return eachDayOfInterval({ start: calendarStart, end: calendarEnd });
  }, [calendarStart, calendarEnd]);

  // Effective end date for range preview (uses hover date if selecting)
  const effectiveEnd = tempTo || (tempFrom && hoverDate && hoverDate >= tempFrom ? hoverDate : null);

  return (
    <div className="w-[238px] select-none">
      {/* Month Header with Navigation */}
      <div className="flex items-center justify-between mb-3 px-1 h-7">
        {showPrev ? (
          <button
            type="button"
            onClick={onPrevMonth}
            aria-label="Previous month"
            className="size-7 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
          >
            <ChevronLeft className="size-4" />
          </button>
        ) : (
          <span className="size-7" />
        )}

        <h3 className="text-xs font-bold text-foreground">
          {format(monthDate, "MMMM yyyy")}
        </h3>

        {showNext ? (
          <button
            type="button"
            onClick={onNextMonth}
            aria-label="Next month"
            className="size-7 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
          >
            <ChevronRight className="size-4" />
          </button>
        ) : (
          <span className="size-7" />
        )}
      </div>

      {/* Weekday Names */}
      <div className="grid grid-cols-7 gap-1 text-center mb-1">
        {WEEK_DAYS.map((d) => (
          <span key={d} className="text-[11px] font-semibold text-muted-foreground py-1">
            {d}
          </span>
        ))}
      </div>

      {/* Days Grid */}
      <div
        className="grid grid-cols-7 gap-y-1 text-center"
        onMouseLeave={() => onDayHover(null)}
      >
        {days.map((day) => {
          const isCurrentMonth = isSameMonth(day, monthDate);
          const isStart = tempFrom && isSameDay(day, tempFrom);
          const isEnd = effectiveEnd && isSameDay(day, effectiveEnd);
          const inRange =
            tempFrom &&
            effectiveEnd &&
            isWithinInterval(day, { start: tempFrom, end: effectiveEnd });

          return (
            <div
              key={day.toISOString()}
              className={cn(
                "h-8 flex items-center justify-center relative",
                inRange && isCurrentMonth && "bg-primary/10",
                isStart && inRange && isCurrentMonth && "rounded-l-full",
                isEnd && inRange && isCurrentMonth && "rounded-r-full"
              )}
            >
              <button
                type="button"
                onClick={() => onDayClick(day)}
                onMouseEnter={() => onDayHover(day)}
                className={cn(
                  "size-7 rounded-full text-xs transition-colors flex items-center justify-center font-medium cursor-pointer",
                  !isCurrentMonth && "text-muted-foreground/30 hover:text-muted-foreground/60",
                  isCurrentMonth && !isStart && !isEnd && "text-foreground hover:bg-muted",
                  (isStart || isEnd) &&
                    "bg-primary text-primary-foreground font-bold shadow-xs hover:bg-primary/95"
                )}
              >
                {format(day, "d")}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
