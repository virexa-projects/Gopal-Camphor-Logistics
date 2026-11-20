import * as React from "react";
import { useFormik } from "formik";
import { z } from "zod";
import {
  Package,
  Upload,
  Loader2,
  Trash2,
  Eye,
  EyeOff,
  Sparkles,
  Check,
  Star,
  Plus,
  AlertCircle,
  IndianRupee,
  Percent,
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
import { Input } from "@/components/ui/input";
import { DropdownSelect } from "@/components/ui/dropdown-select";
import { useUploadProductImagesMutation } from "@/hooks/useProducts";
import { toast } from "sonner";
import type { ProductItem, CreateProductPayload, UpdateProductPayload } from "@/lib/product-api";

const COMMON_CATEGORIES = ["Camphor", "Incense", "Pooja essentials", "Dhoop", "Oils"];

// Zod client schema enforcing product details, pricing, and 1 to 6 photos
const productClientSchema = z.object({
  name: z.string().trim().min(2, "Product name must be at least 2 characters"),
  category: z.string().trim().min(2, "Category is required"),
  unit: z.string().trim().min(1, "Pack or unit is required (e.g. 1 jar, 500 ml)"),
  basicRate: z.coerce
    .number({ invalid_type_error: "Basic rate must be a number" })
    .min(0, "Basic rate cannot be negative"),
  gstRate: z.coerce
    .number({ invalid_type_error: "GST rate must be a number" })
    .min(0, "GST must be at least 0%")
    .max(100, "GST cannot exceed 100%"),
  description: z.string().trim().optional(),
  images: z
    .array(z.string().min(1))
    .min(1, "Please choose at least 1 product image (between 1 and 6)")
    .max(6, "Maximum 6 product images allowed"),
  active: z.boolean(),
});

type ProductFormValues = {
  name: string;
  category: string;
  unit: string;
  basicRate: number;
  gstRate: number;
  description: string;
  images: string[];
  active: boolean;
};

export function getDefaultGstRateForCategory(category?: string): number {
  const cat = (category || "").trim().toLowerCase();
  if (cat.includes("camphor") || cat.includes("borneal") || cat.includes("rose water")) return 18;
  if (cat.includes("sambrani") || cat.includes("pooja powder") || cat.includes("pooja tablet")) return 5;
  if (cat.includes("kumkum") || cat.includes("vibuthi")) return 0;
  return 18;
}

const validateWithZod = (schema: z.ZodSchema) => (values: ProductFormValues) => {
  const result = schema.safeParse(values);
  if (result.success) return {};
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as string;
    if (key && !errors[key]) {
      errors[key] = issue.message;
    }
  }
  return errors;
};

interface ProductDrawerProps {
  open: boolean;
  onClose: () => void;
  product?: ProductItem | null;
  onSaveCreate: (payload: CreateProductPayload) => Promise<void>;
  onSaveUpdate: (id: string, payload: UpdateProductPayload) => Promise<void>;
  existingCategories?: string[];
}

/**
 * Slide-over drawer for adding and editing products (Rule 1, Rule 3, Rule 4, Rule 6).
 * Features multi-image choosing method (2 to 6 images) with automatic WebP conversion.
 */
