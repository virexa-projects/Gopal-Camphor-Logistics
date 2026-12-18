import { MapPin, Pencil, Trash2, Phone } from "lucide-react";
import { TableHead, StatusBadge, ROW_CLASS, ROW_INTERACTIVE } from "@/components/admin-table";
import type { StoreItem } from "@/lib/store-api";

/**
 * Column layout shared by the stores table header and every row so they always line up.
 * Order: Name, Code, Type, GST, State & District, City, Area, Address, Contact 1,
 * Contact 2, Discounts, Status, Actions.
 */
export const STORE_COLS =
  "minmax(180px,1.4fr) 95px 85px 150px 135px 120px 140px minmax(160px,1.2fr) 135px 135px 110px 85px 75px";
export const STORE_TABLE_MIN_WIDTH = "1700px";

/** Header row for the admin stores table. */
export function StoreTableHead() {
  return (
    <TableHead cols={STORE_COLS} minWidth={STORE_TABLE_MIN_WIDTH}>
      <span>Outlet / Store</span>
      <span>Code</span>
      <span>Type</span>
      <span>GST Number</span>
      <span>State & District</span>
      <span>City</span>
      <span>Area</span>
      <span>Address</span>
      <span>Contact 1</span>
      <span>Contact 2</span>
      <span>Discounts</span>
      <span>Status</span>
      <span className="text-right">Actions</span>
    </TableHead>
  );
}

/** Renders a phone number with icon, or an em dash when empty. */
function PhoneCell({ value }: { value?: string | undefined }) {
  if (!value) return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <span className="flex items-center gap-1 truncate text-xs text-foreground font-medium" title={value}>
      <Phone className="size-2.5 shrink-0 text-muted-foreground/70" />
      <span className="truncate">{value}</span>
    </span>
  );
}

interface StoreTableRowProps {
  store: StoreItem;
  onPreview: (store: StoreItem) => void;
  onEdit: (store: StoreItem) => void;
  onDelete: (store: StoreItem) => void;
}

/**
 * One interactive row of the admin stores table. Clicking / Enter / Space opens the
 * preview drawer; the action buttons stop propagation so they don't also open preview.
 */
export function StoreTableRow({ store, onPreview, onEdit, onDelete }: StoreTableRowProps) {
  return (
    <div
      role="row"
      tabIndex={0}
      onClick={() => onPreview(store)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onPreview(store);
        }
      }}
      className={`${ROW_CLASS} ${ROW_INTERACTIVE} cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary/40`}
      style={{ gridTemplateColumns: STORE_COLS, minWidth: STORE_TABLE_MIN_WIDTH }}
    >
      {/* Store Name */}
      <div className="min-w-0 pr-2">
        <span className="block truncate text-sm font-semibold text-foreground" title={store.name}>
          {store.name}
        </span>
      </div>

      {/* Store Code */}
      <div className="min-w-0">
        <span className="inline-block truncate font-mono text-xs font-medium text-muted-foreground">
          {store.code || "—"}
        </span>
      </div>

      {/* Type (Store / Agency) */}
      <div className="min-w-0">
        <span className="inline-flex items-center rounded px-2 py-0.5 text-[11px] font-medium capitalize bg-secondary text-secondary-foreground border border-border">
          {store.type || "store"}
        </span>
      </div>

      {/* GST Number */}
      <div className="min-w-0">
        {store.gst ? (
          <span className="inline-block truncate font-mono text-xs text-foreground/90 font-medium" title={store.gst}>
            {store.gst}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </div>

      {/* State & District */}
      <div className="min-w-0">
        <span className="block truncate text-sm text-foreground/80">{store.state}</span>
        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
          {store.district ? `${store.district} dist.` : "State-wide"}
        </span>
      </div>

      {/* City */}
      <div className="min-w-0">
        <span className="block truncate text-sm text-foreground/90" title={store.city}>
          {store.city || "—"}
        </span>
      </div>

      {/* Area */}
      <div className="min-w-0">
        <span className="block truncate text-sm text-foreground/80" title={store.area}>
          {store.area || "—"}
        </span>
      </div>

      {/* Address */}
      <div className="min-w-0">
        <span className="flex items-center gap-1 truncate text-xs text-muted-foreground" title={store.address || ""}>
          <MapPin className="size-3 shrink-0 text-muted-foreground/70" />
          <span className="truncate">{store.address || "—"}</span>
        </span>
      </div>

      <div className="min-w-0"><PhoneCell value={store.contactPhone} /></div>
      <div className="min-w-0"><PhoneCell value={store.contactPhone2} /></div>

      {/* Discounts (Camphor & Other Products) */}
      <div className="min-w-0 flex flex-col gap-0.5 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-muted-foreground">Camphor:</span>
          <span className="font-semibold text-foreground">
            {store.camphorDiscount ? `${store.camphorDiscount}%` : "0%"}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-muted-foreground">Other:</span>
          <span className="font-semibold text-foreground">
            {store.otherDiscount ? `${store.otherDiscount}%` : "0%"}
          </span>
        </div>
      </div>

      {/* Status Badge */}
      <div>
        <StatusBadge on={store.status === "active"} onLabel="Active" offLabel="Inactive" />
      </div>

      {/* Action Buttons */}
      <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          title="Edit store"
          onClick={() => onEdit(store)}
          className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        >
          <Pencil className="size-3.5" />
          <span className="sr-only">Edit</span>
        </button>
        <button
          type="button"
          title="Delete store"
          onClick={() => onDelete(store)}
          className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
        >
          <Trash2 className="size-3.5" />
          <span className="sr-only">Delete</span>
        </button>
      </div>
    </div>
  );
}
