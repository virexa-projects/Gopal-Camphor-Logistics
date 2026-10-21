import * as React from "react";
import { Plus, TicketPercent, Loader2 } from "lucide-react";
import { toast } from "sonner";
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
import {
  useCouponsQuery,
  useCreateCouponMutation,
  useUpdateCouponMutation,
  useDeleteCouponMutation,
} from "@/hooks/useCoupons";

const OFFER_COLS = "minmax(0,1.3fr) 1.2fr 1fr 0.8fr 0.7fr";

/**
 * Reusable AdminOffers component for /admin/offers route.
 * Integrates TanStack Query, Zod validation, and MongoDB API for Coupon Code Management (Rule 7 & Rule 8).
 */
export function AdminOffers() {
  const { prices } = useWorkspaceData();

  // Query live offers from MongoDB API (Rule 7 & Rule 10)
  const couponsQuery = useCouponsQuery({ limit: 200 });
  const createMutation = useCreateCouponMutation();
  const updateMutation = useUpdateCouponMutation();
  const deleteMutation = useDeleteCouponMutation();

  const [couponEditorOpen, setCouponEditorOpen] = React.useState(false);
  const [editingCoupon, setEditingCoupon] = React.useState<Coupon | null>(null);

  const couponAgencies = React.useMemo(
    () => Array.from(new Set(prices.map((p) => p.agency).filter((a) => a !== ALL_AGENCIES))),
    [prices],
  );

  const liveCoupons: Coupon[] = React.useMemo(() => {
    const apiData = couponsQuery.data?.data;
    if (apiData && Array.isArray(apiData)) {
      return apiData.map((c) => ({
        id: c.id,
        code: c.code,
        title: c.title,
        minOrder: c.minOrder,
        maxOrder: c.maxOrder ?? null,
        type: c.type,
        value: c.value,
        maxDiscount: c.maxDiscount ?? null,
        validFrom: c.validFrom,
        validTill: c.validTill,
        agencies: c.agencies || [],
        active: c.active,
      }));
    }
    return [];
  }, [couponsQuery.data?.data]);

  const sortedCoupons = React.useMemo(
    () => [...liveCoupons].sort((a, b) => a.minOrder - b.minOrder),
    [liveCoupons],
  );

  const offerPaging = usePaged(sortedCoupons);

  const handleSaveCoupon = (draft: Omit<Coupon, "id"> & { id?: string }) => {
    if (draft.id) {
      updateMutation.mutate(
        {
          id: draft.id,
          payload: {
            code: draft.code,
            title: draft.title,
            minOrder: draft.minOrder,
            maxOrder: draft.maxOrder ?? null,
            type: draft.type,
            value: draft.value,
            maxDiscount: draft.maxDiscount ?? null,
            validFrom: draft.validFrom,
            validTill: draft.validTill,
            agencies: draft.agencies,
            active: draft.active,
          },
        },
        {
          onSuccess: () => {
            toast.success(`Offer ${draft.code} updated successfully`);
            setCouponEditorOpen(false);
          },
          onError: (err: any) => {
            toast.error(err.message || "Failed to update offer");
          },
        }
      );
    } else {
      createMutation.mutate(
        {
          code: draft.code,
          title: draft.title,
          minOrder: draft.minOrder,
          maxOrder: draft.maxOrder ?? null,
          type: draft.type,
          value: draft.value,
          maxDiscount: draft.maxDiscount ?? null,
          validFrom: draft.validFrom,
          validTill: draft.validTill,
          agencies: draft.agencies,
          active: draft.active,
        },
        {
          onSuccess: () => {
            toast.success(`Offer ${draft.code} created and live for marketing staff`);
            setCouponEditorOpen(false);
          },
          onError: (err: any) => {
            toast.error(err.message || "Failed to create offer");
          },
        }
      );
    }
  };

  const handleDeleteCoupon = (id: string) => {
    deleteMutation.mutate(id, {
      onSuccess: () => {
        toast.success("Offer deleted successfully");
        setCouponEditorOpen(false);
      },
      onError: (err: any) => {
        toast.error(err.message || "Failed to delete offer");
      },
    });
  };

  return (
    <section aria-label="Offers">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 text-xs font-semibold text-primary">CATALOG CONTROL</p>
          <h1 className="font-display text-[27px] font-semibold leading-tight md:text-[31px]">Offers &amp; Coupons</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            Generate promo codes and order threshold discounts. Marketing staff see and apply these in real-time during order booking.
          </p>
        </div>
        <Button
          className="gap-2 cursor-pointer"
          onClick={() => {
            setEditingCoupon(null);
            setCouponEditorOpen(true);
          }}
        >
          <Plus className="size-4" /> Add offer
        </Button>
      </div>

      <TableShell>
        <TableSummary
          shown={liveCoupons.length}
          total={liveCoupons.length}
          noun={liveCoupons.length === 1 ? "offer" : "offers"}
        />
        <TableScroll>
          <TableHead cols={OFFER_COLS} minWidth="720px">
            <span>Coupon</span>
            <span>Order range</span>
            <span>Discount</span>
            <span>Valid till</span>
            <span>Status</span>
          </TableHead>
          {couponsQuery.isLoading ? (
            <div className="flex h-40 items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Loading live offers...
            </div>
          ) : offerPaging.visible.length === 0 ? (
            <TableEmpty icon={TicketPercent} title="No offers yet" hint="Add one, e.g. 5% off for orders from ₹60,000." />
          ) : (
            offerPaging.visible.map((coupon) => (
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
                  <span className="block truncate text-sm font-semibold text-primary">{coupon.code}</span>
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
            ))
          )}
        </TableScroll>
        <TablePager page={offerPaging.page} pageCount={offerPaging.pageCount} onPage={offerPaging.setPage} total={sortedCoupons.length} pageSize={PAGE_SIZE} />
      </TableShell>

      <CouponEditor
        coupon={editingCoupon}
        coupons={liveCoupons}
        agencies={couponAgencies}
        open={couponEditorOpen}
        onClose={() => setCouponEditorOpen(false)}
        onSave={handleSaveCoupon}
        onDelete={handleDeleteCoupon}
      />
    </section>
  );
}
