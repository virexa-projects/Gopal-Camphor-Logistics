import * as React from "react";
import {
  Store as StoreIcon,
  MapPin,
  Phone,
  Receipt,
  Percent,
  Calendar,
  Pencil,
  Tag,
  Building2,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SheetFooter } from "@/components/ui/sheet";
import type { StoreItem } from "@/lib/store-api";

interface StorePreviewContentProps {
  store: StoreItem;
  onEdit: () => void;
  onClose: () => void;
}

/**
 * Read-only store preview panel (Rule 1, Rule 3, Rule 4).
 * Presents complete outlet metadata, location hierarchy, phone, GSTIN, and custom discounts
 * as clean, human-readable text without input controls.
 */
export function StorePreviewContent({
  store,
  onEdit,
  onClose,
}: StorePreviewContentProps) {
  const camphorDiscountRate = store.camphorDiscount ?? 0;
  const otherDiscountRate =
    store.otherDiscount ?? store.otherProductDiscount ?? 0;
  const isActive = store.status !== "inactive";
  const isAgency = store.type === "agency";

  return (
    <div className="flex h-full flex-col justify-between">
      <div className="space-y-4 py-2 text-xs">
        {/* Store Title & Badges */}
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <StoreIcon className="size-4 text-primary" />
                <h3 className="text-base font-bold text-foreground">
                  {store.name}
                </h3>
              </div>
              {store.code && (
                <div className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                  <Tag className="size-3" />
                  <span>Code: {store.code}</span>
                </div>
              )}
            </div>

            {/* Status and Type Badges */}
            <div className="flex flex-col items-end gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold border ${
                  isActive
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                    : "bg-muted text-muted-foreground border-border"
                }`}
              >
                {isActive ? (
                  <CheckCircle2 className="size-3" />
                ) : (
                  <XCircle className="size-3" />
                )}
                {isActive ? "Active" : "Inactive"}
              </span>

              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider border ${
                  isAgency
                    ? "bg-primary/10 text-primary border-primary/20"
                    : "bg-secondary text-secondary-foreground border-border"
                }`}
              >
                <Building2 className="size-3" />
                {isAgency ? "Agency" : "Store"}
              </span>
            </div>
          </div>
        </div>

        {/* Territory & Location Card */}
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs space-y-3">
          <div className="flex items-center gap-2 font-semibold text-foreground text-[11px] uppercase tracking-wider">
            <MapPin className="size-3.5 text-primary" />
            <span>Territory & Location</span>
          </div>

          <dl className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
            <div>
              <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                State
              </dt>
              <dd className="font-medium text-foreground">{store.state || "—"}</dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                District
              </dt>
              <dd className="font-medium text-foreground">{store.district || "—"}</dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                City
              </dt>
              <dd className="font-medium text-foreground">{store.city || "—"}</dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Area / Locality
              </dt>
              <dd className="font-medium text-foreground">{store.area || "—"}</dd>
            </div>
            <div className="col-span-2 pt-1 border-t border-border/60">
              <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Address / Street
              </dt>
              <dd className="mt-0.5 font-medium text-foreground leading-relaxed">
                {store.address?.trim() ? store.address : `${store.area}, ${store.city}`}
              </dd>
            </div>
          </dl>
        </div>

        {/* Contact & Tax Details Card */}
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs space-y-3">
          <div className="flex items-center gap-2 font-semibold text-foreground text-[11px] uppercase tracking-wider">
            <Phone className="size-3.5 text-primary" />
            <span>Contact & Tax Details</span>
          </div>

          <dl className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
            <div>
              <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Contact Number 1
              </dt>
              <dd className="mt-0.5">
                {store.contactPhone ? (
                  <a
                    href={`tel:${store.contactPhone}`}
                    className="inline-flex items-center gap-1 font-semibold text-primary hover:underline break-all"
                  >
                    <Phone className="size-3 shrink-0" />
                    <span>{store.contactPhone}</span>
                  </a>
                ) : (
                  <span className="text-muted-foreground italic">Not provided</span>
                )}
              </dd>
            </div>

            <div>
              <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Contact Number 2
              </dt>
              <dd className="mt-0.5">
                {store.contactPhone2 ? (
                  <a
                    href={`tel:${store.contactPhone2}`}
                    className="inline-flex items-center gap-1 font-semibold text-primary hover:underline break-all"
                  >
                    <Phone className="size-3 shrink-0" />
                    <span>{store.contactPhone2}</span>
                  </a>
                ) : (
                  <span className="text-muted-foreground italic">Not provided</span>
                )}
              </dd>
            </div>

            <div className="col-span-2 pt-1 border-t border-border/60">
              <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                GSTIN / Tax ID
              </dt>
              <dd className="mt-0.5">
                {store.gst ? (
                  <span className="inline-flex items-center gap-1 font-mono font-medium uppercase text-foreground">
                    <Receipt className="size-3 text-muted-foreground" />
                    {store.gst}
                  </span>
                ) : (
                  <span className="text-muted-foreground italic">Not provided</span>
                )}
              </dd>
            </div>
          </dl>
        </div>

        {/* Discounts Card */}
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs space-y-3">
          <div className="flex items-center gap-2 font-semibold text-foreground text-[11px] uppercase tracking-wider">
            <Percent className="size-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Store Discount Rates</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div className="rounded-lg border border-emerald-200/60 bg-emerald-50/50 p-2.5 dark:border-emerald-900/40 dark:bg-emerald-950/20">
              <span className="block text-[10px] uppercase tracking-wider font-semibold text-emerald-800 dark:text-emerald-300">
                Camphor Products
              </span>
              <span className="mt-1 block text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {camphorDiscountRate}%
              </span>
            </div>

            <div className="rounded-lg border border-emerald-200/60 bg-emerald-50/50 p-2.5 dark:border-emerald-900/40 dark:bg-emerald-950/20">
              <span className="block text-[10px] uppercase tracking-wider font-semibold text-emerald-800 dark:text-emerald-300">
                Other Products
              </span>
              <span className="mt-1 block text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {otherDiscountRate}%
              </span>
            </div>
          </div>
        </div>

        {/* Timestamps Card */}
        {(store.createdAt || store.updatedAt) && (
          <div className="rounded-xl border border-border/70 bg-muted/30 p-3 text-[11px] text-muted-foreground space-y-1.5">
            <div className="flex items-center gap-1.5 font-medium text-foreground text-[10px] uppercase tracking-wider mb-1">
              <Calendar className="size-3 text-muted-foreground" />
              <span>Record Timestamps</span>
            </div>
            {store.createdAt && (
              <div className="flex justify-between">
                <span>Registered Date:</span>
                <span className="font-medium text-foreground">
                  {new Date(store.createdAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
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
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <SheetFooter className="mt-6 flex flex-row items-center justify-end gap-2 border-t border-border pt-4">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClose}
          className="cursor-pointer"
        >
          Close
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={onEdit}
          className="gap-1.5 font-semibold cursor-pointer"
        >
          <Pencil className="size-3.5" />
          Edit Store
        </Button>
      </SheetFooter>
    </div>
  );
}
