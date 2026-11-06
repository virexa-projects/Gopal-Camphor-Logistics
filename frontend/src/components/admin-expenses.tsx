import { useMemo, useState } from "react";
import { Check, Clock, Eye, MoreVertical, Receipt, RefreshCw, Wallet, X } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  CELL,
  MONEY,
  PAGE_SIZE,
  ROW_CLASS,
  TableEmpty,
  TableFilter,
  TableHead,
  TablePager,
  TableScroll,
  TableShell,
  TableSummary,
  TableToolbar,
} from "@/components/admin-table";
import { Button } from "@/components/ui/button";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { EXPENSE_TYPES, expenseTotal, formatExpenseDate } from "@/lib/expenses";
import { formatRupees, useWorkspaceData } from "@/lib/workspace-data";
import { useExpensesQuery, useUpdateExpenseStatusMutation } from "@/hooks/useExpenses";
import { useStaffListQuery } from "@/hooks/useStaff";
import type { ExpenseItem, ExpenseStatus } from "@/lib/expense-api";
import { BillPreviewModal, RejectionReasonModal } from "./admin-expense-modals";
import { ExpenseDetailDrawer } from "@/components/expense-detail-drawer";
import { cn } from "@/lib/utils";

interface StaffOption {
  id: string;
  name: string;
  staffCode?: string | undefined;
  phone?: string | undefined;
}

