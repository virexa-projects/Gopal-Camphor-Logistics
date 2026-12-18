import React, { useState, useEffect, useRef } from "react";
import { Minus, Plus } from "lucide-react";
import { parseDecimalQty, sanitizeDecimalInput, stepQty } from "@/lib/quantity";

export interface QuantityStepperProps {
  label: string;
  value: number;
  onChange: (next: number) => void;
  className?: string;
  min?: number;
  max?: number;
  variant?: "default" | "card";
}

/**
 * Reusable Quantity Stepper Component with Decimal Manual Input (Rule 3).
 * Supports default circular steppers (cart/review) and full-width Swiggy-style inline card steppers.
 */
export function QuantityStepper({
  label,
  value,
  onChange,
  className = "",
  min = 0,
  max = 99999,
  variant = "default",
}: QuantityStepperProps) {
  const [inputValue, setInputValue] = useState(String(value));
  const inputRefStr = useRef(inputValue);
  inputRefStr.current = inputValue;

  // Sync internal text only when external numeric value diverges from what the user is typing
  useEffect(() => {
    const curStr = inputRefStr.current;
    if (curStr.endsWith(".") || curStr === "") {
      if (parseDecimalQty(curStr) === value) return;
    }
    if (parseDecimalQty(curStr) !== value) {
      setInputValue(String(value));
    }
  }, [value]);

  const commitValue = (val: string) => {
    const parsed = parseDecimalQty(val);
    if (parsed === null) {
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
    const clean = sanitizeDecimalInput(e.target.value);
    setInputValue(clean);
    if (clean !== "" && !clean.endsWith(".")) {
      const num = parseDecimalQty(clean);
      if (num !== null && num >= min && num <= max && num !== value) {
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
      onChange(stepQty(value, 1, min, max));
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      onChange(stepQty(value, -1, min, max));
    }
  };

  if (variant === "card") {
    return (
      <div
        className={`flex h-8 sm:h-9 w-full min-w-0 items-center overflow-hidden rounded-lg border border-primary/50 bg-primary/5 shadow-2xs ${className}`}
        aria-label={`${label} quantity`}
      >
        <button
          type="button"
          className="flex h-full w-8 sm:w-9 shrink-0 items-center justify-center text-primary hover:bg-primary/15 active:scale-95 transition-colors cursor-pointer"
          aria-label={`Remove one ${label}`}
          onClick={() => onChange(stepQty(value, -1, min, max))}
        >
          <Minus className="size-3.5 stroke-[2.25]" />
        </button>

        <input
          type="text"
          inputMode="decimal"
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
          className="h-full min-w-0 flex-1 border-x border-primary/20 bg-background px-1 text-center text-xs sm:text-sm font-bold tabular-nums text-foreground focus:outline-none focus:ring-1 focus:ring-inset focus:ring-primary/40 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        />

        <button
          type="button"
          className="flex h-full w-8 sm:w-9 shrink-0 items-center justify-center bg-primary text-primary-foreground hover:bg-primary/90 active:scale-95 transition-colors cursor-pointer"
          aria-label={`Add one ${label}`}
          onClick={() => onChange(stepQty(value, 1, min, max))}
        >
          <Plus className="size-3.5 stroke-[2.25]" />
        </button>
      </div>
    );
  }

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
        onClick={() => onChange(stepQty(value, -1, min, max))}
      >
        <Minus className="size-3.5 stroke-[2]" />
      </button>

      {/* Middle Rectangular Input Box */}
      <input
        type="text"
        inputMode="decimal"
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
        onClick={() => onChange(stepQty(value, 1, min, max))}
      >
        <Plus className="size-3.5 stroke-[2]" />
      </button>
    </div>
  );
}
