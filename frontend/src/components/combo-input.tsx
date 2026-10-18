import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  value: string;
  options: string[];
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  "aria-label"?: string;
};

/** Text input with a dropdown that always lists every option; typing narrows it. */
export function ComboInput({ value, options, onChange, placeholder, className, ...rest }: Props) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const unique = Array.from(new Set(options.filter(Boolean)));
  const query = value.trim().toLowerCase();
  const shown = typed && query ? unique.filter((item) => item.toLowerCase().includes(query)) : unique;

  return (
    <div ref={wrap} className={cn("relative", className)}>
      <input
        aria-label={rest["aria-label"]}
        role="combobox"
        aria-expanded={open}
        value={value}
        placeholder={placeholder}
        onFocus={() => { setTyped(false); setOpen(true); }}
        onChange={(event) => { setTyped(true); setOpen(true); onChange(event.target.value); }}
        onKeyDown={(event) => { if (event.key === "Escape" || event.key === "Tab") setOpen(false); }}
        className="flex h-10 w-full rounded-md border border-input bg-background py-2 pl-3 pr-8 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <button type="button" tabIndex={-1} aria-label="Show options" onClick={() => { setTyped(false); setOpen((o) => !o); }} className="absolute inset-y-0 right-0 flex w-8 items-center justify-center text-muted-foreground">
        <ChevronDown className="size-4" />
      </button>
      {open && shown.length > 0 && (
        <ul role="listbox" className="absolute left-0 right-0 top-full z-50 mt-1 max-h-60 min-w-[180px] overflow-y-auto rounded-md border border-border bg-popover p-1 shadow-lg">
          {shown.map((item) => (
            <li key={item}>
              <button
                type="button"
                role="option"
                aria-selected={item === value}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => { onChange(item); setOpen(false); setTyped(false); }}
                className={cn("flex w-full items-center justify-between rounded px-2.5 py-2 text-left text-sm hover:bg-secondary", item === value && "font-medium text-primary")}
              >
                {item}
                {item === value && <Check className="size-4" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
