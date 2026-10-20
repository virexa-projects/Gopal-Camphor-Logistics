import * as React from "react";
import { ChevronDown, Check, Plus, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface DropdownOption {
  value: string;
  label: string;
  icon?: React.ReactNode | undefined;
}

export interface DropdownSelectProps {
  id?: string | undefined;
  name?: string | undefined;
  value: string;
  onChange: (value: string) => void;
  onBlur?: (() => void) | undefined;
  options: readonly (DropdownOption | string)[];
  placeholder?: string | undefined;
  searchPlaceholder?: string | undefined;
  addNewOption?: { label: string; onSelect: () => void } | undefined;
  disabled?: boolean | undefined;
  searchable?: boolean | undefined;
  creatable?: boolean | undefined;
  onCreateOption?: ((newVal: string) => void) | undefined;
  error?: string | undefined;
  className?: string | undefined;
  triggerClassName?: string | undefined;
  menuClassName?: string | undefined;
  align?: "left" | "right" | undefined;
  icon?: React.ReactNode | undefined;
}

/**
 * Reusable Creatable & Searchable Dropdown Select (Rule 3 & Rule 4).
 * Allows users to search for existing options (e.g. "Theni") or instantly add new options
 * if not found, with keyboard Enter support and brand-themed styling.
 */
export function DropdownSelect({
  id,
  name,
  value,
  onChange,
  onBlur,
  options,
  placeholder = "Select...",
  searchPlaceholder = "Search or type new...",
  addNewOption,
  disabled = false,
  searchable = true,
  creatable = true,
  onCreateOption,
  error,
  className,
  triggerClassName,
  menuClassName,
  align = "left",
  icon,
}: DropdownSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [localCreated, setLocalCreated] = React.useState<DropdownOption[]>([]);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  // Normalize incoming options into DropdownOption array
  const baseOptions: DropdownOption[] = React.useMemo(() => {
    return options.map((opt) =>
      typeof opt === "string" ? { value: opt, label: opt } : opt,
    );
  }, [options]);

  // Combine base options with locally created options
  const allOptions: DropdownOption[] = React.useMemo(() => {
    const existingValues = new Set(baseOptions.map((o) => o.value));
    const extra = localCreated.filter((o) => !existingValues.has(o.value));
    return [...baseOptions, ...extra];
  }, [baseOptions, localCreated]);

  // Check if current search matches any existing option exactly
  const trimmedSearch = search.trim();
  const exactMatch = React.useMemo(() => {
    if (!trimmedSearch) return null;
    const lower = trimmedSearch.toLowerCase();
    return (
      allOptions.find(
        (opt) =>
          opt.value.toLowerCase() === lower ||
          opt.label.toLowerCase() === lower,
      ) || null
    );
  }, [allOptions, trimmedSearch]);

  // Filter options based on search query
  const filteredOptions = React.useMemo(() => {
    if (!trimmedSearch) return allOptions;
    const q = trimmedSearch.toLowerCase();
    return allOptions.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q),
    );
  }, [allOptions, trimmedSearch]);

  // Currently selected option
  const selectedOption = allOptions.find((opt) => opt.value === value) || (value ? { value, label: value } : null);

  // Focus search input when dropdown opens
  React.useEffect(() => {
    if (!open) {
      setSearch("");
      return;
    }
    const timer = setTimeout(() => searchInputRef.current?.focus(), 60);
    return () => clearTimeout(timer);
  }, [open]);

  // Handle outside clicks to close the popover
  React.useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        onBlur?.();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        onBlur?.();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onBlur]);

  const handleSelect = (val: string) => {
    onChange(val);
    setOpen(false);
    setSearch("");
  };

  const handleCreate = (newVal: string) => {
    const trimmed = newVal.trim();
    if (!trimmed) return;

    // Add to local created if not already present
    if (!allOptions.some((o) => o.value.toLowerCase() === trimmed.toLowerCase())) {
      setLocalCreated((prev) => [...prev, { value: trimmed, label: trimmed }]);
    }

    onCreateOption?.(trimmed);
    onChange(trimmed);
    setOpen(false);
    setSearch("");
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (exactMatch) {
        handleSelect(exactMatch.value);
      } else if (filteredOptions.length > 0 && filteredOptions[0]) {
        // Select first matching item
        handleSelect(filteredOptions[0].value);
      } else if (creatable && trimmedSearch) {
        // Create new item directly
        handleCreate(trimmedSearch);
      }
    }
  };

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      {/* Hidden input for form integrations */}
      {name && <input type="hidden" id={id} name={name} value={value} />}

      {/* Styled Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(
          "flex h-9 w-full items-center justify-between rounded-lg border bg-background px-3 py-1.5 text-xs font-medium shadow-xs transition-colors cursor-pointer",
          "border-input hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          open && "border-primary ring-2 ring-primary/20",
          error && "border-destructive focus-visible:ring-destructive/30",
          disabled && "cursor-not-allowed opacity-50 bg-muted/40",
          triggerClassName,
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          {icon && (
            <span className="shrink-0 text-muted-foreground">{icon}</span>
          )}
          {selectedOption ? (
            <span className="truncate text-foreground font-medium">
              {selectedOption.label}
            </span>
          ) : (
            <span className="truncate text-muted-foreground font-normal">
              {placeholder}
            </span>
          )}
        </div>

        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
            open && "rotate-180 text-primary",
          )}
        />
      </button>

      {/* Floating Popover Menu */}
      {open && (
        <div
          role="listbox"
          className={cn(
            "absolute top-[calc(100%+4px)] z-[100] w-full min-w-[14rem] rounded-xl border border-border/80 bg-popover p-1.5 text-popover-foreground shadow-xl animate-in fade-in-0 zoom-in-95 duration-100",
            align === "right" ? "right-0 left-auto" : "left-0",
            menuClassName,
          )}
        >
          {/* Quick Search Input */}
          {searchable && (
            <div className="mb-1.5 flex items-center gap-1.5 rounded-lg border border-input/60 bg-muted/30 px-2 py-1 text-xs focus-within:border-primary/50 focus-within:ring-1 focus-within:ring-primary/20">
              <Search className="size-3.5 text-muted-foreground shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder={searchPlaceholder}
                className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="rounded-xs p-0.5 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              )}
            </div>
          )}

          {/* Creatable Action Button: shown when search term has no exact match */}
          {creatable && trimmedSearch && !exactMatch && (
            <button
              type="button"
              onClick={() => handleCreate(trimmedSearch)}
              className="mb-1.5 flex w-full items-center gap-2 rounded-lg bg-primary/10 px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/20 transition-colors cursor-pointer border border-primary/20"
            >
              <Plus className="size-3.5 shrink-0 text-primary" />
              <span className="truncate">Add &quot;{trimmedSearch}&quot;</span>
            </button>
          )}

          {/* Options List */}
          <div className="max-h-52 overflow-y-auto space-y-0.5 overscroll-contain">
            {filteredOptions.length === 0 ? (
              !trimmedSearch ? (
                <div className="py-3 text-center text-xs text-muted-foreground">
                  No options available
                </div>
              ) : !creatable ? (
                <div className="py-3 text-center text-xs text-muted-foreground">
                  No match found for &quot;{trimmedSearch}&quot;
                </div>
              ) : null
            ) : (
              filteredOptions.map((opt, i) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={`${opt.value}-${i}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(opt.value)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium text-left transition-colors cursor-pointer",
                      isSelected
                        ? "bg-primary/10 text-primary font-semibold"
                        : "text-foreground hover:bg-accent hover:text-accent-foreground",
                    )}
                  >
                    <div className="flex items-center gap-2 truncate">
                      {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                      <span className="truncate">{opt.label}</span>
                    </div>
                    {isSelected && (
                      <Check className="size-3.5 shrink-0 text-primary" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Optional bottom "+ Add new..." action button */}
          {addNewOption && (
            <>
              <div className="my-1 border-t border-border/60" />
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  addNewOption.onSelect();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10 transition-colors cursor-pointer"
              >
                <Plus className="size-3.5 shrink-0" />
                <span className="truncate">{addNewOption.label}</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* Field Validation Error */}
      {error && <p className="mt-1 text-[11px] text-destructive">{error}</p>}
    </div>
  );
}
