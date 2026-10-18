import { useMemo, useState } from "react";
import { Wallet } from "lucide-react";
import { CELL, MONEY, PAGE_SIZE, ROW_CLASS, TableEmpty, TableFilter, TableHead, TablePager, TableScroll, TableShell, TableSummary, TableToolbar } from "@/components/admin-table";
import { Input } from "@/components/ui/input";
import { EXPENSE_TYPES, expenseTotal, formatExpenseDate } from "@/lib/expenses";
import { formatRupees, useWorkspaceData } from "@/lib/workspace-data";

/** View-only list of expenses logged by field staff. */
export function AdminExpenses() {
  const { expenses, staff } = useWorkspaceData();
  const [person, setPerson] = useState("all");
  const [type, setType] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(0);
  const nameOf = (id: string) => staff.find((s) => s.id === id)?.name ?? "Removed member";

  const rows = useMemo(
    () =>
      expenses
        .filter((e) => (person === "all" || e.staffId === person) && (type === "all" || e.type === type) && (!from || e.date >= from) && (!to || e.date <= to))
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [expenses, person, type, from, to],
  );
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visible = rows.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);
  const reset = (fn: () => void) => { fn(); setPage(0); };

  const COLS = "0.9fr 1fr 0.7fr minmax(0,1.4fr) 56px 0.7fr";
  return (
    <section aria-label="Expenses">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 text-xs font-semibold text-primary">FIELD OPERATIONS</p>
          <h1 className="font-display text-[27px] font-semibold leading-tight md:text-[31px]">Expenses</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            Expenses logged by marketing staff. View receipts and audit records.
          </p>
        </div>
      </div>

      <TableShell>
        <TableToolbar>
          <TableFilter label="Team member" value={person} onChange={(v) => reset(() => setPerson(v))}>
            <option value="all">All team members</option>
            {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </TableFilter>
          <TableFilter label="Type" value={type} onChange={(v) => reset(() => setType(v))}>
            <option value="all">All types</option>
            {EXPENSE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </TableFilter>
          <Input aria-label="From date" type="date" value={from} onChange={(e) => reset(() => setFrom(e.target.value))} className="h-10 sm:w-44" />
          <Input aria-label="To date" type="date" value={to} onChange={(e) => reset(() => setTo(e.target.value))} className="h-10 sm:w-44" />
        </TableToolbar>
        <TableSummary shown={rows.length} total={expenses.length} noun="expenses" totalValue={formatRupees(expenseTotal(rows))} />
        <TableScroll>
          <TableHead cols={COLS} minWidth="760px"><span>Date</span><span>Team member</span><span>Type</span><span>Remark</span><span>Bill</span><span className="text-right">Amount</span></TableHead>
          {visible.length === 0 ? (
            <TableEmpty icon={Wallet} title="No expenses" hint="Expenses logged by marketing staff appear here." />
          ) : visible.map((e) => (
            <div key={e.id} className={ROW_CLASS} style={{ gridTemplateColumns: COLS, minWidth: "760px" }}>
              <span className={CELL}>{formatExpenseDate(e.date)}</span>
              <span className="truncate text-sm font-semibold text-foreground">{nameOf(e.staffId)}</span>
              <span className={CELL}>{e.type}</span>
              <span className={CELL}>{e.remark || "—"}</span>
              {e.photo ? <a href={e.photo} target="_blank" rel="noreferrer" aria-label="View bill photo"><img src={e.photo} alt="Bill" className="size-9 rounded border border-border object-cover" /></a> : <span className="text-muted-foreground">—</span>}
              <span className={MONEY}>{formatRupees(e.amount)}</span>
            </div>
          ))}
        </TableScroll>
        <TablePager page={safePage} pageCount={pageCount} onPage={setPage} total={rows.length} pageSize={PAGE_SIZE} />
      </TableShell>
    </section>
  );
}
