import { cn } from "@/lib/utils";

interface ProductNoBadgeProps {
  value: string;
  size?: "xs" | "sm" | "md" | undefined;
  className?: string | undefined;
}

/**
 * Reusable Product No badge using theme tokens exclusively (Rules 3, 4 & 6).
 * - "md" renders the high-contrast pill used over catalog images and product details.
 * - "sm" / "xs" renders a compact inline pill paired beside item codes in carts, reviews, and tables.
 */
export function ProductNoBadge({ value, size = "md", className }: ProductNoBadgeProps) {
  const sizeClass =
    size === "xs"
      ? "rounded border border-primary/30 bg-primary/10 px-1 py-0.5 text-[9px] leading-none text-primary"
      : size === "sm"
      ? "rounded border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-[10px] leading-none text-primary"
      : "rounded-full border border-primary/80 bg-primary px-2.5 py-1 text-xs text-primary-foreground shadow-sm sm:px-3 sm:py-1 sm:text-sm";

  return (
    <span
      title={value}
      className={cn(
        "inline-flex items-center truncate font-mono font-bold tracking-tight shrink-0",
        sizeClass,
        className
      )}
    >
      {value}
    </span>
  );
}

interface ProductCodeBadgesProps {
  code?: string | undefined;
  productNo?: string | undefined;
  size?: "xs" | "sm" | undefined;
  className?: string | undefined;
}

/**
 * Reusable badge pair rendering product item code and product number together wherever product codes appear (Rule 3 & 4).
 */
export function ProductCodeBadges({
  code,
  productNo,
  size = "sm",
  className,
}: ProductCodeBadgesProps) {
  const cleanCode = (code || "").trim();
  const cleanNo = (productNo || "").trim();
  if (!cleanCode && !cleanNo) return null;

  const isDuplicate =
    Boolean(cleanCode && cleanNo) && cleanCode.toLowerCase() === cleanNo.toLowerCase();

  const codeSizeClass =
    size === "xs"
      ? "rounded bg-secondary px-1 py-0.5 text-[9px] leading-none"
      : "rounded border border-border bg-secondary px-1.5 py-0.5 text-[10px] leading-none";

  return (
    <span className={cn("inline-flex flex-wrap items-center gap-1 shrink-0", className)}>
      {cleanCode && (
        <span className={cn("font-mono font-bold text-foreground shrink-0", codeSizeClass)}>
          {cleanCode}
        </span>
      )}
      {cleanNo && !isDuplicate && <ProductNoBadge value={cleanNo} size={size} />}
    </span>
  );
}

