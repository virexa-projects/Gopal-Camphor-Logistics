import { cn } from "@/lib/utils";

interface ProductNoBadgeProps {
  value: string;
  className?: string;
}

/**
 * Reusable high-visibility Product No badge using primary theme tokens (Rules 3, 4 & 6).
 */
export function ProductNoBadge({ value, className }: ProductNoBadgeProps) {
  return (
    <span
      title={value}
      className={cn(
        "inline-flex items-center truncate rounded-full border border-primary/80 bg-primary px-2.5 py-1 font-mono text-xs font-bold tracking-tight text-primary-foreground shadow-sm sm:px-3 sm:py-1 sm:text-sm",
        className
      )}
    >
      {value}
    </span>
  );
}

