import React, { useState, useEffect } from "react";
import { Minus, Plus } from "lucide-react";

export interface QuantityStepperProps {
  label: string;
  value: number;
  onChange: (next: number) => void;
  className?: string;
  min?: number;
  max?: number;
}

/**
 * Reusable Quantity Stepper Component with Manual Input (Rule 3).
 * Matches exact UI: Circular Minus Button + Rectangular Input Box + Circular Plus Button.
 */
export function QuantityStepper({
  label,
  value,
  onChange,
  className = "",
  min = 0,
  max = 99999,
}: QuantityStepperProps) {
  const [inputValue, setInputValue] = useState(String(value));

  // Sync internal state when parent value changes
  useEffect(() => {
    setInputValue(String(value));
  }, [value]);

  const commitValue = (val: string) => {
    const parsed = parseInt(val.replace(/\D/g, ""), 10);
    if (isNaN(parsed)) {
      setInputValue(String(value));
      return;
    }
    const clamped = Math.max(min, Math.min(max, parsed));
    setInputValue(String(clamped));
    if (clamped !== value) {
      onChange(clamped);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const clean = e.target.value.replace(/\D/g, "");
    setInputValue(clean);
    if (clean !== "") {
      const num = parseInt(clean, 10);
      if (!isNaN(num) && num >= min && num <= max) {
        onChange(num);
      }
    }
  };

  const handleBlur = () => {
    if (inputValue === "") {
      commitValue("0");
    } else {
      commitValue(inputValue);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.currentTarget.blur();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const next = Math.min(max, value + 1);
      onChange(next);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = Math.max(min, value - 1);
      onChange(next);
    }
  };

  return (
    <div
      className={`inline-flex items-center gap-2 shrink-0 ${className}`}
      aria-label={`${label} quantity`}
    >
      {/* Circular Minus Button */}
      <button
        type="button"
        className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border/80 bg-background text-foreground/80 hover:bg-muted hover:text-foreground active:scale-95 transition-all cursor-pointer shadow-xs"
        aria-label={`Remove one ${label}`}
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        <Minus className="size-3.5 stroke-[2]" />
      </button>

      {/* Middle Rectangular Input Box */}
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label={`${label} quantity`}
        value={inputValue}
        onChange={handleInputChange}
        onBlur={handleBlur}
        onFocus={(e) => {
          const input = e.target;
          const len = input.value.length;
          input.setSelectionRange(len, len);
        }}
        onKeyDown={handleKeyDown}
        className="h-8 w-16 sm:w-20 rounded-md border border-border/80 bg-background px-2 text-center text-sm font-semibold tabular-nums text-foreground shadow-xs transition-colors focus:border-primary/50 focus:outline-none focus:ring-1 focus:ring-primary/30 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
      />

      {/* Circular Plus Button */}
      <button
        type="button"
        className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border/80 bg-background text-foreground/80 hover:bg-muted hover:text-foreground active:scale-95 transition-all cursor-pointer shadow-xs"
        aria-label={`Add one ${label}`}
        onClick={() => onChange(Math.min(max, value + 1))}
      >
        <Plus className="size-3.5 stroke-[2]" />
      </button>
    </div>
  );
}