/** Compute first day of the current month in YYYY-MM-DD format (User requirement) */
function getMonthStart(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

/** Compute today's date in YYYY-MM-DD format */
function getToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Admin Expenses Dashboard (Rules 1, 3, 4, 7, 8, 10).
 * Defaults to current month, lists ALL team members from /admin/team,
 * enables employee & status filtering, and allows real-time one-click approval.
 */
export function AdminExpenses() {
  const { staff, expenses: localExpenses } = useWorkspaceData();

  // Filters state - Default date range to the CURRENT MONTH as requested by user
  const [person, setPerson] = useState<string>("all");
  const [type, setType] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");
  const [from, setFrom] = useState<string>(getMonthStart());
  const [to, setTo] = useState<string>(getToday());
  const [page, setPage] = useState<number>(0);
  const [viewPhoto, setViewPhoto] = useState<(ExpenseItem & { id: string }) | null>(null);
  const [selectedExpense, setSelectedExpense] = useState<(ExpenseItem & { id: string }) | null>(null);
  const [rejectingExpense, setRejectingExpense] = useState<(ExpenseItem & { id: string }) | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>("");

  // TanStack Query to fetch all team members from /admin/team (User requirement)
  const staffListQuery = useStaffListQuery({ limit: 200 });

  // TanStack Query for indexed MongoDB expenses
  const expensesQuery = useExpensesQuery({
    type: type === "all" ? undefined : type,
    status: status === "all" ? undefined : status,
    from: from || undefined,
    to: to || undefined,
    limit: 1000,
  });

  // Admin status approval mutation
  const updateStatusMutation = useUpdateExpenseStatusMutation();

  // Master list of all expenses from API or local fallback
  const allItems: (ExpenseItem & { id: string })[] = useMemo(() => {
    const apiData = expensesQuery.data?.data;
    const apiTeam = staffListQuery.data?.data;
    if (apiData && Array.isArray(apiData) && (apiData.length > 0 || expensesQuery.isSuccess)) {
      return apiData.map((e) => {
        const matched = apiTeam?.find(
          (s) => s.id === e.staffId || (s as any)._id === e.staffId || s.name === e.staffName
        );
        const resolvedStaffId = matched?.staffId || (/^[0-9a-fA-F]{24}$/.test(e.staffId) ? "—" : e.staffId);
        return {
          ...e,
          id: e.id || e._id || "",
          staffId: resolvedStaffId,
        };
      });
    }

    return localExpenses.map((e) => {
      const matched = apiTeam?.find((s) => s.id === e.staffId || s.name === e.staffName) || staff.find((s) => s.id === e.staffId);
      const resolvedStaffId = (matched as any)?.staffId || (/^[0-9a-fA-F]{24}$/.test(e.staffId) ? "—" : e.staffId);
      return {
        id: e.id,
        _id: e.id,
        staffId: resolvedStaffId,
        staffName: matched?.name || e.staffName || "Staff Member",
        type: e.type,
        amount: e.amount,
        date: e.date,
        remark: e.remark,
        photo: e.photo,
        status: (e.status as ExpenseStatus) || "pending",
        approvedBy: e.approvedBy,
        rejectionReason: e.rejectionReason,
        createdAt: e.createdAt,
      };
    });
  }, [expensesQuery.data?.data, expensesQuery.isSuccess, localExpenses, staff, staffListQuery.data?.data]);

  // Dynamically resolve ALL team members from /admin/team (useStaffListQuery)
  const staffOptions = useMemo<StaffOption[]>(() => {
    const list: StaffOption[] = [];
    const seen = new Set<string>();

    // 1. All members from /admin/team API
    const apiTeam = staffListQuery.data?.data;
    if (Array.isArray(apiTeam)) {
      for (const s of apiTeam) {
        const key = s.name.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          list.push({
            id: s.id || (s as any)._id || s.staffId || s.name,
            name: s.name,
            staffCode: s.staffId,
            phone: s.phone,
          });
        }
      }
    }

    // 2. Configured workspace staff (fallback)
    for (const s of staff) {
      const key = s.name.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push({
          id: s.id,
          name: s.name,
          phone: s.phone,
        });
      }
    }

    // 3. Staff members who have logged expenses in MongoDB or local storage
    for (const item of allItems) {
      const key = (item.staffName || item.staffId).toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push({
          id: item.staffId,
          name: item.staffName || item.staffId,
        });
      }
    }

    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [staffListQuery.data?.data, staff, allItems]);

  const selectedStaff = useMemo(() => {
    if (person === "all") return null;
    return staffOptions.find((s) => s.id === person) || null;
  }, [person, staffOptions]);

  // Filter rows based on selected person, category, status, and date range
  const rows = useMemo(() => {
    return allItems
      .filter((e) => {
        // Team member filter: check by staffId, staffCode or staffName
        if (selectedStaff) {
          const matchesId =
            e.staffId === selectedStaff.id ||
            (selectedStaff.staffCode && e.staffId === selectedStaff.staffCode);
          const matchesName =
            e.staffName?.toLowerCase() === selectedStaff.name.toLowerCase();
          if (!matchesId && !matchesName) return false;
        }

        if (type !== "all" && e.type !== type) return false;
        if (status !== "all" && (e.status || "pending") !== status) return false;
        if (from && e.date < from) return false;
        if (to && e.date > to) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [allItems, selectedStaff, type, status, from, to]);

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visible = rows.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  const reset = (fn: () => void) => {
    fn();
    setPage(0);
  };

  const handleApprove = (id: string) => {
    updateStatusMutation.mutate({
      id,
      payload: { status: "approved" },
    });
  };

  const confirmRejection = () => {
    if (!rejectingExpense) return;
    const reason = rejectionReason.trim() || "Rejected by admin";
    updateStatusMutation.mutate(
      {
        id: rejectingExpense.id,
        payload: { status: "rejected", rejectionReason: reason },
      },
      {
        onSuccess: () => {
          setRejectingExpense(null);
          setRejectionReason("");
        },
      }
    );
  };

  const COLS = "135px minmax(140px,1.2fr) 95px minmax(160px,2fr) 56px 105px 130px 64px";

  return (
    <section aria-label="Expenses">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 text-xs font-semibold text-primary">FIELD OPERATIONS</p>
          <h1 className="font-display text-[27px] font-semibold leading-tight md:text-[31px]">
            Expenses
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            Review and audit field marketing spends. Defaults to current month with instant
            real-time staff notification.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="h-9 px-3.5 text-xs font-semibold gap-2 rounded-lg cursor-pointer"
            onClick={() => expensesQuery.refetch()}
            disabled={expensesQuery.isFetching}
          >
            <RefreshCw className={cn("size-3.5", expensesQuery.isFetching && "animate-spin")} />
            Refresh
          </Button>
        </div>
      </div>

      <TableShell>
        <TableToolbar>
          {/* Dynamic Team Member Dropdown Filter */}
          <TableFilter
            label="Team member"
            value={person}
            onChange={(v) => reset(() => setPerson(v))}
          >
            <option value="all">All team members ({allItems.length})</option>
            {staffOptions.map((s) => {
              const count = allItems.filter(
                (item) =>
                  item.staffId === s.id ||
                  (s.staffCode && item.staffId === s.staffCode) ||
                  item.staffName?.toLowerCase() === s.name.toLowerCase()
              ).length;
              return (
                <option key={s.id} value={s.id}>
                  {s.name} {s.staffCode ? `(${s.staffCode})` : ""} {count > 0 ? `· ${count}` : ""}
                </option>
              );
            })}
          </TableFilter>

          <TableFilter label="Type" value={type} onChange={(v) => reset(() => setType(v))}>
            <option value="all">All types</option>
            {EXPENSE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </TableFilter>

          <TableFilter
            label="Status"
            value={status}
            onChange={(v) => reset(() => setStatus(v))}
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </TableFilter>

          <DateRangePicker
            from={from}
            to={to}
            onChange={(newFrom, newTo) => {
              reset(() => {
                setFrom(newFrom);
                setTo(newTo);
              });
            }}
          />

          {(person !== "all" || type !== "all" || status !== "all" || from || to) && (
            <button
              type="button"
              onClick={() => {
                reset(() => {
                  setPerson("all");
                  setType("all");
                  setStatus("all");
                  setFrom("");
                  setTo("");
                });
              }}
              className="text-sm font-medium text-primary hover:underline cursor-pointer"
            >
              Clear
            </button>
          )}
        </TableToolbar>

        <TableSummary
          shown={rows.length}
          total={allItems.length}
          noun="expenses"
          totalValue={formatRupees(expenseTotal(rows as any))}
        />

        <TableScroll>
          <TableHead cols={COLS} minWidth="920px">
            <span>Date</span>
            <span>Team member</span>
            <span>Type</span>
            <span>Remark</span>
            <span className="text-center">Bill</span>
            <span className="text-right">Amount</span>
            <span className="text-center">Status</span>
            <span className="text-right">Action</span>
          </TableHead>

          {visible.length === 0 ? (
            <TableEmpty
              icon={Wallet}
              title={selectedStaff ? `No expenses for ${selectedStaff.name}` : "No expenses found"}
              hint={
                selectedStaff
                  ? `No expenses were logged by ${selectedStaff.name} matching the current filters.`
                  : "Expenses logged by marketing staff in this date range will appear here."
              }
            />
          ) : (
            visible.map((e) => (
              <div
                key={e.id}
                className={`${ROW_CLASS} cursor-pointer hover:bg-muted/30 transition-colors`}
                style={{ gridTemplateColumns: COLS, minWidth: "920px" }}
                onClick={() => setSelectedExpense(e)}
              >
                <span className="truncate whitespace-nowrap text-sm font-medium text-foreground/80">
                  {formatExpenseDate(e.date)}
                </span>
                <span
                  className="truncate text-sm font-semibold text-foreground"
                  title={e.staffName || e.staffId}
                >
                  {e.staffName || e.staffId}
                </span>
                <span className="truncate text-sm text-muted-foreground whitespace-nowrap">
                  {e.type}
                </span>
                <span
                  className="truncate text-sm text-muted-foreground"
                  title={e.remark || ""}
                >
                  {e.remark || "—"}
                </span>

                {/* Bill Thumbnail Column - Centered */}
                <div className="flex items-center justify-center">
                  {e.photo ? (
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        setViewPhoto(e);
                      }}
                      aria-label="View bill receipt"
                      title="Click to view receipt modal"
                      className="group relative inline-flex size-9 items-center justify-center overflow-hidden rounded border border-border bg-muted/40 transition-all hover:scale-105 hover:border-primary/50 hover:ring-2 hover:ring-primary/30 focus:outline-none"
                    >
                      <img
                        src={e.photo}
                        alt="Bill receipt"
                        className="size-full object-cover transition-opacity group-hover:opacity-90"
                      />
                    </button>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </div>

                {/* Amount Column - Clean Right Aligned */}
                <span className="text-right text-sm font-semibold tabular-nums text-foreground">
                  {formatRupees(e.amount)}
                </span>

                {/* Status Column - Centered with Subtitle */}
                <div className="flex flex-col items-center justify-center gap-0.5 text-center">
                  {e.status === "approved" ? (
                    <>
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        <Check className="size-3" /> Approved
                      </span>
                      {e.approvedBy && (
                        <span
                          className="max-w-[120px] truncate text-[10px] text-muted-foreground"
                          title={`Approved by ${e.approvedBy}`}
                        >
                          by {e.approvedBy}
                        </span>
                      )}
                    </>
                  ) : e.status === "rejected" ? (
                    <>
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                        <X className="size-3" /> Rejected
                      </span>
                      {e.rejectionReason && (
                        <span
                          className="max-w-[120px] truncate text-center text-[10px] font-medium text-rose-600 dark:text-rose-400"
                          title={`Rejection reason: ${e.rejectionReason}`}
                        >
                          {e.rejectionReason}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                      <Clock className="size-3" /> Pending
                    </span>
                  )}
                </div>

                {/* Action Column - Three Dots Dropdown Menu */}
                <div className="flex items-center justify-end" onClick={(ev) => ev.stopPropagation()}>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted focus:ring-1 focus:ring-primary/40 cursor-pointer"
                        aria-label="Expense actions"
                        title="More actions"
                      >
                        <MoreVertical className="size-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48 shadow-lg">
                      <DropdownMenuItem
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setSelectedExpense(e);
                        }}
                        className="cursor-pointer gap-2 py-2 text-xs font-medium"
                      >
                        <Eye className="size-4 text-muted-foreground" />
                        <span>View Details</span>
                      </DropdownMenuItem>

                      {e.photo && (
                        <DropdownMenuItem
                          onClick={(ev) => {
                            ev.stopPropagation();
                            setViewPhoto(e);
                          }}
                          className="cursor-pointer gap-2 py-2 text-xs font-medium"
                        >
                          <Receipt className="size-4 text-muted-foreground" />
                          <span>View Receipt Bill</span>
                        </DropdownMenuItem>
                      )}

                      <DropdownMenuSeparator />

                      {e.status !== "approved" && (
                        <DropdownMenuItem
                          onClick={(ev) => {
                            ev.stopPropagation();
                            handleApprove(e.id);
                          }}
                          disabled={updateStatusMutation.isPending}
                          className="cursor-pointer gap-2 py-2 text-xs font-medium text-emerald-600 focus:text-emerald-600 focus:bg-emerald-500/10 dark:text-emerald-400"
                        >
                          <Check className="size-4" />
                          <span>Approve Expense</span>
                        </DropdownMenuItem>
                      )}

                      {e.status !== "rejected" && (
                        <DropdownMenuItem
                          onClick={(ev) => {
                            ev.stopPropagation();
                            setRejectingExpense(e);
                            setRejectionReason("");
                          }}
                          disabled={updateStatusMutation.isPending}
                          className="cursor-pointer gap-2 py-2 text-xs font-medium text-rose-600 focus:text-rose-600 focus:bg-rose-500/10 dark:text-rose-400"
                        >
                          <X className="size-4" />
                          <span>Reject Expense</span>
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            ))
          )}
        </TableScroll>

        <TablePager
          page={safePage}
          pageCount={pageCount}
          onPage={setPage}
          total={rows.length}
          pageSize={PAGE_SIZE}
        />
      </TableShell>

      {/* Bill Receipt Preview Modal */}
      <BillPreviewModal viewPhoto={viewPhoto} onClose={() => setViewPhoto(null)} />

      {/* Rejection Reason Modal */}
      <RejectionReasonModal
        rejectingExpense={rejectingExpense}
        rejectionReason={rejectionReason}
        setRejectionReason={setRejectionReason}
        onConfirm={confirmRejection}
        onClose={() => setRejectingExpense(null)}
        isPending={updateStatusMutation.isPending}
      />

      {/* Slide-out Expense Detail Drawer */}
      <ExpenseDetailDrawer
        expense={selectedExpense}
        open={Boolean(selectedExpense)}
        onClose={() => setSelectedExpense(null)}
        isAdmin={true}
        onApprove={(id) => {
          handleApprove(id);
          setSelectedExpense(null);
        }}
        onReject={(exp) => {
          setSelectedExpense(null);
          setRejectingExpense(exp as any);
          setRejectionReason("");
        }}
        isMutating={updateStatusMutation.isPending}
      />
    </section>
  );
}
