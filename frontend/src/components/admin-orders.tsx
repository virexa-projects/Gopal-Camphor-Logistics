import { useMemo, useState } from "react";
import { ClipboardList, Download } from "lucide-react";
import { toast } from "sonner";
import {
  CELL,
  MONEY,
  PAGE_SIZE,
  ROW_CLASS,
  ROW_INTERACTIVE,
  TableEmpty,
  TableFilter,
  TableHead,
  TablePager,
  TableScroll,
  TableSearch,
  TableShell,
  TableSummary,
  TableToolbar,
} from "@/components/admin-table";
import { OrderPanel } from "@/components/admin-order-panel";
import { Button } from "@/components/ui/button";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { filterOrders, formatOrderDate, isStoreVisitOrder, orderTotals, type Order } from "@/lib/orders";
import { mapOrderItemToOrder } from "@/lib/order-mapper";
import { getOrders } from "@/lib/order-api";
import { downloadOrdersCsv } from "@/lib/order-export";
import { formatRupees, useWorkspaceData } from "@/lib/workspace-data";
import { useOrdersQuery } from "@/hooks/useOrders";
import { useStaffListQuery } from "@/hooks/useStaff";
import { useStoreFilterOptionsQuery } from "@/hooks/useStores";

/** Admin view of all orders sent by field staff, backed by indexed server pagination (Rule 10). */
export function AdminOrders() {
  const { orders: localOrders } = useWorkspaceData();

  const [query, setQuery] = useState("");
  const [staffId, setStaffId] = useState("All");
  const [city, setCity] = useState("All");
  const [store, setStore] = useState("All");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [exportingCsv, setExportingCsv] = useState(false);

  const serverQueryParams = {
    page: page + 1,
    limit: pageSize,
    search: query.trim() || undefined,
    staffId: staffId !== "All" ? staffId : undefined,
    city: city !== "All" ? city : undefined,
    store: store !== "All" ? store : undefined,
    from: from || undefined,
    to: to || undefined,
  };

  const ordersQuery = useOrdersQuery(serverQueryParams);
  const staffQuery = useStaffListQuery({ limit: 100 });
  const filterOptionsQuery = useStoreFilterOptionsQuery();

  const serverOrders: Order[] = useMemo(() => {
    if (ordersQuery.isSuccess && Array.isArray(ordersQuery.data?.data)) {
      return ordersQuery.data.data.map(mapOrderItemToOrder);
    }
    return [];
  }, [ordersQuery.isSuccess, ordersQuery.data?.data]);

  // Offline / connection-error graceful fallback to workspace orders
  const fallbackRows = useMemo(() => {
    if (!ordersQuery.isError) return [];
    return filterOrders(localOrders, { query, staffId, city, store, from, to }).sort((a, b) => {
      const dateA = new Date(a.createdAt || a.date).getTime() || 0;
      const dateB = new Date(b.createdAt || b.date).getTime() || 0;
      if (dateB !== dateA) return dateB - dateA;
      return (parseInt(b.number.replace(/\D/g, ""), 10) || 0) - (parseInt(a.number.replace(/\D/g, ""), 10) || 0);
    });
  }, [ordersQuery.isError, localOrders, query, staffId, city, store, from, to]);

  const isFallback = ordersQuery.isError;
  const totalOrders = isFallback ? fallbackRows.length : (ordersQuery.data?.pagination?.total ?? serverOrders.length);
  const pageCount = isFallback
    ? Math.max(1, Math.ceil(fallbackRows.length / pageSize))
    : Math.max(1, ordersQuery.data?.pagination?.totalPages ?? 1);
  const safePage = Math.min(page, pageCount - 1);
  const visible = isFallback
    ? fallbackRows.slice(safePage * pageSize, safePage * pageSize + pageSize)
    : serverOrders;
  const totalAmount = isFallback
    ? fallbackRows.reduce((s, o) => s + orderTotals(o).total, 0)
    : (ordersQuery.data?.pagination?.totalAmount ?? serverOrders.reduce((s, o) => s + orderTotals(o).total, 0));

  const viewing = useMemo(
    () => (viewingId ? visible.find((o) => o.id === viewingId || o.number === viewingId) ?? null : null),
    [visible, viewingId]
  );

  // Filter dropdown options pulled cleanly from lightweight master directory queries
  const staffOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of staffQuery.data?.data ?? []) {
      if (s.id && s.name) map.set(s.id, s.name);
    }
    for (const o of visible) {
      if (o.staffId && o.staffName && !map.has(o.staffId)) {
        map.set(o.staffId, o.staffName);
      }
    }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [staffQuery.data?.data, visible]);

  const cities = useMemo(() => {
    const set = new Set<string>(filterOptionsQuery.data?.cities ?? []);
    for (const o of visible) {
      if (o.city) set.add(o.city);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [filterOptionsQuery.data?.cities, visible]);

  const stores = useMemo(() => {
    const set = new Set<string>();
    const storeList = filterOptionsQuery.data?.stores ?? [];
    if (storeList.length > 0) {
      for (const s of storeList) {
        if (s.name && (city === "All" || s.city.toLowerCase() === city.toLowerCase())) {
          set.add(s.name);
        }
      }
    } else {
      for (const name of filterOptionsQuery.data?.names ?? []) {
        if (name) set.add(name);
      }
    }
    for (const o of visible) {
      if (o.storeName && (city === "All" || o.city.toLowerCase() === city.toLowerCase())) {
        set.add(o.storeName);
      }
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [filterOptionsQuery.data?.stores, filterOptionsQuery.data?.names, city, visible]);

  const reset = (fn: () => void) => {
    fn();
    setPage(0);
  };

  const anyFilter = Boolean(query.trim()) || staffId !== "All" || city !== "All" || store !== "All" || Boolean(from || to);

  function clearAll() {
    setQuery("");
    setStaffId("All");
    setCity("All");
    setStore("All");
    setFrom("");
    setTo("");
    setPage(0);
  }

  async function handleExportCsv() {
    const filename = `orders-${from || "all"}-to-${to || "all"}.csv`;
    if (isFallback) {
      downloadOrdersCsv(fallbackRows, filename);
      return;
    }

    setExportingCsv(true);
    try {
      const exported: Order[] = [];
      let nextPage = 1;
      let maxPages = 1;
      do {
        const res = await getOrders({
          ...serverQueryParams,
          page: nextPage,
          limit: 200,
        });
        exported.push(...res.data.map(mapOrderItemToOrder));
        maxPages = Math.min(res.pagination.totalPages || 1, 50);
        nextPage += 1;
      } while (nextPage <= maxPages);

      downloadOrdersCsv(exported, filename);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to export orders CSV";
      toast.error(message);
    } finally {
      setExportingCsv(false);
    }
  }

  const COLS = "0.9fr 0.9fr 0.9fr minmax(0,1.4fr) 0.8fr 0.5fr 0.9fr 0.9fr";

  return (
    <section aria-label="Orders">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-1.5 flex items-center gap-2">
            <p className="app-kicker">FIELD OPERATIONS</p>
          </div>
          <h1 className="app-page-title">Orders</h1>
          <p className="app-subtitle mt-1 max-w-2xl">
            Realtime orders sent by field sales staff with GPS proof &amp; invoice tracking.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            disabled={exportingCsv || totalOrders === 0}
            className="h-9 cursor-pointer gap-2 rounded-lg px-3.5 text-xs font-semibold"
            onClick={handleExportCsv}
          >
            <Download className="size-4" /> {exportingCsv ? "Exporting..." : "Export CSV"}
          </Button>
        </div>
      </div>

      <TableShell>
        <TableToolbar>
          <TableSearch
            label="Search orders"
            placeholder="Order no., store, city, staff"
            value={query}
            onChange={(v) => reset(() => setQuery(v))}
          />
          <TableFilter label="Staff" value={staffId} onChange={(v) => reset(() => setStaffId(v))}>
            <option value="All">All staff</option>
            {staffOptions.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </TableFilter>
          <TableFilter
            label="City"
            value={city}
            onChange={(v) =>
              reset(() => {
                setCity(v);
                setStore("All");
              })
            }
          >
            <option value="All">All cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </TableFilter>
          <TableFilter label="Store" value={store} onChange={(v) => reset(() => setStore(v))}>
            <option value="All">All stores</option>
            {stores.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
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
          {anyFilter && (
            <button
              type="button"
              onClick={clearAll}
              className="cursor-pointer text-sm font-medium text-primary hover:underline"
            >
              Clear
            </button>
          )}
        </TableToolbar>

        <TableSummary
          shown={visible.length}
          total={totalOrders}
          noun="orders"
          totalValue={formatRupees(totalAmount)}
        />

        <TableScroll>
          <TableHead cols={COLS} minWidth="960px">
            <span>Order no.</span>
            <span>Date</span>
            <span>Staff</span>
            <span>Store</span>
            <span>City</span>
            <span className="text-right">Items</span>
            <span className="text-right">Total</span>
            <span className="text-right">Action</span>
          </TableHead>

          {ordersQuery.isLoading && !visible.length ? (
            <div className="py-12 text-center text-xs text-muted-foreground">Loading orders...</div>
          ) : ordersQuery.isError && !visible.length ? (
            <TableEmpty
              icon={ClipboardList}
              title="Unable to load orders"
              hint="Check your connection or sign-in session and refresh."
            />
          ) : visible.length === 0 ? (
            <TableEmpty
              icon={ClipboardList}
              title={anyFilter ? "No orders match these filters" : "No orders yet"}
              hint="Orders sent by marketing staff appear here."
            />
          ) : (
            visible.map((o) => {
              const t = orderTotals(o);
              const isVisit = isStoreVisitOrder(o);
              return (
                <div
                  key={o.id}
                  role="row"
                  tabIndex={0}
                  onClick={() => setViewingId(o.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setViewingId(o.id);
                    }
                  }}
                  className={`${ROW_CLASS} ${ROW_INTERACTIVE} cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary/40`}
                  style={{ gridTemplateColumns: COLS, minWidth: "960px" }}
                >
                  <span className="truncate text-sm font-semibold text-primary">{o.number}</span>
                  <span className={CELL}>{formatOrderDate(o.date)}</span>
                  <span className={CELL}>{o.staffName}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-foreground">{o.storeName}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {isVisit && o.remark ? `${o.area ? `${o.area} · ` : ""}${o.remark}` : o.area}
                    </span>
                  </span>
                  <span className={CELL}>{o.city}</span>
                  <span className={`${CELL} text-right tabular-nums`}>
                    {isVisit ? (
                      <span className="inline-flex rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                        Store Visit
                      </span>
                    ) : (
                      t.items
                    )}
                  </span>
                  <span className={MONEY}>{isVisit ? "—" : formatRupees(t.total)}</span>
                  <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 cursor-pointer px-2.5 text-xs text-primary hover:bg-primary/10"
                      onClick={(e) => {
                        e.stopPropagation();
                        setViewingId(o.id);
                      }}
                    >
                      View details
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </TableScroll>

        <TablePager
          page={safePage}
          pageCount={pageCount}
          onPage={setPage}
          total={totalOrders}
          pageSize={pageSize}
          onPageSizeChange={(sz) => reset(() => setPageSize(sz))}
        />
      </TableShell>

      {viewing && <OrderPanel order={viewing} onClose={() => setViewingId(null)} />}
    </section>
  );
}