export function ProductDrawer({
  open,
  onClose,
  product,
  onSaveCreate,
  onSaveUpdate,
  existingCategories = [],
}: ProductDrawerProps) {
  const isEditing = Boolean(product);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const uploadMutation = useUploadProductImagesMutation();

  const categories = React.useMemo(() => {
    return Array.from(new Set([...COMMON_CATEGORIES, ...existingCategories])).filter(Boolean);
  }, [existingCategories]);

  // Initial images: collect product image and secondary images
  const initialImages = React.useMemo(() => {
    if (product) {
      const list = [product.image, ...(product.images || [])].filter(Boolean);
      return Array.from(new Set(list)).slice(0, 6);
    }
    return [];
  }, [product]);

  const formik = useFormik<ProductFormValues>({
    enableReinitialize: true,
    initialValues: {
      name: product?.name || "",
      category: product?.category || categories[0] || "Camphor",
      unit: product?.unit || "",
      basicRate: typeof product?.basicRate === "number" ? product.basicRate : 0,
      gstRate:
        typeof product?.gstRate === "number"
          ? product.gstRate
          : getDefaultGstRateForCategory(product?.category || categories[0] || "Camphor"),
      description: product?.description || "",
      images: initialImages,
      active: product?.active ?? true,
    },
    validate: validateWithZod(productClientSchema),
    onSubmit: async (values) => {
      try {
        const coverImage = values.images[0] || "";
        const allImages = values.images;

        if (isEditing && product) {
          await onSaveUpdate(product.id, {
            name: values.name.trim(),
            category: values.category.trim(),
            unit: values.unit.trim(),
            basicRate: Number(values.basicRate) || 0,
            gstRate: Number(values.gstRate) || 0,
            description: values.description.trim() || undefined,
            image: coverImage,
            images: allImages,
            active: values.active,
          });
        } else {
          await onSaveCreate({
            name: values.name.trim(),
            category: values.category.trim(),
            unit: values.unit.trim(),
            basicRate: Number(values.basicRate) || 0,
            gstRate: Number(values.gstRate) || 0,
            description: values.description.trim() || undefined,
            image: coverImage,
            images: allImages,
            active: values.active,
          });
          formik.resetForm();
          if (fileInputRef.current) {
            fileInputRef.current.value = "";
          }
        }
        onClose();
      } catch {
        // Errors handled by TanStack mutation toast
      }
    },
  });

  // Automatically reset form fields when drawer is closed so Add Product always starts fresh
  React.useEffect(() => {
    if (!open) {
      formik.resetForm();
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }, [open]);

  // Handle batch file upload and automatic WebP conversion
  const handleFilesChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFiles = e.target.files;
    if (!rawFiles || rawFiles.length === 0) return;

    const currentImages = formik.values.images;
    const remainingSlots = 6 - currentImages.length;

    if (remainingSlots <= 0) {
      toast.error("Maximum 6 images allowed per product.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const filesArray = Array.from(rawFiles).filter((f) => f.type.startsWith("image/"));
    if (filesArray.length === 0) {
      toast.error("Please select valid image files (JPG, PNG, WebP, etc.).");
      return;
    }

    const filesToUpload = filesArray.slice(0, remainingSlots);

    try {
      const result = await uploadMutation.mutateAsync(filesToUpload);
      const newUrls = result.data.urls;
      const combined = [...currentImages, ...newUrls].slice(0, 6);
      formik.setFieldValue("images", combined);
      toast.success(
        `${newUrls.length} image${newUrls.length > 1 ? "s" : ""} converted to WebP successfully!`
      );
    } catch (err: any) {
      toast.error(err.message || "Failed to upload and convert images");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // Remove photo by index
  const handleRemovePhoto = (index: number) => {
    const updated = formik.values.images.filter((_, i) => i !== index);
    formik.setFieldValue("images", updated);
  };

  // Move photo to position 0 (Set as Cover / Main Photo)
  const handleSetCoverPhoto = (index: number) => {
    if (index === 0) return;
    const selected = formik.values.images[index]!;
    const remaining = formik.values.images.filter((_, i) => i !== index);
    formik.setFieldValue("images", [selected, ...remaining]);
    toast.success("Main cover photo updated");
  };

  const imageCount = formik.values.images.length;
  const isImageCountValid = imageCount >= 1 && imageCount <= 6;

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="flex flex-col sm:max-w-xl w-full overflow-y-auto">
        <SheetHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <Package className="size-5" />
            </span>
            <div>
              <SheetTitle className="text-base font-bold text-foreground">
                {isEditing ? `Edit Product (${product?.code || "Item"})` : "Add New Catalog Product"}
              </SheetTitle>
              <SheetDescription className="text-xs text-muted-foreground mt-0.5">
                {isEditing
                  ? "Update product specifications, multi-image gallery (1 to 6), and packaging."
                  : "Register a product into the centralized catalog with 1 to 6 WebP photos."}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <form onSubmit={formik.handleSubmit} className="flex-1 space-y-4 pt-4">
          {/* Multi-Image Choosing Section (1 to 6 images) */}
          <div className="rounded-lg border border-border bg-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                Product Photos ({imageCount}/6)
              </label>
              <span
                className={`text-[11px] font-medium px-2 py-0.5 rounded-full flex items-center gap-1 ${
                  isImageCountValid
                    ? "bg-success/10 text-success border border-success/20"
                    : "bg-amber-500/10 text-amber-500 border border-amber-500/20"
                }`}
              >
                {isImageCountValid ? (
                  <><Check className="size-3" /> Valid ({imageCount}/6 photos)</>
                ) : (
                  <><AlertCircle className="size-3" /> At least 1 photo required</>
                )}
              </span>
            </div>

            {uploadMutation.isPending && (
              <div className="flex items-center gap-2 rounded-md bg-primary/10 px-3 py-2 text-xs text-primary">
                <Loader2 className="size-3.5 animate-spin" />
                Converting images to WebP format via Sharp...
              </div>
            )}

            {/* Gallery Grid */}
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-3">
              {formik.values.images.map((src, index) => (
                <div
                  key={`${index}-${src}`}
                  className="group relative aspect-square overflow-hidden rounded-lg border-2 border-border bg-muted/30 shadow-sm transition-all hover:border-primary/50"
                >
                  <SafeImage src={src} alt={`Product ${index + 1}`} className="size-full object-cover" />
                  {index === 0 ? (
                    <span className="absolute inset-x-0 bottom-0 bg-primary/95 py-0.5 text-center text-[10px] font-bold uppercase tracking-wider text-primary-foreground shadow">
                      Cover Photo
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSetCoverPhoto(index)}
                      className="absolute bottom-1 left-1 flex items-center gap-1 rounded bg-background/90 px-1.5 py-0.5 text-[10px] font-medium text-foreground opacity-90 shadow backdrop-blur transition hover:bg-primary hover:text-primary-foreground"
                      title="Set as Main Cover Photo"
                    >
                      <Star className="size-3" /> Set Main
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRemovePhoto(index)}
                    className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-destructive text-destructive-foreground opacity-90 shadow transition hover:opacity-100"
                    title="Remove this photo"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </div>
              ))}

              {imageCount < 6 && (
                <button
                  type="button"
                  disabled={uploadMutation.isPending}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-input bg-background/50 p-2 text-muted-foreground transition hover:border-primary hover:bg-primary/5 hover:text-primary"
                >
                  <Plus className="size-5" />
                  <span className="text-[11px] font-semibold">Add Photo</span>
                  <span className="text-[10px] opacity-70">({imageCount}/6)</span>
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*"
              onChange={handleFilesChange}
              className="hidden"
              id="multi-product-images-upload"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-2 text-xs"
                disabled={uploadMutation.isPending || imageCount >= 6}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="size-3.5" />
                Upload device photos (Auto WebP)
              </Button>
              <p className="text-[11px] text-muted-foreground">Select between 1 and 6 photos</p>
            </div>

            {formik.touched.images && formik.errors.images && (
              <p className="text-xs text-destructive">{formik.errors.images as string}</p>
            )}
          </div>

          {/* Product Name */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Product Name <span className="text-destructive">*</span>
            </label>
            <Input
              name="name"
              placeholder="e.g. Camphor Tablets 50g"
              value={formik.values.name}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              className="mt-1.5 h-10"
            />
            {formik.touched.name && formik.errors.name && (
              <p className="mt-1 text-xs text-destructive">{formik.errors.name}</p>
            )}
          </div>

          {/* Category & Unit Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Category <span className="text-destructive">*</span>
              </label>
              <div className="mt-1.5 flex gap-1.5">
                <DropdownSelect
                  name="category"
                  value={formik.values.category}
                  onChange={(val) => {
                    formik.setFieldValue("category", val);
                    if (!isEditing) {
                      formik.setFieldValue("gstRate", getDefaultGstRateForCategory(val));
                    }
                  }}
                  onBlur={() => formik.setFieldTouched("category", true)}
                  options={categories}
                  placeholder="Select or type category..."
                  searchPlaceholder="Search or type new category..."
                  error={formik.touched.category && formik.errors.category ? formik.errors.category : undefined}
                />
              </div>
              {formik.touched.category && formik.errors.category && (
                <p className="mt-1 text-xs text-destructive">{formik.errors.category}</p>
              )}
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Pack or Unit <span className="text-destructive">*</span>
              </label>
              <Input
                name="unit"
                placeholder="e.g. 1 jar, 1 box, 500 ml"
                value={formik.values.unit}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                className="mt-1.5 h-10"
              />
              {formik.touched.unit && formik.errors.unit && (
                <p className="mt-1 text-xs text-destructive">{formik.errors.unit}</p>
              )}
            </div>
          </div>

          {/* Basic Rate & GST Rate (Rule 1 & Rule 9) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* Basic Rate */}
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Basic Rate (₹) <span className="text-destructive">*</span>
              </label>
              <div className="relative mt-1.5">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground text-sm font-semibold">
                  ₹
                </span>
                <Input
                  name="basicRate"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={formik.values.basicRate}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  className="pl-8 h-10 font-mono"
                />
              </div>
              {formik.touched.basicRate && formik.errors.basicRate && (
                <p className="mt-1 text-xs text-destructive">{formik.errors.basicRate}</p>
              )}
              <p className="mt-1 text-[11px] text-muted-foreground">
                Base price excluding taxes
                {Number(formik.values.basicRate) > 0 && (
                  <span className="font-semibold text-foreground ml-1 font-mono">
                    (₹{(Number(formik.values.basicRate) * (1 + (Number(formik.values.gstRate) || 0) / 100)).toFixed(2)} with GST)
                  </span>
                )}
              </p>
            </div>

            {/* GST Rate */}
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                GST Rate (%) <span className="text-destructive">*</span>
              </label>
              <div className="relative mt-1.5">
                <Input
                  name="gstRate"
                  type="number"
                  step="0.5"
                  min="0"
                  max="100"
                  placeholder="12"
                  value={formik.values.gstRate}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  className="pr-8 h-10 font-mono"
                />
                <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-muted-foreground text-sm font-semibold">
                  %
                </span>
              </div>
              {formik.touched.gstRate && formik.errors.gstRate && (
                <p className="mt-1 text-xs text-destructive">{formik.errors.gstRate}</p>
              )}
              <p className="mt-1 text-[11px] text-muted-foreground">Applicable tax percentage</p>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Description <span className="text-[11px] font-normal lowercase">(optional)</span>
            </label>
            <textarea
              name="description"
              rows={2}
              placeholder="e.g. Pure refined camphor · devotional pooja use"
              value={formik.values.description}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              className="mt-1.5 w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-ring"
            />
            {formik.touched.description && formik.errors.description && (
              <p className="mt-1 text-xs text-destructive">{formik.errors.description}</p>
            )}
          </div>

          {/* Catalog Visibility Status */}
          <div className="rounded-md border border-border bg-card p-3 flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                {formik.values.active ? (
                  <Eye className="size-4 text-success" />
                ) : (
                  <EyeOff className="size-4 text-muted-foreground" />
                )}
                Catalog Visibility
              </span>
              <p className="text-[11px] text-muted-foreground">
                {formik.values.active
                  ? "Visible — available for field sales representatives during order booking"
                  : "Hidden — excluded from mobile order entry list"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => formik.setFieldValue("active", !formik.values.active)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                formik.values.active ? "bg-primary" : "bg-muted"
              }`}
            >
              <span
                className={`pointer-events-none inline-block size-5 transform rounded-full bg-background shadow-lg ring-0 transition duration-200 ease-in-out ${
                  formik.values.active ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* Actions */}
          <div className="border-t border-border pt-4 flex items-center justify-end gap-2.5">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={formik.isSubmitting || uploadMutation.isPending || !isImageCountValid}
              className="gap-2"
            >
              {formik.isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Check className="size-4" />
                  {isEditing ? "Update Product" : "Create Product"}
                </>
              )}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
