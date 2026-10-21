import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.ComponentProps<"input"> {
  error?: string | undefined;
  containerClassName?: string;
  startAdornment?: React.ReactNode;
  endAdornment?: React.ReactNode;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      containerClassName,
      type,
      error,
      startAdornment,
      endAdornment,
      ...props
    },
    ref,
  ) => {
    const hasAdornment = Boolean(startAdornment || endAdornment);

    const inputCore = (
      <input
        type={type}
        className={cn(
          "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          hasAdornment
            ? "h-full flex-1 border-0 bg-transparent px-2 py-0 shadow-none outline-none focus-visible:ring-0"
            : className,
          error && !hasAdornment && "border-destructive focus-visible:ring-destructive",
        )}
        ref={ref}
        aria-invalid={!!error}
        {...props}
      />
    );

    const fieldElement = hasAdornment ? (
      <div
        className={cn(
          "flex h-9 w-full items-center rounded-md border border-input bg-background focus-within:ring-1 focus-within:ring-ring",
          error && "border-destructive focus-within:ring-destructive",
          className,
        )}
      >
        {startAdornment}
        {inputCore}
        {endAdornment}
      </div>
    ) : (
      inputCore
    );

    if (!error && !containerClassName) {
      return fieldElement;
    }

    return (
      <div className={cn("w-full", containerClassName)}>
        {fieldElement}
        {error && (
          <p role="alert" className="mt-1 text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
    );
  },
);
Input.displayName = "Input";

export { Input };
