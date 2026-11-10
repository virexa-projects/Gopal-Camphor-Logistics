import * as React from "react";
import { ChevronDown, Check, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface MultiDropdownOption {
  value: string;
  label: string;
}

export interface MultiDropdownSelectProps {
  id?: string | undefined;
  name?: string | undefined;
  values: string[];
  onChange: (values: string[]) => void;
  options: readonly (MultiDropdownOption | string)[];
  placeholder?: string | undefined;
  searchPlaceholder?: string | undefined;
  disabled?: boolean | undefined;
  error?: string | undefined;
  className?: string | undefined;
  triggerClassName?: string | undefined;
  maxDisplayTags?: number | undefined;
}

/**
 * Reusable Multi-Select Dropdown with search, select-all, badges, and keyboard support (Rule 1, Rule 3, Rule 4).
 * Supports both array of strings and option objects.
 */
export function MultiDropdownSelect({
  id,
  name,
  values,
  onChange,
  options,
  placeholder = "Select options...",
  searchPlaceholder = "Search options...",
  disabled = false,
  error,
  className,
  triggerClassName,
  maxDisplayTags = 2,
}: MultiDropdownSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const containerRef = React.useRef<HTMLDivElement>(null);
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  // Normalize incoming options into standard MultiDropdownOption objects
  const normalizedOptions: MultiDropdownOption[] = React.useMemo(() => {
    return options.map((opt) =>
      typeof opt === "string" ? { value: opt, label: opt } : opt
    );
  }, [options]);

  const optionMap = React.useMemo(() => {
    const map = new Map<string, string>();
    normalizedOptions.forEach((o) => map.set(o.value, o.label));
    return map;
  }, [normalizedOptions]);

  // Filter options by search query
  const trimmedSearch = search.trim().toLowerCase();
  const filteredOptions = React.useMemo(() => {
    if (!trimmedSearch) return normalizedOptions;
    return normalizedOptions.filter((opt) =>
      opt.label.toLowerCase().includes(trimmedSearch) ||
      opt.value.toLowerCase().includes(trimmedSearch)
    );
  }, [normalizedOptions, trimmedSearch]);

  // Focus search input when popover opens
  React.useEffect(() => {
    if (!open) {
      setSearch("");
      return;
    }
    const timer = setTimeout(() => searchInputRef.current?.focus(), 60);
    return () => clearTimeout(timer);
  }, [open]);

  // Handle outside clicks to close the dropdown
  React.useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  // Toggle single option
  const handleToggle = (val: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (values.includes(val)) {
      onChange(values.filter((v) => v !== val));
    } else {
      onChange([...values, val]);
    }
  };

  // Remove tag
  const handleRemoveTag = (val: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(values.filter((v) => v !== val));
  };

  // Select all visible / filtered items
  const handleSelectAll = (e: React.MouseEvent) => {
    e.stopPropagation();
    const visibleValues = filteredOptions.map((o) => o.value);
    const merged = Array.from(new Set([...values, ...visibleValues]));
    onChange(merged);
  };

  // Clear all
  const handleClearAll = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (trimmedSearch) {
      // Clear only visible filtered items
      const visibleSet = new Set(filteredOptions.map((o) => o.value));
      onChange(values.filter((v) => !visibleSet.has(v)));
    } else {
      onChange([]);
    }
  };

  const visibleTags = values.slice(0, maxDisplayTags);
  const overflowCount = values.length - maxDisplayTags;

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      {/* Hidden input for form integrations */}
      {name && <input type="hidden" id={id} name={name} value={values.join(",")} />}

      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(
          "flex min-h-9 w-full items-center justify-between gap-1.5 rounded-lg border bg-background px-2.5 py-1 text-xs font-medium shadow-xs transition-colors cursor-pointer",
          "border-input hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          open && "border-primary ring-2 ring-primary/20",
          error && "border-destructive focus-visible:ring-destructive/30",
          disabled && "cursor-not-allowed opacity-50 bg-muted/40",
          triggerClassName
        )}
      >
        <div className="flex flex-wrap items-center gap-1 min-w-0 flex-1">
          {values.length === 0 ? (
            <span className="truncate text-muted-foreground font-normal">
              {placeholder}
            </span>
          ) : (
            <>
              {visibleTags.map((val) => (
                <span
                  key={val}
                  className="inline-flex items-center gap-1 rounded bg-primary/10 border border-primary/20 px-1.5 py-0.5 text-[11px] font-semibold text-primary"
                >
                  <span className="max-w-[120px] truncate">
                    {optionMap.get(val) || val}
                  </span>
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => handleRemoveTag(val, e)}
                    onKeyDown={(e) => e.key === "Enter" && handleRemoveTag(val, e as any)}
                    className="cursor-pointer hover:text-destructive"
                    title={`Remove ${optionMap.get(val) || val}`}
                  >
                    <X className="size-3" />
                  </span>
                </span>
              ))}
              {overflowCount > 0 && (
                <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                  +{overflowCount} more
                </span>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0 ml-1 text-muted-foreground">
          {values.length > 0 && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClearAll}
              onKeyDown={(e) => e.key === "Enter" && handleClearAll(e as any)}
              className="p-0.5 hover:text-foreground cursor-pointer rounded"
              title="Clear selection"
            >
              <X className="size-3.5" />
            </span>
          )}
          <ChevronDown
            className={cn("size-3.5 transition-transform duration-200", open && "rotate-180")}
          />
        </div>
      </button>

      {/* Dropdown Menu Popover */}
      {open && (
        <div
          role="listbox"
          aria-multiselectable="true"
          className="absolute z-50 mt-1 w-full min-w-[240px] max-w-sm rounded-lg border border-border bg-popover shadow-xl animate-in fade-in-0 zoom-in-95 duration-100"
        >
          {/* Search Bar */}
          <div className="border-b border-border p-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={searchPlaceholder}
                className="h-8 w-full rounded-md bg-secondary/50 pl-8 pr-7 text-xs text-foreground placeholder:text-muted-foreground/70 focus:bg-background focus:outline-none focus:ring-1 focus:ring-primary"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              )}
            </div>

            {/* Quick Actions Bar */}
            <div className="mt-1.5 flex items-center justify-between px-1 text-[11px] text-muted-foreground">
              <span>
                {values.length} selected
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="font-medium text-primary hover:underline cursor-pointer"
                >
                  Select All
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="font-medium hover:text-foreground cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          </div>

          {/* Options List */}
          <div className="max-h-56 overflow-y-auto p-1 space-y-0.5">
            {filteredOptions.length === 0 ? (
              <div className="py-4 text-center text-xs text-muted-foreground">
                No matching options found
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = values.includes(opt.value);
                return (
                  <div
                    key={opt.value}
                    role="option"
                    aria-selected={isSelected}
                    onClick={(e) => handleToggle(opt.value, e)}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors",
                      isSelected
                        ? "bg-primary/10 text-primary font-semibold"
                        : "text-foreground hover:bg-secondary/70"
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className={cn(
                          "grid size-4 shrink-0 place-items-center rounded border transition-colors",
                          isSelected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-muted-foreground/40 bg-background"
                        )}
                      >
                        {isSelected && <Check className="size-3 stroke-[3]" />}
                      </div>
                      <span className="truncate">{opt.label}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

