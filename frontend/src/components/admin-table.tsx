import { useState, type ReactNode } from "react";
import { Search, X, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Shared table building blocks so every admin list looks and behaves the same. */
export const PAGE_SIZE = 12;
export const HEAD_CLASS = "grid gap-4 border-b border-border bg-secondary/60 px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground";
export const ROW_CLASS = "grid w-full items-center gap-4 border-b border-border px-5 py-3.5 text-left text-sm transition-colors last:border-b-0";
export const ROW_INTERACTIVE = "cursor-pointer hover:bg-secondary/50";
export const CELL = "truncate text-sm text-foreground/80";
export const MONEY = "text-right text-sm font-semibold tabular-nums text-foreground";

export function usePaged<T>(rows: T[]) {
  const [page, setPage] = useState(0);
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safe = Math.min(page, pageCount - 1);
  return { page: safe, pageCount, setPage, visible: rows.slice(safe * PAGE_SIZE, safe * PAGE_SIZE + PAGE_SIZE), reset: () => setPage(0) };
}

export function TableToolbar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-2.5 border-b border-border bg-card p-3 sm:flex-row sm:flex-wrap sm:items-center sm:px-4", className)}>
      {children}
    </div>
  );
}

export function TableSearch({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  return (
    <div className="relative min-w-0 sm:min-w-[220px] sm:flex-1 lg:max-w-sm">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 bg-background pl-9 pr-8"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange("")}
          className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

export function TableFilter({ label, value, onChange, children, className }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode; className?: string }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn("h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm outline-none transition-colors hover:border-foreground/30 focus:border-ring sm:w-44", className)}
    >
      {children}
    </select>
  );
}

export function TableSummary({ shown, total, noun, totalLabel, totalValue, className }: { shown: number; total: number; noun: string; totalLabel?: string; totalValue?: string; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between gap-3 border-b border-border/60 bg-muted/20 px-4 py-2.5 text-xs text-muted-foreground", className)}>
      <span>{shown === total ? `${total} ${noun}` : `${shown} of ${total} ${noun}`}</span>
      {totalValue && <span>{totalLabel ?? "Total"} <span className="ml-1 text-sm font-semibold tabular-nums text-foreground">{totalValue}</span></span>}
    </div>
  );
}

export function TableShell({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("overflow-hidden rounded-lg border border-border bg-card shadow-xs", className)}>{children}</div>;
}

export function TableScroll({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("overflow-x-auto", className)}>{children}</div>;
}

export function TableHead({ cols, minWidth, children }: { cols: string; minWidth: string; children: ReactNode }) {
  return <div className={HEAD_CLASS} style={{ gridTemplateColumns: cols, minWidth }}>{children}</div>;
}

export function TableEmpty({ icon: Icon, title, hint }: { icon: LucideIcon; title: string; hint: string }) {
  return (
    <div className="px-5 py-12 text-center">
      <Icon className="mx-auto size-7 text-muted-foreground" />
      <p className="mt-3 text-sm font-semibold">{title}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

export function TablePager({ page, pageCount, onPage, className }: { page: number; pageCount: number; onPage: (p: number) => void; className?: string }) {
  if (pageCount <= 1) return null;
  return (
    <div className={cn("flex items-center justify-between gap-3 border-t border-border bg-card px-4 py-3", className)}>
      <p className="text-xs text-muted-foreground">Page {page + 1} of {pageCount}</p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page === 0} onClick={() => onPage(page - 1)}>Previous</Button>
        <Button variant="outline" size="sm" disabled={page >= pageCount - 1} onClick={() => onPage(page + 1)}>Next</Button>
      </div>
    </div>
  );
}

export function StatusBadge({ on, onLabel, offLabel }: { on: boolean; onLabel: string; offLabel: string }) {
  return (
    <span className={cn("inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium", on ? "bg-success/10 text-success" : "bg-muted text-muted-foreground")}>
      <span className="size-1.5 rounded-full bg-current" />{on ? onLabel : offLabel}
    </span>
  );
}
