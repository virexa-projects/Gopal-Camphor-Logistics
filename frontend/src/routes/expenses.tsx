import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, Camera, Check, Clock, Coffee, ExternalLink, Fuel, Pencil, Plus, Receipt, Search, SlidersHorizontal, Trash2, Wallet, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownSelect } from "@/components/ui/dropdown-select";
import { Textarea } from "@/components/ui/textarea";
import { OrderDesktopSidebar } from "@/components/order-desktop-sidebar";
import { FieldBottomNav } from "@/components/field-bottom-nav";
import { useRequireStaff } from "@/components/field-session";
import { EXPENSE_TYPES, expenseTotal, filterExpenses, formatExpenseDate, groupExpensesByDay, validateExpense, type Expense, type ExpenseType } from "@/lib/expenses";
import { todayIso } from "@/lib/coupons";
import { formatRupees, useWorkspaceData } from "@/lib/workspace-data";
import { useExpensesQuery, useCreateExpenseMutation, useDeleteExpenseMutation } from "@/hooks/useExpenses";

export const Route = createFileRoute("/expenses")({
  head: () => ({
    meta: [
      { title: "My expenses | Gopal Karpooram field sales" },
      { name: "description", content: "Log daily field expenses like petrol and tea with amount, remark and bill photo." },
      { property: "og:title", content: "My expenses | Gopal Karpooram field sales" },
      { property: "og:description", content: "Log daily field expenses like petrol and tea." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ExpensesPage,
});

const EXPENSE_ICONS: Record<ExpenseType, typeof Fuel> = { Petrol: Fuel, "Tea / food": Coffee, Other: Receipt };

const PAGE_SIZE = 12;

function isoOffset(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function ExpensesPage() {
  const me = useRequireStaff();
  const { expenses, deleteExpense } = useWorkspaceData();
  const deleteMutation = useDeleteExpenseMutation();
  const [editing, setEditing] = useState<Expense | null>(null);
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [dateCustom, setDateCustom] = useState(false);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<ExpenseType | "All">("All");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [viewPhoto, setViewPhoto] = useState<Expense | null>(null);

  // TanStack Query to fetch live expenses from MongoDB (Rule 7 & Rule 10)
  const expensesQuery = useExpensesQuery({
    staffId: me?.id,
    limit: 1000,
  });

  // Merge live API data with local fallback
  const mine: Expense[] = useMemo(() => {
    if (!me) return [];
    const apiData = expensesQuery.data?.data;
    if (apiData && Array.isArray(apiData) && apiData.length > 0) {
      return apiData.map((e) => ({
        id: e.id || e._id || "",
        staffId: e.staffId,
        staffName: e.staffName,
        type: e.type,
        amount: e.amount,
        date: e.date,
        remark: e.remark,
        photo: e.photo,
        status: e.status || "pending",
        approvedBy: e.approvedBy,
        createdAt: e.createdAt,
      }));
    }
    return expenses.filter((e) => e.staffId === me.id);
  }, [expensesQuery.data, expenses, me]);

  if (!me) return <main className="min-h-screen bg-background" aria-busy="true" />;

  const canEdit = me.permissions.includes("Edit expenses");
  const shown = filterExpenses(mine, { query, type: typeFilter, from, to });
  const groups = groupExpensesByDay(shown);
  const activeFilters = (typeFilter !== "All" ? 1 : 0) + (from || to ? 1 : 0);
  const anyFilter = activeFilters > 0 || query.trim() !== "";
  const clearFilters = () => { setQuery(""); setTypeFilter("All"); setFrom(""); setTo(""); };
  const today = todayIso();
  const monthMine = mine.filter((e) => e.date.slice(0, 7) === today.slice(0, 7));
  const todayTotal = expenseTotal(mine.filter((e) => e.date === today));
  const monthTotal = expenseTotal(monthMine);
  const quick = [
    { label: "Today", from: today, to: today },
    { label: "Last 7 days", from: isoOffset(6), to: today },
    { label: "This month", from: `${today.slice(0, 7)}-01`, to: today },
  ];
  const datePreset = !from && !to ? "all" : quick.find((q) => q.from === from && q.to === to)?.label ?? "custom";
  const customOpen = datePreset === "custom" || dateCustom;
  const setCustomOpen = setDateCustom;
  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageRows = shown.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const openNew = () => { setEditing(null); setOpen(true); };
  const startEdit = (item: Expense) => {
    if (!canEdit || item.status === "approved" || item.status === "rejected") return;
    setEditing(item);
    setOpen(true);
  };
  const removeItem = (item: Expense) => {
    if (item.status === "approved" || item.status === "rejected") return;
    if (window.confirm("Delete this expense?")) {
      deleteExpense(item.id);
      if (item.id && !item.id.startsWith("exp_local_")) {
        deleteMutation.mutate(item.id);
      }
    }
  };
  const selectCls = "h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";

  const typeChips = (
    <div className="flex flex-wrap gap-2">
      {(["All", ...EXPENSE_TYPES] as const).map((t) => (
        <button key={t} type="button" aria-pressed={typeFilter === t} onClick={() => setTypeFilter(t)} className={`h-9 rounded-full px-3.5 text-sm font-medium transition-colors ${typeFilter === t ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"}`}>{t}</button>
      ))}
    </div>
  );
  const dateFields = (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {quick.map((q) => {
          const on = from === q.from && to === q.to;
          return <button key={q.label} type="button" aria-pressed={on} onClick={() => { setFrom(q.from); setTo(q.to); }} className={`h-8 rounded-full px-3 text-xs font-medium ${on ? "bg-accent text-primary" : "bg-secondary text-muted-foreground hover:text-foreground"}`}>{q.label}</button>;
        })}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-muted-foreground">From<Input type="date" value={from} max={to || today} onChange={(e) => setFrom(e.target.value)} className="mt-1 h-10" /></label>
        <label className="text-xs text-muted-foreground">To<Input type="date" value={to} min={from || undefined} max={today} onChange={(e) => setTo(e.target.value)} className="mt-1 h-10" /></label>
      </div>
    </div>
  );
  const searchBox = (
    <div className="relative min-w-0 flex-1">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder="Search remark, type or amount" aria-label="Search expenses" className="h-10 bg-background pl-9 pr-9" />
      {query && <button type="button" aria-label="Clear search" onClick={() => setQuery("")} className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:text-foreground"><X className="size-3.5" /></button>}
    </div>
  );
  const summary = [
    { label: "Today", value: todayTotal },
    { label: "This month", value: monthTotal },
    ...EXPENSE_TYPES.map((t) => ({ label: `${t} (month)`, value: expenseTotal(monthMine.filter((e) => e.type === t)) })),
  ];

  return (
    <main className="min-h-screen bg-background text-foreground lg:flex lg:items-start">
      <OrderDesktopSidebar />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur lg:hidden">
          <div className="grid h-14 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 px-2">
            <Link to="/" aria-label="Back to new order" className="grid size-10 place-items-center rounded-full text-foreground hover:bg-secondary"><ArrowLeft className="size-5" /></Link>
            <div className="min-w-0"><span className="block truncate text-sm font-semibold">Expenses</span><span className="block truncate text-[11px] text-muted-foreground">{me.name}</span></div>
          </div>
        </header>
        <header className="sticky top-0 z-30 hidden h-[66px] items-center justify-between gap-4 border-b border-border bg-card/95 px-6 backdrop-blur lg:flex xl:px-8">
          <div className="flex min-w-0 items-center gap-2 text-xs"><span className="text-muted-foreground">Field sales</span><span className="text-muted-foreground">/</span><span className="font-semibold">Expenses</span></div>
          <span className="truncate text-xs text-muted-foreground">Signed in as <span className="font-semibold text-foreground">{me.name}</span></span>
        </header>

        <div className="mx-auto max-w-3xl px-4 pb-28 pt-5 lg:max-w-[1440px] lg:px-6 lg:pb-12 lg:pt-8 xl:px-8">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="mb-1.5 text-[10px] font-semibold text-primary">FIELD SALES</p>
              <h1 className="font-display text-2xl font-semibold">My expenses</h1>
              <p className="mt-1 text-sm text-muted-foreground">Petrol, tea and other spends during field visits.</p>
            </div>
            <Button className="hidden h-10 shrink-0 gap-2 lg:inline-flex" onClick={openNew}><Plus className="size-4" /> Add expense</Button>
          </div>

          {/* Mobile summary */}
          <div className="mb-6 grid grid-cols-2 gap-3 lg:hidden">
            <div className="rounded-lg border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Today</p><p className="mt-1 text-xl font-semibold">{formatRupees(todayTotal)}</p></div>
            <div className="rounded-lg border border-border bg-card p-4"><p className="text-xs text-muted-foreground">This month</p><p className="mt-1 text-xl font-semibold">{formatRupees(monthTotal)}</p></div>
          </div>
          {/* Desktop summary strip */}
          <div className="mb-6 hidden divide-x divide-border rounded-lg border border-border bg-card lg:flex">
            {summary.map((s) => (
              <div key={s.label} className="min-w-0 flex-1 px-5 py-3.5">
                <p className="truncate text-xs text-muted-foreground">{s.label}</p>
                <p className="mt-0.5 text-lg font-semibold tabular-nums">{formatRupees(s.value)}</p>
              </div>
            ))}
          </div>

          {/* Mobile toolbar + list */}
          <div className="lg:hidden">
            {mine.length > 0 && (
              <div className="sticky top-14 z-20 -mx-4 mb-5 space-y-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur">
                <div className="flex gap-2">
                  {searchBox}
                  <Button variant="outline" className="h-10 shrink-0 gap-2 shadow-none" onClick={() => setFiltersOpen(true)}>
                    <SlidersHorizontal className="size-4" /> Filters{activeFilters > 0 && <span className="grid size-5 place-items-center rounded-full bg-primary text-[11px] text-primary-foreground">{activeFilters}</span>}
                  </Button>
                </div>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-muted-foreground">{shown.length} of {mine.length} expenses{anyFilter && <button type="button" onClick={clearFilters} className="ml-3 font-medium text-primary hover:underline">Clear filters</button>}</span>
                  <span className="font-semibold">{formatRupees(expenseTotal(shown))}</span>
                </div>
              </div>
            )}
            {groups.length === 0 ? (
              <EmptyState filtered={mine.length > 0} onClear={clearFilters} onAdd={openNew} />
            ) : (
              <div className="space-y-6">
                {groups.map((group) => (
                  <section key={group.date}>
                    <div className="mb-2 flex items-center justify-between px-1">
                      <h2 className="text-sm font-semibold">{group.date === today ? "Today" : formatExpenseDate(group.date)}</h2>
                      <span className="text-sm font-semibold">{formatRupees(group.total)}</span>
                    </div>
                    <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
                      {group.items.map((item) => {
                        const Icon = EXPENSE_ICONS[item.type];
                        return (
                          <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                            <span className="grid size-10 shrink-0 place-items-center rounded-md bg-accent text-primary"><Icon className="size-4" /></span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-medium">{item.type}</p>
                                {item.status === "approved" ? (
                                  <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                                    <Check className="size-2.5" /> Approved
                                  </span>
                                ) : item.status === "rejected" ? (
                                  <span className="inline-flex items-center gap-0.5 rounded-full border border-rose-500/30 bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                                    <X className="size-2.5" /> Rejected
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-0.5 rounded-full border border-amber-500/30 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                                    <Clock className="size-2.5" /> Pending
                                  </span>
                                )}
                              </div>
                              {item.remark && <p className="truncate text-xs text-muted-foreground">{item.remark}</p>}
                            </div>
                            {item.photo && (
                              <button type="button" onClick={() => setViewPhoto(item)} aria-label="View bill photo" className="group shrink-0 overflow-hidden rounded-md border border-border focus:outline-none">
                                <img src={item.photo} alt="Bill" className="size-10 object-cover transition-opacity group-hover:opacity-90" />
                              </button>
                            )}
                            {canEdit && (item.status === "pending" || !item.status) && <>
                              <Button variant="ghost" size="icon" className="size-8 text-muted-foreground" aria-label={`Edit ${item.type} expense`} onClick={() => startEdit(item)}><Pencil className="size-4" /></Button>
                              <Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-destructive" aria-label={`Delete ${item.type} expense`} onClick={() => removeItem(item)}><Trash2 className="size-4" /></Button>
                            </>}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </div>

          {/* Desktop toolbar + table */}
          <div className="hidden lg:block">
            <div className="overflow-hidden rounded-lg border border-border bg-card shadow-xs">
              <div className="flex flex-wrap items-center gap-3 border-b border-border bg-card p-3 sm:px-4">
                <div className="flex min-w-[260px] flex-1">{searchBox}</div>
                <DropdownSelect
                  value={typeFilter}
                  onChange={(val) => {
                    setTypeFilter(val as ExpenseType | "All");
                    setPage(1);
                  }}
                  options={["All", ...EXPENSE_TYPES]}
                  placeholder="All categories"
                  searchPlaceholder="Search category..."
                  searchable={true}
                  creatable={false}
                  className="w-44"
                  triggerClassName="h-10 text-sm bg-background"
                />

                <DropdownSelect
                  value={customOpen ? "custom" : datePreset}
                  onChange={(v) => {
                    setPage(1);
                    if (v === "all") {
                      setFrom("");
                      setTo("");
                      setDateCustom(false);
                    } else if (v === "custom") {
                      setCustomOpen(true);
                    } else {
                      const q = quick.find((x) => x.label === v)!;
                      setFrom(q.from);
                      setTo(q.to);
                      setDateCustom(false);
                    }
                  }}
                  options={[
                    { value: "all", label: "All dates" },
                    ...quick.map((q) => ({ value: q.label, label: q.label })),
                    { value: "custom", label: "Custom range" },
                  ]}
                  placeholder="All dates"
                  searchPlaceholder="Search dates..."
                  searchable={true}
                  creatable={false}
                  className="w-44"
                  triggerClassName="h-10 text-sm bg-background"
                />
                {customOpen && <>
                  <Input type="date" aria-label="From date" value={from} max={to || today} onChange={(e) => setFrom(e.target.value)} className="h-10 w-40" />
                  <span className="text-sm text-muted-foreground">to</span>
                  <Input type="date" aria-label="To date" value={to} min={from || undefined} max={today} onChange={(e) => setTo(e.target.value)} className="h-10 w-40" />
                </>}
                {anyFilter && <button type="button" onClick={() => { clearFilters(); setDateCustom(false); }} className="text-sm font-medium text-primary hover:underline">Clear</button>}
              </div>

              <div className="flex items-center justify-between border-b border-border/60 bg-muted/20 px-4 py-2.5 text-xs text-muted-foreground">
                <span>{shown.length} of {mine.length} expenses</span>
                <span>Total <span className="ml-1 text-sm font-semibold tabular-nums text-foreground">{formatRupees(expenseTotal(shown))}</span></span>
              </div>
              {shown.length === 0 ? (
                <div className="p-6"><EmptyState filtered={mine.length > 0} onClear={() => { clearFilters(); setDateCustom(false); }} onAdd={openNew} /></div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-secondary/60 text-left text-xs font-semibold text-muted-foreground">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Date</th>
                      <th className="px-5 py-3 font-semibold">Type</th>
                      <th className="px-5 py-3 font-semibold">Remark</th>
                      <th className="px-5 py-3 font-semibold">Bill</th>
                      <th className="px-5 py-3 text-right font-semibold">Amount</th>
                      <th className="px-5 py-3 text-center font-semibold">Status</th>
                      {canEdit && <th className="w-24 px-5 py-3 text-right font-semibold">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {pageRows.map((item) => {
                      const Icon = EXPENSE_ICONS[item.type];
                      return (
                        <tr key={item.id} className="hover:bg-secondary/40">
                          <td className="whitespace-nowrap px-5 py-3">{item.date === today ? "Today" : formatExpenseDate(item.date)}</td>
                          <td className="px-5 py-3"><span className="inline-flex items-center gap-2 font-medium"><span className="grid size-7 place-items-center rounded-md bg-accent text-primary"><Icon className="size-3.5" /></span>{item.type}</span></td>
                          <td className="max-w-[360px] truncate px-5 py-3 text-muted-foreground">{item.remark || "—"}</td>
                          <td className="px-5 py-3">
                            {item.photo ? (
                              <button type="button" onClick={() => setViewPhoto(item)} aria-label="View bill photo" className="group overflow-hidden rounded border border-border focus:outline-none">
                                <img src={item.photo} alt="Bill" className="size-8 object-cover transition-opacity group-hover:opacity-90" />
                              </button>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-5 py-3 text-right font-semibold tabular-nums">{formatRupees(item.amount)}</td>
                          <td className="whitespace-nowrap px-5 py-3 text-center">
                            {item.status === "approved" ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                                <Check className="size-3" /> Approved
                              </span>
                            ) : item.status === "rejected" ? (
                              <div className="flex flex-col items-center gap-0.5">
                                <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                  <X className="size-3" /> Rejected
                                </span>
                                {item.rejectionReason && (
                                  <span className="max-w-[130px] truncate text-center text-[10px] font-medium text-rose-600 dark:text-rose-400" title={item.rejectionReason}>
                                    {item.rejectionReason}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                                <Clock className="size-3" /> Pending
                              </span>
                            )}
                          </td>
                          {canEdit && (
                            <td className="px-5 py-2 text-right">
                              {item.status === "pending" || !item.status ? (
                                <>
                                  <Button variant="ghost" size="icon" className="size-8 text-muted-foreground" aria-label={`Edit ${item.type} expense`} onClick={() => startEdit(item)}><Pencil className="size-4" /></Button>
                                  <Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-destructive" aria-label={`Delete ${item.type} expense`} onClick={() => removeItem(item)}><Trash2 className="size-4" /></Button>
                                </>
                              ) : (
                                <span className="inline-block px-2 text-xs text-muted-foreground" title="Audit record locked">—</span>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
              <div className="flex items-center justify-between border-t border-border px-5 py-3 text-sm">
                <span className="text-xs font-medium text-muted-foreground">
                  Page {safePage} of {pageCount} ({shown.length} entries)
                </span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>Previous</Button>
                  <Button variant="outline" size="sm" disabled={safePage >= pageCount} onClick={() => setPage(safePage + 1)}>Next</Button>
                </div>
              </div>
            </div>
          </div>
                 </div>

        <div className="fixed inset-x-0 bottom-[58px] z-30 border-t border-border bg-background/95 p-3 backdrop-blur lg:hidden">
          <Button className="h-12 w-full gap-2 text-sm font-semibold" onClick={openNew}><Plus className="size-4" /> Add expense</Button>
        </div>
      </div>
      {filtersOpen && (
        <Dialog.Root open onOpenChange={(next) => { if (!next) setFiltersOpen(false); }}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/40" />
            <Dialog.Content aria-describedby={undefined} className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col overflow-y-auto rounded-t-2xl border-t border-border bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] outline-none">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
              <div className="mb-5 flex items-center justify-between">
                <Dialog.Title className="font-display text-lg font-semibold">Filters</Dialog.Title>
                <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Close"><X /></Button></Dialog.Close>
              </div>
              <p className="mb-2 text-sm font-medium">Category</p>
              {typeChips}
              <p className="mb-2 mt-6 text-sm font-medium">Date range</p>
              {dateFields}
              <div className="mt-6 grid grid-cols-2 gap-3">
                <Button variant="outline" className="h-12" onClick={() => { setTypeFilter("All"); setFrom(""); setTo(""); }}>Clear</Button>
                <Button className="h-12" onClick={() => setFiltersOpen(false)}>Show {shown.length} {shown.length === 1 ? "expense" : "expenses"}</Button>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
      {open && (
        <Dialog.Root open onOpenChange={(next) => { if (!next) { setOpen(false); setEditing(null); } }}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/40" />
            <Dialog.Content aria-describedby={undefined} className="fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col overflow-y-auto rounded-t-2xl border-t border-border bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] outline-none lg:inset-x-auto lg:bottom-auto lg:left-1/2 lg:top-1/2 lg:max-h-[88dvh] lg:w-[min(560px,calc(100vw-3rem))] lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-xl lg:border lg:p-6">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border lg:hidden" />
              <div className="mb-5 flex items-center justify-between">
                <Dialog.Title className="font-display text-lg font-semibold">{editing ? "Edit expense" : "Add expense"}</Dialog.Title>
                <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Close"><X /></Button></Dialog.Close>
              </div>
              <ExpenseForm staffId={me.id} expense={editing} onDone={() => { setOpen(false); setEditing(null); }} />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
      {viewPhoto && (
        <Dialog.Root open onOpenChange={(next) => { if (!next) setViewPhoto(null); }}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs" />
            <Dialog.Content aria-describedby={undefined} className="fixed left-1/2 top-1/2 z-50 flex max-h-[92vh] w-[min(560px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border bg-card p-0 shadow-2xl outline-none">
              <div className="flex items-center justify-between border-b border-border bg-muted/40 px-5 py-3.5">
                <div className="min-w-0">
                  <Dialog.Title className="truncate font-display text-base font-semibold">{viewPhoto.type} Receipt · {formatRupees(viewPhoto.amount)}</Dialog.Title>
                  <p className="truncate text-xs text-muted-foreground">{formatExpenseDate(viewPhoto.date)}{viewPhoto.remark ? ` · ${viewPhoto.remark}` : ""}</p>
                </div>
                <div className="flex items-center gap-2">
                  <a href={viewPhoto.photo} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium hover:bg-secondary"><ExternalLink className="size-3.5" /> Full view</a>
                  <Dialog.Close asChild><Button variant="ghost" size="icon" className="size-8"><X className="size-4" /></Button></Dialog.Close>
                </div>
              </div>
              <div className="flex flex-1 items-center justify-center overflow-auto bg-black/5 p-4 dark:bg-black/40">
                <img src={viewPhoto.photo} alt="Bill receipt" className="max-h-[62vh] w-auto max-w-full rounded-md object-contain" />
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
      <FieldBottomNav />
    </main>
  );
}

function EmptyState({ filtered, onClear, onAdd }: { filtered: boolean; onClear: () => void; onAdd: () => void }) {
  return filtered ? (
    <div className="flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-accent text-primary"><Search className="size-5" /></span>
      <p className="mt-3 text-sm font-semibold">No expenses match these filters</p>
      <Button variant="outline" className="mt-4" onClick={onClear}>Clear filters</Button>
    </div>
  ) : (
    <div className="flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-accent text-primary"><Wallet className="size-5" /></span>
      <p className="mt-3 text-sm font-semibold">No expenses yet</p>
      <p className="mt-1 text-xs text-muted-foreground">Add petrol, tea or other spends as they happen.</p>
      <Button variant="outline" className="mt-4 gap-2" onClick={onAdd}><Plus className="size-4" /> Add expense</Button>
    </div>
  );
}

function ExpenseForm({ staffId, expense, onDone }: { staffId: string; expense: Expense | null; onDone: () => void }) {
  const { addExpense, updateExpense } = useWorkspaceData();
  const createMutation = useCreateExpenseMutation();
  const [type, setType] = useState<ExpenseType>(expense?.type ?? "Petrol");
  const [amount, setAmount] = useState(expense ? String(expense.amount) : "");
  const [date, setDate] = useState(expense?.date ?? todayIso());
  const [remark, setRemark] = useState(expense?.remark ?? "");
  const [photo, setPhoto] = useState(expense?.photo ?? "");
  const [error, setError] = useState("");

  function pickPhoto(file?: File) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPhoto(String(reader.result));
    reader.readAsDataURL(file);
  }

  async function save() {
    const trimmed = remark.trim();
    const problem = validateExpense({ type, amount: Number(amount), date, remark: trimmed });
    if (problem) return setError(problem);
    const data = { type, amount: Number(amount), date, ...(trimmed ? { remark: trimmed } : {}), ...(photo ? { photo } : {}) };

    if (!expense) {
      try {
        await createMutation.mutateAsync(data);
      } catch (err: any) {
        console.warn("Backend expense save fallback to local:", err);
      }
    }

    if (expense) {
      const { remark: _r, photo: _p, ...rest } = expense;
      updateExpense({ ...rest, ...data });
    } else {
      addExpense({ ...data, staffId, status: "pending" });
    }
    onDone();
  }

  return (
    <div>
          <div className="space-y-5">
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Type</legend>
              <div className="grid grid-cols-3 gap-2">
                {EXPENSE_TYPES.map((t) => {
                  const Icon = EXPENSE_ICONS[t];
                  const active = t === type;
                  return (
                    <button key={t} type="button" aria-pressed={active} onClick={() => { setType(t); setError(""); }} className={`flex h-16 flex-col items-center justify-center gap-1 rounded-lg border text-xs font-medium transition-colors ${active ? "border-primary bg-accent text-primary" : "border-border bg-card text-muted-foreground hover:text-foreground"}`}>
                      <Icon className="size-4" />{t}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="exp-amount" className="text-sm font-medium">Amount (₹)</label>
                <Input id="exp-amount" type="number" inputMode="decimal" min={0} value={amount} onChange={(e) => { setAmount(e.target.value); setError(""); }} placeholder="150" className="mt-1.5 h-12 text-base" />
              </div>
              <div>
                <label htmlFor="exp-date" className="text-sm font-medium">Date</label>
                <Input id="exp-date" type="date" max={todayIso()} value={date} onChange={(e) => setDate(e.target.value)} className="mt-1.5 h-12 text-base" />
              </div>
            </div>
            <div>
              <label htmlFor="exp-remark" className="text-sm font-medium">Remark {type !== "Other" && <span className="font-normal text-muted-foreground">(optional)</span>}</label>
              <Textarea id="exp-remark" rows={2} maxLength={200} value={remark} onChange={(e) => { setRemark(e.target.value); setError(""); }} placeholder={type === "Other" ? "What was this for? e.g. Parking at DMart" : "e.g. Coimbatore to Tiruppur"} className="mt-1.5" />
            </div>
            <div>
              <p className="text-sm font-medium">Bill photo <span className="font-normal text-muted-foreground">(optional)</span></p>
              {photo ? (
                <div className="mt-2 flex items-center gap-3">
                  <img src={photo} alt="Bill" className="size-20 rounded-md border border-border object-cover" />
                  <Button variant="outline" size="sm" onClick={() => setPhoto("")}>Remove</Button>
                </div>
              ) : (
                <label className="mt-2 flex h-20 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border text-sm text-muted-foreground hover:text-foreground">
                  <Camera className="size-4" /> Add photo
                  <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => pickPhoto(e.target.files?.[0])} />
                </label>
              )}
            </div>
            {error && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
          </div>
          <Button className="mt-6 h-12 w-full text-sm font-semibold" onClick={save}>{expense ? "Save changes" : "Save expense"}</Button>
    </div>
  );
}
