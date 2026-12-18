import { z } from "zod";
import type { CreateStorePayload } from "@/lib/store-api";

export const storeClientSchema = z.object({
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
    .max(120, "Contact number 1 cannot exceed 120 characters")
    .optional(),
  contactPhone2: z
    .string()
    .trim()
    .max(120, "Contact number 2 cannot exceed 120 characters")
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

export type StoreFormValues = z.infer<typeof storeClientSchema>;

export function toStoreMutationPayload(values: StoreFormValues): CreateStorePayload {
  return {
    name: values.name.trim(),
    area: values.area.trim(),
    city: values.city.trim(),
    state: values.state.trim(),
    district: values.district.trim(),
    address: values.address?.trim() || "",
    contactPhone: values.contactPhone?.trim() || "",
    contactPhone2: values.contactPhone2?.trim() || "",
    gst: values.gst?.trim().toUpperCase() || "",
    type: values.type,
    status: values.status,
    camphorDiscount: Number(values.camphorDiscount) || 0,
    otherDiscount: Number(values.otherDiscount) || 0,
    otherProductDiscount: Number(values.otherDiscount) || 0,
  };
}

