import * as React from "react";
import { Store as StoreIcon, Plus, MapPin, Pencil, Trash2, RefreshCw, Phone, Upload, Download } from "lucide-react";
import {
  TableShell,
  TableToolbar,
  TableSearch,
  TableFilter,
  TableSummary,
  TableScroll,
  TableHead,
  TablePager,
  TableEmpty,
  StatusBadge,
  ROW_CLASS,
  ROW_INTERACTIVE,
} from "@/components/admin-table";
import { Button } from "@/components/ui/button";
import { StoreDrawer } from "@/components/store-drawer";
import { StoreImportDialog } from "@/components/store-import-export-dialog";
import { StoreDeleteDialog } from "@/components/store-delete-dialog";
import { downloadAuthenticatedFile } from "@/lib/file-download";
import {
  useStoresQuery,
  useStoreFilterOptionsQuery,
  useCreateStoreMutation,
  useUpdateStoreMutation,
  useDeleteStoreMutation,
} from "@/hooks/useStores";
import { useStoreFilterHierarchy } from "@/hooks/useStoreFilterHierarchy";
import { toast } from "sonner";
import type { StoreItem, CreateStorePayload, UpdateStorePayload } from "@/lib/store-api";
import { useWorkspaceData, type Store as WorkspaceStore } from "@/lib/workspace-data";

const STORE_COLS = "minmax(180px,1.4fr) 95px 85px 150px 135px 130px minmax(160px,1.2fr) 135px 135px 110px 85px 75px";
const PAGE_SIZE = 12;

interface AdminStoresProps {
  sampleStates?: readonly string[] | undefined;
  stores?: WorkspaceStore[] | undefined;
  addStore?: ((store: Omit<WorkspaceStore, "id">) => void) | undefined;
  updateStore?: ((store: WorkspaceStore) => void) | undefined;
  deleteStore?: ((id: string) => void) | undefined;
  setNotice?: ((msg: string) => void) | undefined;
}

/**
 * Full Admin Stores Management module (Rule 1, Rule 3, Rule 7, Rule 10).
 * Integrated with TanStack Query, MongoDB backend, Zod validation, and reusable slide-over StoreDrawer.
 */
