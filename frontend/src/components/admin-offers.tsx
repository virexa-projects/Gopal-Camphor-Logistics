import * as React from "react";
import { Plus, TicketPercent, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  CELL,
  ROW_CLASS,
  ROW_INTERACTIVE,
  StatusBadge,
  TableEmpty,
  TableFilter,
  TableHead,
  TablePager,
  TableScroll,
  TableSearch,
  TableShell,
  TableSummary,
  TableToolbar,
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
 * Integrates TanStack Query, Zod validation, search, and multi-criteria filters (Rules 1, 3, 4, 6, 7).
 */
export function AdminOffers() {
  const { prices } = useWorkspaceData();

  // Search & Filter State
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [typeFilter, setTypeFilter] = React.useState<string>("all");
  const [agencyFilter, setAgencyFilter] = React.useState<string>("All");

  // Query live offers from MongoDB API (Rule 7 & Rule 10)
  const couponsQuery = useCouponsQuery({ limit: 500 });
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

  // Combined agency list from both active pricing matrix and existing coupon definitions
  const allAvailableAgencies = React.useMemo(() => {
    const set = new Set<string>(couponAgencies);
    liveCoupons.forEach((c) => {
      c.agencies?.forEach((a) => {
        if (a) set.add(a);
      });
    });
    return Array.from(set).sort();
  }, [couponAgencies, liveCoupons]);

  // Client-side instant filtering across live coupons
  const filteredCoupons = React.useMemo(() => {
    let list = liveCoupons;

    const trimmed = search.trim().toLowerCase();
    if (trimmed) {
      list = list.filter((c) => {
        const matchCode = c.code.toLowerCase().includes(trimmed);
        const matchTitle = c.title.toLowerCase().includes(trimmed);
        const matchAgency = c.agencies?.some((a) => a.toLowerCase().includes(trimmed));
        const matchValue = String(c.value).includes(trimmed);
        return matchCode || matchTitle || matchAgency || matchValue;
      });
    }

    if (statusFilter === "active") {
      list = list.filter((c) => c.active);
    } else if (statusFilter === "inactive") {
      list = list.filter((c) => !c.active);
    }

    if (typeFilter === "percent") {
      list = list.filter((c) => c.type === "percent");
    } else if (typeFilter === "flat") {
      list = list.filter((c) => c.type === "flat");
    }

    if (agencyFilter && agencyFilter !== "All") {
      if (agencyFilter.toLowerCase() === "universal") {
        list = list.filter((c) => !c.agencies || c.agencies.length === 0);
      } else {
        list = list.filter(
          (c) => !c.agencies || c.agencies.length === 0 || c.agencies.includes(agencyFilter)
        );
      }
    }

    return [...list].sort((a, b) => a.minOrder - b.minOrder);
  }, [liveCoupons, search, statusFilter, typeFilter, agencyFilter]);

  const hasActiveFilters = Boolean(
    search.trim() || statusFilter !== "all" || typeFilter !== "all" || agencyFilter !== "All"
  );

  const offerPaging = usePaged(filteredCoupons);

  const handleClearFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setTypeFilter("all");
    setAgencyFilter("All");
    offerPaging.reset();
  };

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
          className="h-9 px-4 text-xs font-semibold gap-2 rounded-lg shadow-xs cursor-pointer"
          onClick={() => {
            setEditingCoupon(null);
            setCouponEditorOpen(true);
          }}
        >
          <Plus className="size-4" /> Add offer
        </Button>
      </div>

      <TableShell>
        <TableToolbar>
          <TableSearch
            label="Search offers"
            placeholder="Search code, title, agency, value..."
            value={search}
            onChange={(v) => {
              setSearch(v);
              offerPaging.reset();
            }}
          />

          <TableFilter
            label="Status"
            value={statusFilter}
            onChange={(v) => {
              setStatusFilter(v);
              offerPaging.reset();
            }}
          >
            <option value="all">All status</option>
            <option value="active">Active only</option>
            <option value="inactive">Inactive only</option>
          </TableFilter>

          <TableFilter
            label="Discount Type"
            value={typeFilter}
            onChange={(v) => {
              setTypeFilter(v);
              offerPaging.reset();
            }}
          >
            <option value="all">All discount types</option>
            <option value="percent">Percentage (%)</option>
            <option value="flat">Flat amount (₹)</option>
          </TableFilter>

          <TableFilter
            label="Agency"
            value={agencyFilter}
            onChange={(v) => {
              setAgencyFilter(v);
              offerPaging.reset();
            }}
          >
            <option value="All">All agencies</option>
            <option value="universal">Universal (All Agencies)</option>
            {allAvailableAgencies.map((agency) => (
              <option key={agency} value={agency}>
                {agency}
              </option>
            ))}
          </TableFilter>

          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClearFilters}
              className="h-10 text-xs font-medium text-primary hover:bg-primary/10 hover:text-primary cursor-pointer"
            >
              Clear filters
            </Button>
          )}

          <Button
            variant="ghost"
            size="icon"
            className="size-10 shrink-0 text-muted-foreground sm:ml-auto cursor-pointer"
            title="Refresh live offers"
            onClick={() => couponsQuery.refetch()}
          >
            <RefreshCw className={`size-4 ${couponsQuery.isFetching ? "animate-spin" : ""}`} />
          </Button>
        </TableToolbar>

        <TableSummary
          shown={filteredCoupons.length}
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
          ) : liveCoupons.length === 0 ? (
            <TableEmpty icon={TicketPercent} title="No offers yet" hint="Add one, e.g. 5% off for orders from ₹60,000." />
          ) : filteredCoupons.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center text-sm text-muted-foreground">
              <TicketPercent className="mb-3 size-9 text-muted-foreground/40" />
              <p className="font-medium text-foreground">No matching offers found</p>
              <p className="mt-1 text-xs text-muted-foreground">Try adjusting your search keywords or clearing applied filters.</p>
              <Button
                variant="outline"
                size="sm"
                onClick={handleClearFilters}
                className="mt-4 text-xs font-medium cursor-pointer"
              >
                Clear all filters
              </Button>
            </div>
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
                  <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <span className="truncate">{coupon.title}</span>
                    {coupon.agencies && coupon.agencies.length > 0 ? (
                      <span className="inline-flex items-center rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-secondary-foreground">
                        {coupon.agencies.join(", ")}
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                        Universal
                      </span>
                    )}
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
        <TablePager
          page={offerPaging.page}
          pageCount={offerPaging.pageCount}
          onPage={offerPaging.setPage}
          total={filteredCoupons.length}
          pageSize={PAGE_SIZE}
        />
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
