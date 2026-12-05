import * as React from "react";
import {
  Package,
  Pencil,
  IndianRupee,
  Eye,
  EyeOff,
  Calendar,
  Tag,
  Box,
  Copy,
  Check,
  Sparkles,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { SafeImage } from "@/components/ui/safe-image";
import { StatusBadge } from "@/components/admin-table";
import type { ProductItem } from "@/lib/product-api";
import { toast } from "sonner";

interface ProductDetailsDrawerProps {
  product: ProductItem | null;
  open: boolean;
  onClose: () => void;
  onEdit?: (product: ProductItem) => void;
  onToggleActive?: (product: ProductItem) => void;
  isToggling?: boolean;
}

/**
 * Slide-over drawer for viewing complete product specifications and gallery (Rule 1, Rule 2, Rule 3, Rule 4, Rule 6).
 */
export function ProductDetailsDrawer({
  product,
  open,
  onClose,
  onEdit,
  onToggleActive,
  isToggling = false,
}: ProductDetailsDrawerProps) {
  const [selectedImageIndex, setSelectedImageIndex] = React.useState<number>(0);
  const [copiedCode, setCopiedCode] = React.useState(false);

  // Collect all unique non-empty images
  const allImages = React.useMemo(() => {
    if (!product) return [];
    const list = [product.image, ...(product.images || [])].filter(Boolean);
    return Array.from(new Set(list));
  }, [product]);

  // Reset selected image when product changes
  React.useEffect(() => {
    setSelectedImageIndex(0);
  }, [product?.id]);

  if (!product) return null;

  const currentPreview = allImages[selectedImageIndex] || product.image || "";

  const handleCopyCode = async () => {
    if (!product.code) return;
    try {
      await navigator.clipboard.writeText(product.code);
      setCopiedCode(true);
      toast.success(`Copied code ${product.code}`);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      toast.error("Failed to copy product code");
    }
  };

  const formattedDate = (dateStr?: string) => {
    if (!dateStr) return null;
    try {
      return new Date(dateStr).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return null;
    }
  };

  return (
    <Sheet open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <SheetContent
        side="right"
        className="flex flex-col gap-0 p-0 sm:max-w-lg w-full bg-background"
      >
        {/* Header */}
        <SheetHeader className="border-b border-border/80 p-5 bg-card/60 backdrop-blur-sm">
          <div className="flex items-center justify-between gap-2 pr-6">
            <div className="flex items-center gap-2">
              <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Package className="size-5" />
              </span>
              <div>
                <SheetTitle className="text-base font-semibold leading-tight text-foreground">
                  Product Details
                </SheetTitle>
                <SheetDescription className="text-xs text-muted-foreground">
                  View specifications, pricing rules, and photo gallery
                </SheetDescription>
              </div>
            </div>

            <StatusBadge
              on={product.active}
              onLabel="Visible"
              offLabel="Hidden"
            />
          </div>
        </SheetHeader>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Photos Showcase */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                Photos Gallery ({allImages.length || 1})
              </span>
              {allImages.length > 1 && (
                <span className="text-[11px] text-muted-foreground">
                  Photo {selectedImageIndex + 1} of {allImages.length}
                </span>
              )}
            </div>

            {/* Main Preview */}
            <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-border bg-muted/40 shadow-inner flex items-center justify-center">
              <SafeImage
                src={currentPreview}
                alt={product.name}
                className="size-full object-contain p-2 transition-transform duration-300 hover:scale-105"
                fallback={
                  <div className="flex flex-col items-center justify-center text-muted-foreground">
                    <Package className="size-12 stroke-[1.5] opacity-40 mb-1" />
                    <span className="text-xs">No image available</span>
                  </div>
                }
              />

              {/* Cover badge */}
              {selectedImageIndex === 0 && currentPreview && (
                <span className="absolute top-2 left-2 rounded-md bg-primary/90 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-primary-foreground backdrop-blur-sm shadow-sm">
                  Primary Cover
                </span>
              )}
            </div>

            {/* Thumbnail Strip (if multiple photos) */}
            {allImages.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-0.5">
                {allImages.map((img, idx) => (
                  <button
                    key={`${idx}-${img}`}
                    type="button"
                    onClick={() => setSelectedImageIndex(idx)}
                    className={`relative size-14 shrink-0 overflow-hidden rounded-lg border-2 transition-all ${
                      selectedImageIndex === idx
                        ? "border-primary shadow-sm ring-2 ring-primary/20 scale-105"
                        : "border-border/60 opacity-70 hover:opacity-100 hover:border-border"
                    }`}
                  >
                    <SafeImage
                      src={img}
                      alt={`Thumbnail ${idx + 1}`}
                      className="size-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Core Info Card */}
          <div className="rounded-xl border border-border bg-card p-4 space-y-4 shadow-xs">
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-lg font-bold text-foreground leading-snug">
                  {product.name}
                </h3>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2">
                <span className="font-medium text-foreground">{product.category}</span>
                <span>•</span>
                <span>{product.unit}</span>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-border/60 text-xs">
              <div className="space-y-1">
                <span className="text-muted-foreground flex items-center gap-1 font-medium">
                  <Tag className="size-3.5" /> Product Code
                </span>
                <div className="flex items-center gap-1.5">
                  <code className="font-mono font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded text-xs">
                    {product.code || "—"}
                  </code>
                  {product.code && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-6 text-muted-foreground hover:text-foreground"
                      title="Copy product code"
                      onClick={handleCopyCode}
                    >
                      {copiedCode ? (
                        <Check className="size-3 text-success" />
                      ) : (
                        <Copy className="size-3" />
                      )}
                    </Button>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-muted-foreground flex items-center gap-1 font-medium">
                  <Tag className="size-3.5" /> Product No
                </span>
                <span className="font-mono font-semibold text-foreground block">
                  {product.productNo || "—"}
                </span>
              </div>

              <div className="space-y-1">
                <span className="text-muted-foreground flex items-center gap-1 font-medium">
                  <Box className="size-3.5" /> Packaging / Unit
                </span>
                <span className="font-medium text-foreground block">
                  {product.unit}
                </span>
              </div>

              {/* Basic Rate (₹) */}
              <div className="space-y-1">
                <span className="text-muted-foreground flex items-center gap-1 font-medium">
                  <IndianRupee className="size-3.5 text-primary" /> Basic Rate
                </span>
                <span className="font-bold text-foreground block font-mono">
                  ₹{typeof product.basicRate === "number" ? product.basicRate.toFixed(2) : "0.00"}
                </span>
              </div>

              {/* GST Rate (%) */}
              <div className="space-y-1">
                <span className="text-muted-foreground flex items-center gap-1 font-medium">
                  Tax / GST
                </span>
                <span className="font-semibold text-foreground block font-mono">
                  {typeof product.gstRate === "number" ? product.gstRate : 0}% GST
                  <span className="text-[10px] text-muted-foreground ml-1">
                    (₹{((product.basicRate || 0) * (1 + (product.gstRate || 0) / 100)).toFixed(2)} incl.)
                  </span>
                </span>
              </div>

              <div className="space-y-1">
                <span className="text-muted-foreground flex items-center gap-1 font-medium">
                  {product.active ? <Eye className="size-3.5 text-success" /> : <EyeOff className="size-3.5" />}
                  Catalog Status
                </span>
                <span className="font-medium text-foreground block">
                  {product.active ? "Visible in Storefront" : "Hidden from Storefront"}
                </span>
              </div>

              {product.createdAt && (
                <div className="space-y-1">
                  <span className="text-muted-foreground flex items-center gap-1 font-medium">
                    <Calendar className="size-3.5" /> Added Date
                  </span>
                  <span className="font-medium text-foreground block">
                    {formattedDate(product.createdAt) || "—"}
                  </span>
                </div>
              )}
            </div>

            {/* Description */}
            <div className="pt-3 border-t border-border/60 space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Description
              </span>
              <p className="text-xs text-foreground/90 whitespace-pre-line leading-relaxed bg-muted/30 p-3 rounded-lg border border-border/50">
                {product.description?.trim() || "No description provided for this product."}
              </p>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="border-t border-border/80 p-4 bg-card/60 backdrop-blur-sm flex flex-wrap items-center justify-between gap-2">
          {onToggleActive && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isToggling}
              onClick={() => onToggleActive(product)}
              className="text-xs"
            >
              {product.active ? (
                <>
                  <EyeOff className="size-3.5 mr-1.5 text-muted-foreground" />
                  Hide from Store
                </>
              ) : (
                <>
                  <Eye className="size-3.5 mr-1.5 text-success" />
                  Make Visible
                </>
              )}
            </Button>
          )}

          <div className="flex items-center gap-2 ml-auto">
            {onEdit && (
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={() => {
                  onClose();
                  onEdit(product);
                }}
                className="text-xs"
              >
                <Pencil className="size-3.5 mr-1.5" />
                Edit Product
              </Button>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
