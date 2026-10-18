import * as React from "react";
import { Plus, TicketPercent, Check } from "lucide-react";
import {
  CELL,
  ROW_CLASS,
  ROW_INTERACTIVE,
  StatusBadge,
  TableEmpty,
  TableHead,
  TablePager,
  TableScroll,
  TableShell,
  TableSummary,
  PAGE_SIZE,
  usePaged,
} from "@/components/admin-table";
import { Button } from "@/components/ui/button";
import { CouponEditor } from "@/components/coupon-editor";
import { describeDiscount, describeRange, type Coupon } from "@/lib/coupons";
import { ALL_AGENCIES, useWorkspaceData } from "@/lib/workspace-data";

const OFFER_COLS = "minmax(0,1.3fr) 1.2fr 1fr 0.8fr 0.7fr";

/**
 * Reusable AdminOffers component for /admin/offers route.
 * Provides coupon management table, range/discount display, and coupon creation/edit modal.
 */
export function AdminOffers() {
  const { coupons, addCoupon, updateCoupon, deleteCoupon, prices } = useWorkspaceData();

  const [notice, setNotice] = React.useState("");
  const [couponEditorOpen, setCouponEditorOpen] = React.useState(false);
  const [editingCoupon, setEditingCoupon] = React.useState<Coupon | null>(null);

  const couponAgencies = React.useMemo(
    () => Array.from(new Set(prices.map((p) => p.agency).filter((a) => a !== ALL_AGENCIES))),
    [prices],
  );

  const sortedCoupons = React.useMemo(
    () => [...coupons].sort((a, b) => a.minOrder - b.minOrder),
    [coupons],
  );

  const offerPaging = usePaged(sortedCoupons);

  return (
    <section aria-label="Offers">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 text-xs font-semibold text-primary">CATALOG CONTROL</p>
          <h1 className="font-display text-[27px] font-semibold leading-tight md:text-[31px]">Offers</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            Create coupons for order value ranges. Staff see a coupon only when the order falls in its range.
          </p>
        </div>
        <Button
          className="gap-2"
          onClick={() => {
            setEditingCoupon(null);
            setCouponEditorOpen(true);
          }}
        >
          <Plus className="size-4" /> Add offer
        </Button>
      </div>

      {notice && (
        <div role="status" className="mb-4 flex items-start gap-2 rounded-md border border-success/20 bg-success/5 px-3 py-2.5 text-xs leading-5 text-success">
          <Check className="mt-0.5 size-3.5 shrink-0" />
          {notice}
        </div>
      )}

      <TableShell>
        <TableSummary shown={coupons.length} total={coupons.length} noun={coupons.length === 1 ? "offer" : "offers"} />
        <TableScroll>
          <TableHead cols={OFFER_COLS} minWidth="720px">
            <span>Coupon</span>
            <span>Order range</span>
            <span>Discount</span>
            <span>Valid till</span>
            <span>Status</span>
          </TableHead>
          {offerPaging.visible.length === 0 && (
            <TableEmpty icon={TicketPercent} title="No offers yet" hint="Add one, e.g. 5% off for orders from ₹60,000." />
          )}
          {offerPaging.visible.map((coupon) => (
            <button
              key={coupon.id}
              type="button"
              onClick={() => {
                setEditingCoupon(coupon);
                setCouponEditorOpen(true);
              }}
              className={`${ROW_CLASS} ${ROW_INTERACTIVE}`}
              style={{ gridTemplateColumns: OFFER_COLS, minWidth: "720px" }}
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-foreground">{coupon.code}</span>
                <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                  {coupon.title}
                  {coupon.agencies.length ? ` · ${coupon.agencies.join(", ")}` : ""}
                </span>
              </span>
              <span className={CELL}>{describeRange(coupon)}</span>
              <span className={CELL}>{describeDiscount(coupon)}</span>
              <span className={CELL}>{coupon.validTill || "—"}</span>
              <StatusBadge on={coupon.active} onLabel="Active" offLabel="Inactive" />
            </button>
          ))}
        </TableScroll>
        <TablePager page={offerPaging.page} pageCount={offerPaging.pageCount} onPage={offerPaging.setPage} total={sortedCoupons.length} pageSize={PAGE_SIZE} />
      </TableShell>

      <CouponEditor
        coupon={editingCoupon}
        coupons={coupons}
        agencies={couponAgencies}
        open={couponEditorOpen}
        onClose={() => setCouponEditorOpen(false)}
        onSave={(draft) => {
          if (draft.id) {
            updateCoupon({ ...draft, id: draft.id });
            setNotice("Offer updated.");
          } else {
            addCoupon(draft);
            setNotice("Offer added.");
          }
          setCouponEditorOpen(false);
        }}
        onDelete={(id) => {
          deleteCoupon(id);
          setNotice("Offer deleted.");
          setCouponEditorOpen(false);
        }}
      />
    </section>
  );
}