export function AdminStores({ sampleStates }: AdminStoresProps = {}) {
  const [search, setSearch] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState("All types");
  const [cityFilter, setCityFilter] = React.useState("All cities");
  const [stateFilter, setStateFilter] = React.useState("All states");
  const [districtFilter, setDistrictFilter] = React.useState("All districts");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [page, setPage] = React.useState(0);

  // Drawer & Edit states
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [drawerMode, setDrawerMode] = React.useState<"preview" | "edit">("preview");
  const [importOpen, setImportOpen] = React.useState(false);
  const [isExporting, setIsExporting] = React.useState(false);
  const [editingStore, setEditingStore] = React.useState<StoreItem | null>(null);

  // Delete confirmation dialog
  const [deleteTarget, setDeleteTarget] = React.useState<StoreItem | null>(null);

  // TanStack Query Hooks (Rule 7)
  const storesQuery = useStoresQuery({
    page: page + 1,
    limit: PAGE_SIZE,
    search: search.trim() || undefined,
    type: typeFilter !== "All types" ? typeFilter.toLowerCase() : undefined,
    city: cityFilter !== "All cities" ? cityFilter : undefined,
    state: stateFilter !== "All states" ? stateFilter : undefined,
    district: districtFilter !== "All districts" ? districtFilter : undefined,
    status: statusFilter !== "all" ? statusFilter : undefined,
  });

  const filterOptionsQuery = useStoreFilterOptionsQuery();
  const createMutation = useCreateStoreMutation();
  const updateMutation = useUpdateStoreMutation();
  const deleteMutation = useDeleteStoreMutation();

  // Also sync with workspace data for offline/mock fallback compatibility
  const ws = useWorkspaceData();

  const stores: StoreItem[] = React.useMemo(() => {
    if (storesQuery.data?.data) {
      return storesQuery.data.data;
    }
    // Fallback to local workspace if backend has not yet responded
    let filtered = ws.stores;
    if (search.trim()) {
      const q = search.toLowerCase();
      filtered = filtered.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.area.toLowerCase().includes(q) ||
          s.city.toLowerCase().includes(q)
      );
    }
    if (typeFilter !== "All types") {
      filtered = filtered.filter((s) => (s.type || "store") === typeFilter.toLowerCase());
    }
    if (cityFilter !== "All cities") {
      filtered = filtered.filter(
        (s) =>
          s.city.toLowerCase() === cityFilter.toLowerCase() ||
          s.area.toLowerCase() === cityFilter.toLowerCase()
      );
    }
    if (stateFilter !== "All states") {
      filtered = filtered.filter(
        (s) =>
          s.state.replace(/[\s_-]+/g, "").toLowerCase() ===
          stateFilter.replace(/[\s_-]+/g, "").toLowerCase()
      );
    }
    if (districtFilter !== "All districts") {
      filtered = filtered.filter(
        (s) =>
          (s.district && s.district.toLowerCase() === districtFilter.toLowerCase()) ||
          s.city.toLowerCase() === districtFilter.toLowerCase()
      );
    }

    return filtered.map((s) => ({
      id: s.id,
      name: s.name,
      code: "STR-MOCK",
      city: s.city,
      state: s.state,
      area: s.area,
      district: s.district || "",
      address: s.address || "",
      contactPhone: s.contactPhone || "",
      contactPhone2: s.contactPhone2 || "",
      type: s.type || "store",
      status: "active",
      camphorDiscount: s.camphorDiscount ?? 0,
      otherDiscount: s.otherDiscount ?? 0,
    }));
  }, [storesQuery.data, ws.stores, search, typeFilter, cityFilter, stateFilter, districtFilter]);

  const totalCount = storesQuery.data?.pagination?.total ?? stores.length;
  const pageCount = storesQuery.data?.pagination?.totalPages ?? Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  // Compute hierarchical State, District, and City filter options (Rule 1, Rule 2, Rule 7)
  const { availableStates, availableDistricts, availableCities } = useStoreFilterHierarchy({
    stateFilter,
    districtFilter,
    stores,
    filterOptionsData: filterOptionsQuery.data,
  });

  // Drawer Save Actions
  const handleSaveCreate = async (payload: CreateStorePayload) => {
    await createMutation.mutateAsync(payload);
    // Also mirror to workspace data
    const newStore: Omit<WorkspaceStore, "id"> = {
      name: payload.name,
      city: payload.city,
      state: payload.state,
      area: payload.area,
      address: payload.address || "",
      type: payload.type || "store",
      ...(payload.district ? { district: payload.district } : {}),
      camphorDiscount: payload.camphorDiscount ?? 0,
      otherDiscount: payload.otherDiscount ?? 0,
    };
    ws.addStore(newStore);
    toast.success(`Store outlet ${payload.name} created successfully`);
    setDrawerOpen(false);
  };

  const handleSaveUpdate = async (id: string, payload: UpdateStorePayload) => {
    await updateMutation.mutateAsync({ id, payload });
    // Also mirror to workspace data
    const updatedDistrict = payload.district ?? editingStore?.district;
    const updatedStore: WorkspaceStore = {
      id,
      name: payload.name || editingStore?.name || "",
      city: payload.city || editingStore?.city || "",
      state: payload.state || editingStore?.state || "",
      area: payload.area || editingStore?.area || "",
      address: payload.address || editingStore?.address || "",
      type: payload.type || editingStore?.type || "store",
      ...(payload.gst ? { gst: payload.gst } : editingStore?.gst ? { gst: editingStore.gst } : {}),
      ...(updatedDistrict ? { district: updatedDistrict } : {}),
      camphorDiscount: payload.camphorDiscount ?? editingStore?.camphorDiscount ?? 0,
      otherDiscount: payload.otherDiscount ?? editingStore?.otherDiscount ?? 0,
    };
    ws.updateStore(updatedStore);
    toast.success(`Store outlet updated successfully`);
    setDrawerOpen(false);
  };

  // Delete Action
  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.id.startsWith("demo-") || deleteTarget.code === "STR-MOCK") {
        ws.deleteStore(deleteTarget.id);
        toast.success(`Store ${deleteTarget.name} removed successfully`);
        setDeleteTarget(null);
        return;
      }
      await deleteMutation.mutateAsync(deleteTarget.id);
      ws.deleteStore(deleteTarget.id);
      toast.success(`Store ${deleteTarget.name} removed successfully`);
      setDeleteTarget(null);
    } catch (err: any) {
      if (err.status === 404) {
        ws.deleteStore(deleteTarget.id);
        toast.success(`Store ${deleteTarget.name} removed successfully`);
        setDeleteTarget(null);
        return;
      }
      toast.error(err.message || "Failed to delete store");
    }
  };

  return (
    <section aria-label="Store Management">
      {/* Page Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="app-kicker mb-1.5">FIELD OPERATIONS</p>
          <h1 className="app-page-title">Stores</h1>
          <p className="app-subtitle mt-1 max-w-2xl">
            Manage authorized agencies, store outlets, and territorial address directories.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isExporting}
            onClick={async () => {
              try {
                setIsExporting(true);
                await downloadAuthenticatedFile("/api/stores/export", "Stores_Export.csv");
                toast.success("Stores exported to CSV");
              } catch (err: unknown) {
                const message = err instanceof Error ? err.message : "Failed to export stores CSV";
                toast.error(message);
              } finally {
                setIsExporting(false);
              }
            }}
            className="h-9 px-3 text-xs font-semibold gap-1.5 rounded-lg border-border cursor-pointer"
          >
            <Download className="size-3.5" />
            {isExporting ? "Exporting..." : "Export CSV"}
          </Button>

          <Button
            variant="outline"
            size="sm"
            className="h-9 px-3 text-xs font-semibold gap-1.5 rounded-lg border-border cursor-pointer"
            onClick={() => setImportOpen(true)}
          >
            <Upload className="size-3.5" /> Import CSV
          </Button>

          <Button
            className="h-9 px-4 text-xs font-semibold gap-2 rounded-lg shadow-xs cursor-pointer"
            onClick={() => {
              setEditingStore(null);
              setDrawerMode("edit");
              setDrawerOpen(true);
            }}
          >
            <Plus className="size-4" /> Add store
          </Button>
        </div>
      </div>

      {/* Main Table Shell with Filters (Rule 3: Reusable Components) */}
      <TableShell>
        <TableToolbar>
          <TableSearch
            label="Search outlets"
            placeholder="Search name, code, area, city..."
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(0);
            }}
          />
          <TableFilter
            label="Filter by state"
            value={stateFilter}
            onChange={(v) => {
              setStateFilter(v);
              setDistrictFilter("All districts");
              setCityFilter("All cities");
              setPage(0);
            }}
          >
            <option>All states</option>
            {availableStates.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </TableFilter>

          <TableFilter
            label="Filter by district"
            value={districtFilter}
            onChange={(v) => {
              setDistrictFilter(v);
              setCityFilter("All cities");
              setPage(0);
            }}
          >
            <option>All districts</option>
            {availableDistricts.map((dst) => (
              <option key={dst} value={dst}>
                {dst}
              </option>
            ))}
          </TableFilter>

          <TableFilter
            label="Filter by city"
            value={cityFilter}
            onChange={(v) => {
              setCityFilter(v);
              setPage(0);
            }}
          >
            <option>All cities</option>
            {availableCities.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </TableFilter>

          <TableFilter
            label="Filter by type"
            value={typeFilter}
            onChange={(v) => {
              setTypeFilter(v);
              setPage(0);
            }}
          >
            <option value="All types">All types</option>
            <option value="agency">Agency</option>
            <option value="store">Store</option>
          </TableFilter>

          <TableFilter
            label="Filter by status"
            value={statusFilter}
            onChange={(v) => {
              setStatusFilter(v);
              setPage(0);
            }}
          >
            <option value="all">All statuses</option>
            <option value="active">Active only</option>
            <option value="inactive">Inactive only</option>
          </TableFilter>
        </TableToolbar>

        <TableSummary shown={stores.length} total={totalCount} noun="outlets" />

        <TableScroll>
          <TableHead cols={STORE_COLS} minWidth="1560px">
            <span>Outlet / Store</span>
            <span>Code</span>
            <span>Type</span>
            <span>GST Number</span>
            <span>State & District</span>
            <span>City & Area</span>
            <span>Address</span>
            <span>Contact 1</span>
            <span>Contact 2</span>
            <span>Discounts</span>
            <span>Status</span>
            <span className="text-right">Actions</span>
          </TableHead>

          {storesQuery.isLoading ? (
            <div className="flex h-32 items-center justify-center text-xs text-muted-foreground">
              <RefreshCw className="mr-2 size-4 animate-spin text-primary" />
              Loading store outlets from database...
            </div>
          ) : stores.length > 0 ? (
            stores.map((store) => (
              <div
                key={store.id}
                role="row"
                tabIndex={0}
                onClick={() => { setEditingStore(store); setDrawerMode("preview"); setDrawerOpen(true); }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setEditingStore(store); setDrawerMode("preview"); setDrawerOpen(true);
                  }
                }}
                className={`${ROW_CLASS} ${ROW_INTERACTIVE} cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary/40`}
                style={{ gridTemplateColumns: STORE_COLS, minWidth: "1560px" }}
              >
                {/* 1. Store Name */}
                <div className="min-w-0 pr-2">
                  <span className="block truncate text-sm font-semibold text-foreground" title={store.name}>
                    {store.name}
                  </span>
                </div>

                {/* 2. Store Code */}
                <div className="min-w-0">
                  <span className="inline-block truncate font-mono text-xs font-medium text-muted-foreground">
                    {store.code || "—"}
                  </span>
                </div>

                {/* 3. Type (Store / Agency) */}
                <div className="min-w-0">
                  <span className="inline-flex items-center rounded px-2 py-0.5 text-[11px] font-medium capitalize bg-secondary text-secondary-foreground border border-border">
                    {store.type || "store"}
                  </span>
                </div>

                {/* 4. GST Number */}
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

                {/* City & Area */}
                <div className="min-w-0">
                  <span className="block truncate text-sm text-foreground/90">{store.city}</span>
                  <span className="mt-0.5 block truncate text-xs text-muted-foreground">{store.area}</span>
                </div>

                {/* Address */}
                <div className="min-w-0">
                  <span className="flex items-center gap-1 truncate text-xs text-muted-foreground" title={store.address || ""}>
                    <MapPin className="size-3 shrink-0 text-muted-foreground/70" />
                    <span className="truncate">{store.address || "—"}</span>
                  </span>
                </div>

                {/* Contact 1 */}
                <div className="min-w-0">
                  {store.contactPhone ? (
                    <span className="flex items-center gap-1 truncate text-xs text-foreground font-medium" title={store.contactPhone}>
                      <Phone className="size-2.5 shrink-0 text-muted-foreground/70" />
                      <span className="truncate">{store.contactPhone}</span>
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </div>

                {/* Contact 2 */}
                <div className="min-w-0">
                  {store.contactPhone2 ? (
                    <span className="flex items-center gap-1 truncate text-xs text-foreground font-medium" title={store.contactPhone2}>
                      <Phone className="size-2.5 shrink-0 text-muted-foreground/70" />
                      <span className="truncate">{store.contactPhone2}</span>
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </div>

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
                <div
                  className="flex items-center justify-end gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    title="Edit store"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingStore(store);
                      setDrawerMode("edit");
                      setDrawerOpen(true);
                    }}
                    className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                  >
                    <Pencil className="size-3.5" />
                    <span className="sr-only">Edit</span>
                  </button>
                  <button
                    type="button"
                    title="Delete store"
                    onClick={() => setDeleteTarget(store)}
                    className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                  >
                    <Trash2 className="size-3.5" />
                    <span className="sr-only">Delete</span>
                  </button>
                </div>
              </div>
            ))
          ) : (
            <TableEmpty
              icon={StoreIcon}
              title="No outlets found"
              hint={search ? "Try refining your search keyword or filters." : "Tap 'Add store' to create your first outlet."}
            />
          )}
        </TableScroll>

        <TablePager
          page={page}
          pageCount={pageCount}
          onPage={setPage}
          total={totalCount}
          pageSize={PAGE_SIZE}
        />
      </TableShell>

      {/* Reusable Slide-over Store Drawer */}
      <StoreDrawer
        open={drawerOpen}
        store={editingStore}
        initialMode={drawerMode}
        onClose={() => setDrawerOpen(false)}
        onSaveCreate={handleSaveCreate}
        onSaveUpdate={handleSaveUpdate}
        isPending={createMutation.isPending || updateMutation.isPending}
        sampleStates={availableStates}
        sampleCities={availableCities}
        sampleDistricts={availableDistricts}
      />

      {/* Bulk Import Stores Dialog */}
      <StoreImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onSuccess={() => storesQuery.refetch()}
      />

      {/* Delete Confirmation Alert Dialog */}
      <StoreDeleteDialog
        store={deleteTarget}
        isPending={deleteMutation.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
      />
    </section>
  );
}
