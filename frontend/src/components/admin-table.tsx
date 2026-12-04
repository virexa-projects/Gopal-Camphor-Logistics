import * as React from "react";
import { useState, type ReactNode } from "react";
import {
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ImageOff,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DropdownSelect } from "@/components/ui/dropdown-select";
import { SafeImage } from "@/components/ui/safe-image";
import { cn } from "@/lib/utils";

/** Shared table building blocks so every admin list looks and behaves the same. */
export const PAGE_SIZE = 12;
export const HEAD_CLASS = "grid w-full gap-4 border-b border-border bg-secondary/60 px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground";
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

export function TableFilter({
  label,
  value,
  onChange,
  children,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: ReactNode;
  className?: string;
}) {
  const options = React.useMemo(() => {
    const list: Array<{ value: string; label: string }> = [];
    React.Children.forEach(children, (child) => {
      if (React.isValidElement(child)) {
        const p = (child.props || {}) as { value?: unknown; children?: React.ReactNode };
        const val =
          p.value !== undefined ? String(p.value) : String(p.children ?? "");
        const lbl = String(p.children ?? val);
        list.push({ value: val, label: lbl });
      }
    });
    return list;
  }, [children]);

  return (
    <DropdownSelect
      value={value}
      onChange={onChange}
      options={options}
      placeholder={label}
      searchPlaceholder={`Search ${label.toLowerCase()}...`}
      searchable={true}
      creatable={false}
      className={cn("w-full sm:w-44", className)}
      triggerClassName="h-10 text-sm bg-background hover:border-foreground/30"
    />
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
  return (
    <div
      className={cn(
        "overflow-x-auto no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden",
        className
      )}
    >
      <div className="inline-block min-w-full align-top">
        {children}
      </div>
    </div>
  );
}

export function TableHead({ cols, minWidth, children, className }: { cols: string; minWidth: string; children: ReactNode; className?: string }) {
  return <div className={cn(HEAD_CLASS, className)} style={{ gridTemplateColumns: cols, minWidth }}>{children}</div>;
}

/**
 * Reusable product thumbnail with graceful fallback icon if image is missing or fails to load.
 */
export function ProductThumbnail({
  src,
  alt,
  className,
  fallbackClassName,
}: {
  src?: string | undefined;
  alt?: string | undefined;
  className?: string;
  fallbackClassName?: string;
}) {
  return (
    <SafeImage
      src={src}
      alt={alt || "Product image"}
      loading="lazy"
      fallbackIcon="image"
      className={cn(
        "size-11 shrink-0 rounded-lg border border-border object-contain p-0.5 bg-muted/20",
        className
      )}
      fallbackClassName={cn(
        "size-11 shrink-0 rounded-lg border border-border bg-muted/30 text-muted-foreground/60 transition-colors",
        fallbackClassName,
        className
      )}
    />
  );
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

export interface TablePagerProps {
  page: number;
  pageCount: number;
  onPage: (p: number) => void;
  className?: string;
  total?: number;
  pageSize?: number;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
}

function getPageRange(current: number, total: number) {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i);
  }
  if (current <= 2) {
    return [0, 1, 2, 3, "...", total - 1];
  }
  if (current >= total - 3) {
    return [0, "...", total - 4, total - 3, total - 2, total - 1];
  }
  return [0, "...", current - 1, current, current + 1, "...", total - 1];
}

/**
 * Modern, always-visible pagination component for all tables across the application (Rule 1, Rule 3, Rule 4, Rule 6).
 */
export function TablePager({
  page,
  pageCount,
  onPage,
  className,
  total,
  pageSize = PAGE_SIZE,
  onPageSizeChange,
  pageSizeOptions = [10, 12, 25, 50],
}: TablePagerProps) {
  const effectivePageCount = Math.max(1, pageCount || 0);
  const safePage = Math.min(Math.max(0, page || 0), effectivePageCount - 1);
  const pages = getPageRange(safePage, effectivePageCount);

  // Compute entry range
  const startItem = total !== undefined ? (total === 0 ? 0 : safePage * pageSize + 1) : null;
  const endItem = total !== undefined ? Math.min(total, (safePage + 1) * pageSize) : null;

  return (
    <div
      className={cn(
        "flex flex-col gap-3 border-t border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      {/* Information & Page Size */}
      <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground">
        <span className="font-medium">
          {total !== undefined
            ? total === 0
              ? "0 entries"
              : `Showing ${startItem}–${endItem} of ${total} entries`
            : `Page ${safePage + 1} of ${effectivePageCount}`}
        </span>

        {onPageSizeChange && (
          <div className="flex items-center gap-1.5 pl-2 border-l border-border/80">
            <span>Rows:</span>
            <Select
              value={String(pageSize)}
              onValueChange={(val) => onPageSizeChange(Number(val))}
            >
              <SelectTrigger
                aria-label="Rows per page"
                className="h-7 w-16 rounded-md border border-input bg-background px-2 text-xs text-foreground focus:ring-1 focus:ring-ring"
              >
                <SelectValue placeholder={String(pageSize)} />
              </SelectTrigger>
              <SelectContent className="min-w-[4rem]">
                {pageSizeOptions.map((opt) => (
                  <SelectItem key={opt} value={String(opt)} className="cursor-pointer text-xs">
                    {opt}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* Navigation buttons */}
      <div className="flex items-center gap-1">
        {/* First Page */}
        <Button
          variant="outline"
          size="icon"
          className="size-8 hidden sm:inline-flex"
          disabled={safePage === 0}
          onClick={() => onPage(0)}
          title="First page"
          aria-label="First page"
        >
          <ChevronsLeft className="size-3.5" />
        </Button>

        {/* Previous Page */}
        <Button
          variant="outline"
          size="sm"
          className="h-8 px-2.5 text-xs"
          disabled={safePage === 0}
          onClick={() => onPage(safePage - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="size-3.5 mr-1" /> Prev
        </Button>

        {/* Numbered Buttons */}
        <div className="flex items-center gap-1">
          {pages.map((p, idx) =>
            p === "..." ? (
              <span key={`ellipsis-${idx}`} className="px-1 text-xs text-muted-foreground select-none">
                …
              </span>
            ) : (
              <Button
                key={`page-${p}`}
                variant={p === safePage ? "default" : "outline"}
                size="icon"
                className={cn("size-8 text-xs", p === safePage ? "pointer-events-none font-semibold shadow-xs" : "")}
                onClick={() => onPage(p as number)}
                aria-label={`Page ${(p as number) + 1}`}
                aria-current={p === safePage ? "page" : undefined}
              >
                {(p as number) + 1}
              </Button>
            )
          )}
        </div>

        {/* Next Page */}
        <Button
          variant="outline"
          size="sm"
          className="h-8 px-2.5 text-xs"
          disabled={safePage >= effectivePageCount - 1}
          onClick={() => onPage(safePage + 1)}
          aria-label="Next page"
        >
          Next <ChevronRight className="size-3.5 ml-1" />
        </Button>

        {/* Last Page */}
        <Button
          variant="outline"
          size="icon"
          className="size-8 hidden sm:inline-flex"
          disabled={safePage >= effectivePageCount - 1}
          onClick={() => onPage(effectivePageCount - 1)}
          title="Last page"
          aria-label="Last page"
        >
          <ChevronsRight className="size-3.5" />
        </Button>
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
