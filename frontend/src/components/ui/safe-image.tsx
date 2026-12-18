import * as React from "react";
import { ImageOff, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { resolveUploadUrl } from "@/lib/config";

export interface SafeImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallback?: React.ReactNode;
  fallbackIcon?: "image" | "user" | "none";
  fallbackClassName?: string;
  fallbackText?: string;
}

const MISSING_PLACEHOLDER_PATTERNS = [
  "/uploads/products/gopal-camphor-original.webp",
  "/uploads/products/gk-prd-",
];

/**
 * Universal safe image component with graceful fallback when URL is missing or fails to load (Rule 1, Rule 3).
 * Prevents broken image icons and browser alt text overflow across all devices and network conditions.
 */
export function SafeImage({
  src,
  alt = "",
  className,
  fallback,
  fallbackIcon = "image",
  fallbackClassName,
  fallbackText,
  onError,
  ...props
}: SafeImageProps) {
  const [hasError, setHasError] = React.useState(false);
  const rawSrc = typeof src === "string" ? src.trim() : "";
  const isKnownMissingPlaceholder =
    !rawSrc || MISSING_PLACEHOLDER_PATTERNS.some((pattern) => rawSrc.includes(pattern));
  const resolvedSrc = isKnownMissingPlaceholder ? "" : resolveUploadUrl(rawSrc);

  React.useEffect(() => {
    setHasError(false);
  }, [resolvedSrc]);

  // If no source or failed to load
  if (!resolvedSrc || hasError) {
    if (fallback !== undefined) {
      return <>{fallback}</>;
    }

    if (fallbackIcon === "none") {
      return null;
    }

    return (
      <div
        className={cn(
          "flex size-full items-center justify-center rounded-lg border border-border bg-muted/30 text-muted-foreground/60 transition-colors select-none",
          fallbackClassName,
          className
        )}
        title={alt ? `${alt} (No image)` : "No image available"}
        aria-label={alt ? `${alt} (No image)` : "No image available"}
      >
        {fallbackIcon === "user" ? (
          <User className="size-1/2 opacity-60" />
        ) : (
          <div className="flex flex-col items-center justify-center gap-0.5 p-1 text-center">
            <ImageOff className="size-5 opacity-60" />
            {fallbackText && (
              <span className="text-[10px] font-medium leading-tight opacity-75">{fallbackText}</span>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      onError={(e) => {
        setHasError(true);
        onError?.(e);
      }}
      className={className}
      {...props}
    />
  );
}

