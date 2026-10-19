import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface QuantityStepperProps {
  label: string;
  value: number;
  onChange: (next: number) => void;
  className?: string;
}

/**
 * Reusable Quantity Stepper Component (Rule 3).
 */
export function QuantityStepper({
  label,
  value,
  onChange,
  className = "",
}: QuantityStepperProps) {
  return (
    <div
      className={`flex h-8 w-[92px] shrink-0 items-center justify-between overflow-hidden rounded-full border border-primary/30 bg-primary/10 text-primary ${className}`}
      aria-label={`${label} quantity`}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-7 shrink-0 rounded-none hover:bg-primary/15 hover:text-primary cursor-pointer"
        aria-label={`Remove one ${label}`}
        onClick={() => onChange(Math.max(0, value - 1))}
      >
        <Minus className="size-3.5" />
      </Button>
      <span className="min-w-0 flex-1 text-center text-xs font-bold tabular-nums">
        {value}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-7 shrink-0 rounded-none hover:bg-primary/15 hover:text-primary cursor-pointer"
        aria-label={`Add one ${label}`}
        onClick={() => onChange(value + 1)}
      >
        <Plus className="size-3.5" />
      </Button>
    </div>
  );
}
