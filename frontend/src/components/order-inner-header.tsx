import { ArrowLeft, RefreshCw } from "lucide-react";
import type { Store } from "@/lib/workspace-data";
import { FieldProfileDropdown } from "@/components/field-header";

interface OrderInnerHeaderProps {
  title: string;
  onBack?: (() => void) | undefined;
  selectedStore?: Store | null | undefined;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  visible?: boolean;
}

/**
 * Mobile-first Inner Screen Header (Rule 1, Rule 3, Rule 6).
 * Replaces the generic profile header on inner ordering pages (Step 2 "Add products", Step 3 "Review order").
 * Renders a back button (←), page title, selected outlet name, and optional sync refresh button.
 */
export function OrderInnerHeader({
  title,
  onBack,
  selectedStore,
  onRefresh,
  isRefreshing,
  visible = true,
}: OrderInnerHeaderProps) {
  return (
    <header
      data-scroll-visible={visible ? "true" : "false"}
      className={`sticky top-0 z-40 flex h-14 w-full max-w-full items-center justify-between border-b border-border bg-card px-3 shadow-2xs transition-transform duration-200 ease-out sm:px-4 lg:h-[66px] lg:px-6 xl:px-8 ${
        visible ? "translate-y-0" : "-translate-y-full pointer-events-none"
      }`}
    >
      {/* Left: Back Arrow Button (when allowed) + Page Title */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
        {onBack && (
          <button
            id="order-inner-back-btn"
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="grid size-9 place-items-center rounded-full bg-muted/80 text-foreground hover:bg-muted active:scale-95 transition-all cursor-pointer shrink-0"
          >
            <ArrowLeft className="size-5 pointer-events-none" />
          </button>
        )}
        <h1 className="text-base sm:text-lg font-bold tracking-tight text-foreground truncate">
          {title}
        </h1>
      </div>

      {/* Right: Sync Refresh & Staff Profile Dropdown */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            title={isRefreshing ? "Refreshing catalog & pricing..." : "Refresh catalog data"}
            aria-label="Refresh catalog data"
            className="flex size-7.5 sm:size-8 shrink-0 items-center justify-center rounded-full border border-border/80 bg-background/80 text-muted-foreground shadow-2xs hover:text-foreground disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`size-3.5 ${isRefreshing ? "animate-spin text-primary" : ""}`} />
          </button>
        )}
        <FieldProfileDropdown />
      </div>
    </header>
  );
}
