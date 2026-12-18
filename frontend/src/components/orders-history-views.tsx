import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ChevronRight, ClipboardList, Search, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownSelect } from "@/components/ui/dropdown-select";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { formatOrderDate, groupOrdersByDay, isStoreVisitOrder, orderTotals, type Order } from "@/lib/orders";
import { formatRupees } from "@/lib/workspace-data";

export function OrderEmptyState({ hasOrders, onClear }: { hasOrders: boolean; onClear: () => void }) {
  if (hasOrders) {
    return (
      <div className="flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-12 text-center">
        <span className="grid size-12 place-items-center rounded-full bg-accent text-primary">
          <Search className="size-5" />
        </span>
        <p className="mt-3 text-sm font-semibold">No orders match these filters</p>
        <Button variant="outline" className="mt-4" onClick={onClear}>
          Clear filters
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-accent text-primary">
        <ClipboardList className="size-5" />
      </span>
      <p className="mt-3 text-sm font-semibold">No orders yet</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Orders appear here after you tap &quot;Send order in WhatsApp&quot;.
      </p>
      <Button asChild variant="outline" className="mt-4">
        <Link to="/">Take a new order</Link>
      </Button>
    </div>
  );
}

interface OrdersMobileListProps {
  hasAnyOrders: boolean;
  anyFilter: boolean;
  activeFilters: number;
  searchBox: ReactNode;
  pageRows: Order[];
  totalMatching: number;
  shownTotal: number;
  today: string;
  safePage: number;
  pageCount: number;
  isLoading: boolean;
  isError: boolean;
  onOpenFilters: () => void;
  onClearFilters: () => void;
  onSelectOrder: (id: string) => void;
  onPageChange: (page: number) => void;
}

export function OrdersMobileList({
  hasAnyOrders,
  anyFilter,
  activeFilters,
  searchBox,
  pageRows,
  totalMatching,
  shownTotal,
  today,
  safePage,
  pageCount,
  isLoading,
  isError,
  onOpenFilters,
  onClearFilters,
  onSelectOrder,
  onPageChange,
}: OrdersMobileListProps) {
  const groups = groupOrdersByDay(pageRows);

  return (
    <div className="lg:hidden">
      {(hasAnyOrders || anyFilter) && (
        <div className="sticky top-14 z-20 -mx-3 mb-5 space-y-3 border-b border-border bg-background/95 px-3 py-3 backdrop-blur sm:-mx-4 sm:px-4">
          <div className="flex gap-2">
            {searchBox}
            <Button variant="outline" className="h-10 shrink-0 gap-2 shadow-none" onClick={onOpenFilters}>
              <SlidersHorizontal className="size-4" /> Filters
              {activeFilters > 0 && (
                <span className="grid size-5 place-items-center rounded-full bg-primary text-[11px] text-primary-foreground">
                  {activeFilters}
                </span>
              )}
            </Button>
          </div>
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-muted-foreground">
              {pageRows.length === totalMatching ? `${totalMatching} orders` : `${pageRows.length} of ${totalMatching} orders`}
              {anyFilter && (
                <button type="button" onClick={onClearFilters} className="ml-3 font-medium text-primary hover:underline">
                  Clear filters
                </button>
              )}
            </span>
            <span className="font-semibold">{formatRupees(shownTotal)}</span>
          </div>
        </div>
      )}

      {isLoading && !pageRows.length ? (
        <div className="py-12 text-center text-xs text-muted-foreground">Loading orders...</div>
      ) : isError && !pageRows.length ? (
        <div className="rounded-lg border border-dashed border-destructive/40 px-6 py-10 text-center text-xs text-destructive">
          Unable to load orders from server. Please check your connection and try refreshing.
        </div>
      ) : pageRows.length === 0 ? (
        <OrderEmptyState hasOrders={hasAnyOrders || anyFilter} onClear={onClearFilters} />
      ) : (
        <>
          <div className="space-y-4">
            {groups.map((g) => (
              <section key={g.date}>
                <div className="mb-2 flex items-center justify-between px-1">
                  <h2 className="text-sm font-semibold">{g.date === today ? "Today" : formatOrderDate(g.date)}</h2>
                  <span className="text-sm font-semibold">
                    {formatRupees(g.items.reduce((s, o) => s + orderTotals(o).total, 0))}
                  </span>
                </div>
                <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
                  {g.items.map((o) => {
                    const t = orderTotals(o);
                    const isVisit = isStoreVisitOrder(o);
                    return (
                      <li key={o.id}>
                        <button
                          type="button"
                          onClick={() => onSelectOrder(o.id)}
                          className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-secondary/60"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate text-sm font-semibold">
                                {o.storeName} <span className="font-normal text-muted-foreground">· {o.area}</span>
                              </p>
                            </div>
                            <p className="truncate text-xs text-muted-foreground">
                              {o.number} · {isVisit ? "Store visited" : `${t.items} items`} ·{" "}
                              {new Date(o.createdAt).toLocaleTimeString("en-IN", {
                                hour: "numeric",
                                minute: "2-digit",
                              })}
                            </p>
                          </div>
                          {isVisit ? (
                            <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                              Visit
                            </span>
                          ) : (
                            <span className="shrink-0 text-sm font-semibold tabular-nums">{formatRupees(t.total)}</span>
                          )}
                          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>

          {pageCount > 1 && (
            <div className="mt-5 flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3 text-xs">
              <span className="font-medium text-muted-foreground">
                Page {safePage} of {pageCount}
              </span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={safePage <= 1} onClick={() => onPageChange(safePage - 1)}>
                  Previous
                </Button>
                <Button variant="outline" size="sm" disabled={safePage >= pageCount} onClick={() => onPageChange(safePage + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

interface OrdersDesktopTableProps {
  searchBox: ReactNode;
  store: string;
  city: string;
  from: string;
  to: string;
  stores: string[];
  cities: string[];
  anyFilter: boolean;
  hasAnyOrders: boolean;
  pageRows: Order[];
  totalMatching: number;
  shownTotal: number;
  today: string;
  safePage: number;
  pageCount: number;
  isLoading: boolean;
  onStoreChange: (val: string) => void;
  onCityChange: (val: string) => void;
  onDateRangeChange: (f: string, t: string) => void;
  onClearFilters: () => void;
  onSelectOrder: (id: string) => void;
  onPageChange: (page: number) => void;
}

export function OrdersDesktopTable({
  searchBox,
  store,
  city,
  from,
  to,
  stores,
  cities,
  anyFilter,
  hasAnyOrders,
  pageRows,
  totalMatching,
  shownTotal,
  today,
  safePage,
  pageCount,
  isLoading,
  onStoreChange,
  onCityChange,
  onDateRangeChange,
  onClearFilters,
  onSelectOrder,
  onPageChange,
}: OrdersDesktopTableProps) {
  return (
    <div className="hidden lg:block">
      <div className="overflow-hidden rounded-lg border border-border bg-card shadow-xs">
        <div className="flex flex-wrap items-center gap-3 border-b border-border bg-card p-3 sm:px-4">
          <div className="flex min-w-[260px] flex-1">{searchBox}</div>
          <DropdownSelect
            value={store}
            onChange={onStoreChange}
            options={["All", ...stores]}
            placeholder="All stores"
            searchPlaceholder="Search store..."
            searchable={true}
            creatable={false}
            className="w-44"
            triggerClassName="h-10 text-sm bg-background"
          />

          <DropdownSelect
            value={city}
            onChange={onCityChange}
            options={["All", ...cities]}
            placeholder="All cities"
            searchPlaceholder="Search city..."
            searchable={true}
            creatable={false}
            className="w-36"
            triggerClassName="h-10 text-sm bg-background"
          />

          <DateRangePicker from={from} to={to} onChange={onDateRangeChange} />
          {anyFilter && (
            <button type="button" onClick={onClearFilters} className="cursor-pointer text-sm font-medium text-primary hover:underline">
              Clear
            </button>
          )}
        </div>

        <div className="flex items-center justify-between border-b border-border/60 bg-muted/20 px-4 py-2.5 text-xs text-muted-foreground">
          <span>
            {pageRows.length === totalMatching ? `${totalMatching} orders` : `${pageRows.length} of ${totalMatching} orders`}
          </span>
          <span>
            Total{" "}
            <span className="ml-1 text-sm font-semibold tabular-nums text-foreground">
              {formatRupees(shownTotal)}
            </span>
          </span>
        </div>

        {isLoading && !pageRows.length ? (
          <div className="py-12 text-center text-xs text-muted-foreground">Loading orders...</div>
        ) : pageRows.length === 0 ? (
          <div className="p-6">
            <OrderEmptyState hasOrders={hasAnyOrders || anyFilter} onClear={onClearFilters} />
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-secondary/60 text-left text-xs font-semibold text-muted-foreground">
              <tr>
                <th className="px-5 py-3 font-semibold">Order No.</th>
                <th className="px-5 py-3 font-semibold">Date &amp; Time</th>
                <th className="px-5 py-3 font-semibold">Store</th>
                <th className="px-5 py-3 font-semibold">City / Area</th>
                <th className="px-5 py-3 text-center font-semibold">Items</th>
                <th className="px-5 py-3 text-right font-semibold">Total</th>
                <th className="w-28 px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {pageRows.map((o) => {
                const t = orderTotals(o);
                const isVisit = isStoreVisitOrder(o);
                return (
                  <tr key={o.id} className="hover:bg-secondary/40">
                    <td className="whitespace-nowrap px-5 py-3 font-semibold text-primary">{o.number}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-muted-foreground">
                      {o.date === today ? "Today" : formatOrderDate(o.date)},{" "}
                      {new Date(o.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
                    </td>
                    <td className="px-5 py-3 font-medium text-foreground">{o.storeName}</td>
                    <td className="px-5 py-3 text-muted-foreground">
                      {isVisit && o.remark ? `${o.city} · ${o.remark}` : `${o.city} · ${o.area}`}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-center tabular-nums">
                      {isVisit ? (
                        <span className="inline-flex rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                          Store Visit
                        </span>
                      ) : (
                        `${t.items} items`
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right font-semibold tabular-nums">
                      {isVisit ? "—" : formatRupees(t.total)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <Button variant="ghost" size="sm" className="h-8 px-2.5 text-xs text-primary" onClick={() => onSelectOrder(o.id)}>
                        View details
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        <div className="flex items-center justify-between border-t border-border px-5 py-3 text-sm">
          <span className="text-xs font-medium text-muted-foreground">
            Page {safePage} of {pageCount} ({totalMatching} entries)
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={safePage <= 1} onClick={() => onPageChange(safePage - 1)}>
              Previous
            </Button>
            <Button variant="outline" size="sm" disabled={safePage >= pageCount} onClick={() => onPageChange(safePage + 1)}>
              Next
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

