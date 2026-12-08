import * as React from "react";
import { useFormik } from "formik";
import { z } from "zod";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { validateWithZod } from "@/lib/zod-formik";
import { Store as StoreIcon, Save, Plus, Loader2, ArrowLeft } from "lucide-react";
import { DropdownSelect } from "@/components/ui/dropdown-select";
import type { StoreItem, CreateStorePayload, UpdateStorePayload } from "@/lib/store-api";
import { useQuickAddLocationMutation } from "@/hooks/useLocations";
import { useStoreLocations } from "@/hooks/useStoreLocations";
import { StorePreviewContent } from "@/components/store-preview-content";

const storeClientSchema = z.object({
  name: z
    .string({ required_error: "Store name is required" })
    .trim()
    .min(2, "Store name must be at least 2 characters")
    .max(120, "Store name cannot exceed 120 characters"),
  area: z
    .string({ required_error: "Area / locality is required" })
    .trim()
    .min(2, "Area must be at least 2 characters")
    .max(120, "Area cannot exceed 120 characters"),
  city: z
    .string({ required_error: "City is required" })
    .trim()
    .min(2, "City must be at least 2 characters")
    .max(80, "City cannot exceed 80 characters"),
  state: z
    .string({ required_error: "State is required" })
    .trim()
    .min(2, "State must be at least 2 characters")
    .max(80, "State cannot exceed 80 characters"),
  district: z
    .string({ required_error: "District is required" })
    .trim()
    .min(2, "District is required")
    .max(80, "District cannot exceed 80 characters"),
  address: z.string().trim().max(255).optional(),
  contactPhone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s()]*$/, "Please enter a valid phone number")
    .max(20, "Phone cannot exceed 20 characters")
    .optional(),
  gst: z
    .string()
    .trim()
    .max(20, "GSTIN cannot exceed 20 characters")
    .optional(),
  type: z.enum(["agency", "store"]),
  status: z.enum(["active", "inactive"]),
  camphorDiscount: z.coerce.number().min(0, "Camphor discount cannot be negative").max(100, "Discount cannot exceed 100%").optional().default(0),
  otherDiscount: z.coerce.number().min(0, "Other product discount cannot be negative").max(100, "Discount cannot exceed 100%").optional().default(0),
});

type StoreFormValues = z.infer<typeof storeClientSchema>;

interface StoreDrawerProps {
  open: boolean;
  store: StoreItem | null;
  initialMode?: "preview" | "edit";
  onClose: () => void;
  onSaveCreate: (data: CreateStorePayload) => Promise<void>;
  onSaveUpdate: (id: string, data: UpdateStorePayload) => Promise<void>;
  isPending: boolean;
  sampleStates?: readonly string[] | undefined;
  sampleCities?: readonly string[] | undefined;
  sampleDistricts?: readonly string[] | undefined;
}

/**
 * Reusable side Drawer component for creating and editing Store outlets (Rule 3).
 * Built with Radix Sheet, Formik, and Zod validation. Supports dynamic State, City, and District entries.
 */
export function StoreDrawer({
  open,
  store,
  initialMode = "preview",
  onClose,
  onSaveCreate,
  onSaveUpdate,
  isPending,
  sampleStates = [],
  sampleCities = [],
  sampleDistricts = [],
}: StoreDrawerProps) {
  const isEditing = !!store;
  const quickAddLocationMutation = useQuickAddLocationMutation();
  const {
    states: masterStates,
    districts: masterDistricts,
    cities: masterCities,
    districtsByState,
    citiesByDistrict,
    citiesByState,
  } = useStoreLocations();

  const [extraStates, setExtraStates] = React.useState<string[]>([]);
  const [extraCities, setExtraCities] = React.useState<string[]>([]);
  const [extraDistricts, setExtraDistricts] = React.useState<string[]>([]);
  const [isEditMode, setIsEditMode] = React.useState(false);

  React.useEffect(() => {
    if (!open) {
      setIsEditMode(false);
    } else if (!store || initialMode === "edit") {
      setIsEditMode(true);
    } else {
      setIsEditMode(false);
    }
  }, [open, store, initialMode]);

  const statesList = React.useMemo(() => {
    const list = [...(masterStates || []), ...(sampleStates || []), ...extraStates];
    return Array.from(new Set(list)).filter(Boolean).sort();
  }, [masterStates, sampleStates, extraStates]);

  const formik = useFormik<StoreFormValues>({
    enableReinitialize: true,
    initialValues: {
      name: store?.name || "",
      area: store?.area || "",
      city: store?.city || "",
      state: store?.state || "",
      district: store?.district || "",
      address: store?.address || "",
      contactPhone: store?.contactPhone || "",
      gst: store?.gst || "",
      type: store?.type || "store",
      status: store?.status || "active",
      camphorDiscount: store?.camphorDiscount ?? 0,
      otherDiscount: store?.otherDiscount ?? store?.otherProductDiscount ?? 0,
    },
    validate: validateWithZod(storeClientSchema),
    onSubmit: async (values) => {
      try {
        // Auto-save location hierarchy to Master Location DB (ignore duplicates/non-fatal errors)
        await quickAddLocationMutation
          .mutateAsync({
            state: values.state.trim(),
            district: values.district?.trim() || null,
            city: values.city.trim(),
          })
          .catch(() => {});

        if (isEditing && store) {
          await onSaveUpdate(store.id, {
            name: values.name.trim(),
            area: values.area.trim(),
            city: values.city.trim(),
            state: values.state.trim(),
            district: values.district.trim(),
            address: values.address?.trim() || "",
            contactPhone: values.contactPhone?.trim() || "",
            gst: values.gst?.trim().toUpperCase() || "",
            type: values.type,
            status: values.status,
            camphorDiscount: Number(values.camphorDiscount) || 0,
            otherDiscount: Number(values.otherDiscount) || 0,
            otherProductDiscount: Number(values.otherDiscount) || 0,
          });
        } else {
          await onSaveCreate({
            name: values.name.trim(),
            area: values.area.trim(),
            city: values.city.trim(),
            state: values.state.trim(),
            district: values.district.trim(),
            address: values.address?.trim() || "",
            contactPhone: values.contactPhone?.trim() || "",
            gst: values.gst?.trim().toUpperCase() || "",
            type: values.type,
            status: values.status,
            camphorDiscount: Number(values.camphorDiscount) || 0,
            otherDiscount: Number(values.otherDiscount) || 0,
            otherProductDiscount: Number(values.otherDiscount) || 0,
          });
        }
        onClose();
      } catch (error) {
        console.error("Store submit error:", error);
      }
    },
  });

  const currentState = formik.values.state?.trim();
  const currentDistrict = formik.values.district?.trim();

  const findCaseMatch = <T,>(record: Record<string, T> | undefined, target?: string): T | undefined => {
    if (!record || !target) return undefined;
    const lower = target.toLowerCase();
    const key = Object.keys(record).find((k) => k.toLowerCase() === lower);
    return key ? record[key] : undefined;
  };

  const districtsList = React.useMemo(() => {
    const matched = findCaseMatch(districtsByState, currentState);
    const list = matched
      ? [...matched, ...extraDistricts]
      : [...(masterDistricts || []), ...(sampleDistricts || []), ...extraDistricts];
    return Array.from(new Set(list)).filter(Boolean).sort();
  }, [currentState, districtsByState, masterDistricts, sampleDistricts, extraDistricts]);

  const citiesList = React.useMemo(() => {
    const byDist = findCaseMatch(citiesByDistrict, currentDistrict);
    const byState = findCaseMatch(citiesByState, currentState);
    const list = byDist
      ? [...byDist, ...extraCities]
      : byState
        ? [...byState, ...extraCities]
        : [...(masterCities || []), ...(sampleCities || []), ...extraCities];
    return Array.from(new Set(list)).filter(Boolean).sort();
  }, [currentState, currentDistrict, citiesByDistrict, citiesByState, masterCities, sampleCities, extraCities]);

  const resetStoreForm = formik.resetForm;

  // Automatically reset form fields when drawer is closed so Add Outlet starts clean
  React.useEffect(() => {
    if (!open) {
      resetStoreForm();
      setExtraStates([]);
      setExtraCities([]);
      setExtraDistricts([]);
    }
  }, [open, resetStoreForm]);

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="flex flex-col sm:max-w-md w-full overflow-y-auto">
        <SheetHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <StoreIcon className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <SheetTitle className="text-base font-bold text-foreground truncate">
                  {isEditing ? (isEditMode ? `Edit ${store?.name}` : store?.name) : "Add New Store Outlet"}
                </SheetTitle>
                {store?.code && (
                  <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-bold text-foreground border border-border shrink-0">
                    {store.code}
                  </span>
                )}
              </div>
              <SheetDescription className="text-xs text-muted-foreground mt-0.5">
                {isEditing
                  ? isEditMode
                    ? "Update store details, locations, contact info, and discount rates."
                    : [store?.district ? `${store.district} dist.` : null, store?.city, store?.state].filter(Boolean).join(" · ") || "Store details preview"
                  : "Register an authorized agency or store outlet."}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        {store && !isEditMode ? (
          <div className="flex-1 py-4">
            <StorePreviewContent
              store={store}
              onEdit={() => setIsEditMode(true)}
              onClose={onClose}
            />
          </div>
        ) : (
          <form onSubmit={formik.handleSubmit} noValidate className="flex-1 space-y-4 py-4">
          {/* Store Name */}
          <div>
            <label htmlFor="store-name" className="block text-xs font-semibold text-muted-foreground mb-1">
              Store / Outlet Name <span className="text-destructive">*</span>
            </label>
            <Input
              id="store-name"
              name="name"
              value={formik.values.name}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              placeholder="e.g. DMart or Sri Murugan Stores"
              error={formik.touched.name && formik.errors.name ? formik.errors.name : undefined}
            />
          </div>

          {/* State & District (Creatable Dropdowns) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* State Selection */}
            <div>
              <label htmlFor="store-state" className="block text-xs font-semibold text-muted-foreground mb-1">
                State <span className="text-destructive">*</span>
              </label>
              <DropdownSelect
                id="store-state"
                name="state"
                value={formik.values.state}
                onChange={(val) => {
                  formik.setFieldValue("state", val);
                  const validDistricts = val && districtsByState[val] ? districtsByState[val] : [];
                  if (formik.values.district && !validDistricts.includes(formik.values.district)) {
                    formik.setFieldValue("district", "");
                  }
                }}
                onBlur={() => formik.setFieldTouched("state", true)}
                options={statesList}
                placeholder="Select state..."
                searchPlaceholder="Search or type new state..."
                creatable={true}
                onCreateOption={(newVal) => {
                  setExtraStates((prev) => [...prev, newVal]);
                  formik.setFieldValue("state", newVal);
                }}
                error={formik.touched.state && formik.errors.state ? formik.errors.state : undefined}
              />
            </div>

            {/* District Selection */}
            <div>
              <label htmlFor="store-district" className="block text-xs font-semibold text-muted-foreground mb-1">
                District <span className="text-destructive">*</span>
              </label>
              <DropdownSelect
                id="store-district"
                name="district"
                value={formik.values.district || ""}
                onChange={(val) => formik.setFieldValue("district", val)}
                onBlur={() => formik.setFieldTouched("district", true)}
                options={districtsList}
                placeholder="Select district..."
                searchPlaceholder="Search or type new district..."
                creatable={true}
                onCreateOption={(newVal) => {
                  setExtraDistricts((prev) => [...prev, newVal]);
                  formik.setFieldValue("district", newVal);
                }}
                error={formik.touched.district && formik.errors.district ? formik.errors.district : undefined}
              />
            </div>
          </div>

          {/* City & Area (Two Column Layout) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* City Selection (Creatable Dropdown) */}
            <div>
              <label htmlFor="store-city" className="block text-xs font-semibold text-muted-foreground mb-1">
                City <span className="text-destructive">*</span>
              </label>
              <DropdownSelect
                id="store-city"
                name="city"
                value={formik.values.city}
                onChange={(val) => formik.setFieldValue("city", val)}
                onBlur={() => formik.setFieldTouched("city", true)}
                options={citiesList}
                placeholder="Select city..."
                searchPlaceholder="Search or type new city..."
                creatable={true}
                onCreateOption={(newVal) => {
                  setExtraCities((prev) => [...prev, newVal]);
                  formik.setFieldValue("city", newVal);
                }}
                error={formik.touched.city && formik.errors.city ? formik.errors.city : undefined}
              />
            </div>

            <div>
              <label htmlFor="store-area" className="block text-xs font-semibold text-muted-foreground mb-1">
                Area / Locality <span className="text-destructive">*</span>
              </label>
              <Input
                id="store-area"
                name="area"
                value={formik.values.area}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                placeholder="e.g. Peelamedu"
                error={formik.touched.area && formik.errors.area ? formik.errors.area : undefined}
              />
            </div>
          </div>

          {/* Address / Street */}
          <div>
            <label htmlFor="store-address" className="block text-xs font-semibold text-muted-foreground mb-1">
              Address / Street <span className="text-[11px] font-normal text-muted-foreground">(Optional)</span>
            </label>
            <Input
              id="store-address"
              name="address"
              value={formik.values.address}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              placeholder="e.g. 42 Main Bazaar, Peelamedu"
              className="text-xs"
              error={formik.touched.address && formik.errors.address ? formik.errors.address : undefined}
            />
          </div>

          {/* Store Type & Status */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="store-type" className="block text-xs font-semibold text-muted-foreground mb-1">
                Store Type <span className="text-destructive">*</span>
              </label>
              <DropdownSelect
                id="store-type"
                name="type"
                value={formik.values.type || "store"}
                onChange={(val) => formik.setFieldValue("type", val)}
                onBlur={() => formik.setFieldTouched("type", true)}
                options={[
                  { value: "agency", label: "Agency" },
                  { value: "store", label: "Store" },
                ]}
                placeholder="Select type..."
                searchPlaceholder="Search type..."
                searchable={true}
                creatable={false}
                triggerClassName="h-10 text-sm bg-background border-input"
              />
            </div>
            <div>
              <label htmlFor="store-status" className="block text-xs font-semibold text-muted-foreground mb-1">
                Status
              </label>
              <DropdownSelect
                id="store-status"
                name="status"
                value={formik.values.status || "active"}
                onChange={(val) => formik.setFieldValue("status", val)}
                onBlur={() => formik.setFieldTouched("status", true)}
                options={[
                  { value: "active", label: "Active" },
                  { value: "inactive", label: "Inactive" },
                ]}
                placeholder="Select status..."
                searchPlaceholder="Search status..."
                searchable={true}
                creatable={false}
                triggerClassName="h-10 text-sm bg-background border-input"
              />
            </div>
          </div>

          {/* Custom Category Discounts: Camphor & Other Products */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="store-camphor-discount" className="block text-xs font-semibold text-muted-foreground mb-1">
                Camphor Discount (%)
              </label>
              <Input
                id="store-camphor-discount"
                name="camphorDiscount"
                type="number"
                min={0}
                max={100}
                step="any"
                value={formik.values.camphorDiscount ?? 0}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                placeholder="e.g. 10"
                error={formik.touched.camphorDiscount && formik.errors.camphorDiscount ? formik.errors.camphorDiscount : undefined}
              />
            </div>

            <div>
              <label htmlFor="store-other-discount" className="block text-xs font-semibold text-muted-foreground mb-1">
                Other Product Discount (%)
              </label>
              <Input
                id="store-other-discount"
                name="otherDiscount"
                type="number"
                min={0}
                max={100}
                step="any"
                value={formik.values.otherDiscount ?? 0}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                placeholder="e.g. 5"
                error={formik.touched.otherDiscount && formik.errors.otherDiscount ? formik.errors.otherDiscount : undefined}
              />
            </div>
          </div>

          {/* Contact Phone & GSTIN (Optional) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="store-phone" className="block text-xs font-semibold text-muted-foreground mb-1">
                Contact Phone <span className="text-[11px] font-normal text-muted-foreground">(Optional)</span>
              </label>
              <Input
                id="store-phone"
                name="contactPhone"
                type="tel"
                value={formik.values.contactPhone}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                placeholder="e.g. 98765 43210"
                error={formik.touched.contactPhone && formik.errors.contactPhone ? formik.errors.contactPhone : undefined}
              />
            </div>

            <div>
              <label htmlFor="store-gst" className="block text-xs font-semibold text-muted-foreground mb-1">
                GSTIN / Tax ID <span className="text-[11px] font-normal text-muted-foreground">(Optional)</span>
              </label>
              <Input
                id="store-gst"
                name="gst"
                value={formik.values.gst}
                onChange={(e) => formik.setFieldValue("gst", e.target.value.toUpperCase())}
                onBlur={formik.handleBlur}
                placeholder="e.g. 33AAAAA0000A1Z5"
                maxLength={15}
                className="uppercase font-mono text-xs"
                error={formik.touched.gst && formik.errors.gst ? formik.errors.gst : undefined}
              />
            </div>
          </div>

          {/* Store Creation & Update Metadata */}
          {isEditing && (store?.createdAt || store?.updatedAt) && (
            <div className="rounded-lg border border-border/80 bg-muted/40 p-3 text-[11px] text-muted-foreground space-y-1">
              {store.createdAt && (
                <div className="flex justify-between">
                  <span>Registered:</span>
                  <span className="font-medium text-foreground">
                    {new Date(store.createdAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                </div>
              )}
              {store.updatedAt && (
                <div className="flex justify-between">
                  <span>Last Updated:</span>
                  <span className="font-medium text-foreground">
                    {new Date(store.updatedAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                </div>
              )}
            </div>
          )}

          <SheetFooter className="mt-6 flex flex-row items-center justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={isEditing ? () => setIsEditMode(false) : onClose}
              disabled={isPending}
              className="gap-1.5 cursor-pointer"
            >
              {isEditing ? (
                <>
                  <ArrowLeft className="size-3.5" />
                  Back to Preview
                </>
              ) : (
                "Cancel"
              )}
            </Button>
            <Button type="submit" size="sm" disabled={isPending} className="gap-1.5 font-semibold cursor-pointer">
              {isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : isEditing ? (
                <Save className="size-4" />
              ) : null}
              {isEditing ? "Save Changes" : "Create Store"}
            </Button>
          </SheetFooter>
        </form>
      )}
      </SheetContent>
    </Sheet>
  );
}
