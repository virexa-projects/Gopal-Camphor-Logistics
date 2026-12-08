import * as React from "react";
import { Plus, MapPin, Loader2, RefreshCw, Pencil, Trash2, Globe, Building2, Map } from "lucide-react";
import { toast } from "sonner";
import {
  CELL,
  ROW_CLASS,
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  useLocationsQuery,
  useLocationTreeQuery,
  useDeleteLocationMutation,
} from "@/hooks/useLocations";
import { LocationDialog } from "@/components/location-dialog";
import type { LocationItem } from "@/lib/location-api";

const LOCATION_COLS = "1.2fr 1.2fr 1.2fr 0.8fr 80px";

/**
 * Reusable AdminLocations component for Master Location Management (Rule 1, Rule 3, Rule 4, Rule 8, Rule 10).
 * Manages the single authoritative source of States, Districts, and Cities used across all dropdowns.
 */
export function AdminLocations() {
  const [search, setSearch] = React.useState("");
  const [stateFilter, setStateFilter] = React.useState("All states");
  const [districtFilter, setDistrictFilter] = React.useState("All districts");
  const [cityFilter, setCityFilter] = React.useState("All cities");

  // TanStack Query for Master Locations & Tree Hierarchy with server-side query filters (Rule 7 & Rule 10)
  const queryParams = React.useMemo(() => {
    return {
      limit: 10000,
      state: stateFilter !== "All states" && stateFilter !== "All" ? stateFilter : undefined,
      district: districtFilter !== "All districts" && districtFilter !== "All" ? districtFilter : undefined,
      search: search.trim() ? search.trim() : undefined,
    };
  }, [stateFilter, districtFilter, search]);

  const locationsQuery = useLocationsQuery(queryParams);
  const treeQuery = useLocationTreeQuery();
  const deleteMutation = useDeleteLocationMutation();

  // Modal Dialog States
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingLocation, setEditingLocation] = React.useState<LocationItem | null>(null);

  // Delete Alert States
  const [deleteId, setDeleteId] = React.useState<string | null>(null);
  const [deleteLabel, setDeleteLabel] = React.useState("");

  const rawLocations = React.useMemo(() => {
    return locationsQuery.data?.data || [];
  }, [locationsQuery.data?.data]);

  const tree = treeQuery.data?.data;
  const availableStates = React.useMemo(() => tree?.states || [], [tree?.states]);
  const availableDistricts = React.useMemo(() => tree?.districts || [], [tree?.districts]);

  const findCaseMatch = <T,>(record: Record<string, T> | undefined, target: string): T | undefined => {
    if (!record) return undefined;
    const lower = target.toLowerCase();
    const key = Object.keys(record).find((k) => k.toLowerCase() === lower);
    return key ? record[key] : undefined;
  };

  // Filter districts available in toolbar depending on selected state filter (case-insensitive)
  const filterDistricts = React.useMemo(() => {
    if (stateFilter !== "All states" && stateFilter !== "All") {
      const matched = findCaseMatch(tree?.districtsByState, stateFilter);
      if (matched) return matched;
    }
    return availableDistricts;
  }, [stateFilter, tree?.districtsByState, availableDistricts]);

  // Filter cities available in toolbar depending on selected state and district (case-insensitive)
  const filterCities = React.useMemo(() => {
    if (districtFilter !== "All districts" && districtFilter !== "All") {
      const matchedDist = findCaseMatch(tree?.citiesByDistrict, districtFilter);
      if (matchedDist) return matchedDist;
    }
    if (stateFilter !== "All states" && stateFilter !== "All") {
      const matchedState = findCaseMatch(tree?.citiesByState, stateFilter);
      if (matchedState) return matchedState;
      const targetState = stateFilter.toLowerCase();
      const inState = rawLocations
        .filter((l) => l.state.toLowerCase() === targetState && l.city)
        .map((l) => l.city as string);
      return Array.from(new Set(inState)).sort();
    }
    return tree?.cities || [];
  }, [stateFilter, districtFilter, tree, rawLocations]);

  // Filtered Locations client-side refinement
  const filteredLocations = React.useMemo(() => {
    let list = rawLocations;

    if (cityFilter !== "All cities" && cityFilter !== "All") {
      const targetCity = cityFilter.toLowerCase();
      list = list.filter((loc) => (loc.city || "").toLowerCase() === targetCity);
    }

    return list;
  }, [rawLocations, cityFilter]);

  const paging = usePaged(filteredLocations);

  const hasActiveFilters = Boolean(
    search.trim() ||
      (stateFilter !== "All states" && stateFilter !== "All") ||
      (districtFilter !== "All districts" && districtFilter !== "All") ||
      (cityFilter !== "All cities" && cityFilter !== "All")
  );

  const handleClearFilters = () => {
    setSearch("");
    setStateFilter("All states");
    setDistrictFilter("All districts");
    setCityFilter("All cities");
    paging.reset();
  };

  const openAddDialog = () => {
    setEditingLocation(null);
    setDialogOpen(true);
  };

  const openEditDialog = (loc: LocationItem) => {
    setEditingLocation(loc);
    setDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteMutation.mutateAsync(deleteId);
      setDeleteId(null);
    } catch {
      // Error toast emitted by useDeleteLocationMutation
    }
  };

  return (
    <section aria-label="Master Locations">
      {/* Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="app-kicker mb-1.5">TERRITORY CONTROL</p>
          <h1 className="app-page-title">
            Master Locations
          </h1>
          <p className="app-subtitle mt-1 max-w-2xl">
            Authoritative States, Districts, and Cities database. All dropdowns in Stores, Product Pricing, and Orders use this master catalog.
          </p>
        </div>
        <Button
          className="h-9 px-4 text-xs font-semibold gap-2 rounded-lg shadow-xs cursor-pointer"
          onClick={openAddDialog}
        >
          <Plus className="size-4" /> Add location
        </Button>
      </div>

      {/* Quick Stats Banner */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Globe className="size-4 text-primary" /> Active States
          </div>
          <p className="mt-2 font-display text-2xl font-bold">{tree?.states?.length ?? 0}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Map className="size-4 text-primary" /> Pricing Districts
          </div>
          <p className="mt-2 font-display text-2xl font-bold">{tree?.districts?.length ?? 0}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Building2 className="size-4 text-primary" /> Cities &amp; Towns
          </div>
          <p className="mt-2 font-display text-2xl font-bold">{tree?.cities?.length ?? 0}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <MapPin className="size-4 text-primary" /> Total Entries
          </div>
          <p className="mt-2 font-display text-2xl font-bold">
            {locationsQuery.data?.pagination?.total ?? rawLocations.length}
          </p>
        </div>
      </div>

      {/* Table Shell with Toolbar */}
      <TableShell>
        <TableToolbar>
          <TableSearch
            label="Search locations"
            placeholder="Search state, district, city..."
            value={search}
            onChange={(v) => {
              setSearch(v);
              paging.reset();
            }}
          />

          <TableFilter
            label="State"
            value={stateFilter}
            onChange={(v) => {
              setStateFilter(v);
              setDistrictFilter("All districts");
              setCityFilter("All cities");
              paging.reset();
            }}
          >
            <option value="All states">All states</option>
            {availableStates.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </TableFilter>

          <TableFilter
            label="District"
            value={districtFilter}
            onChange={(v) => {
              setDistrictFilter(v);
              setCityFilter("All cities");
              paging.reset();
            }}
          >
            <option value="All districts">All districts</option>
            {filterDistricts.map((dst) => (
              <option key={dst} value={dst}>
                {dst}
              </option>
            ))}
          </TableFilter>

          <TableFilter
            label="City"
            value={cityFilter}
            onChange={(v) => {
              setCityFilter(v);
              paging.reset();
            }}
          >
            <option value="All cities">All cities</option>
            {filterCities.map((ct) => (
              <option key={ct} value={ct}>
                {ct}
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
            title="Refresh locations"
            onClick={() => {
              void locationsQuery.refetch();
              void treeQuery.refetch();
            }}
          >
            <RefreshCw className={`size-4 ${locationsQuery.isFetching ? "animate-spin" : ""}`} />
          </Button>
        </TableToolbar>

        <TableSummary
          shown={filteredLocations.length}
          total={rawLocations.length}
          noun={rawLocations.length === 1 ? "location" : "locations"}
        />

        <TableScroll>
          <TableHead cols={LOCATION_COLS} minWidth="720px">
            <span>State</span>
            <span>District (Pricing Territory)</span>
            <span>City / Town</span>
            <span>Status</span>
            <span className="text-right">Actions</span>
          </TableHead>

          {locationsQuery.isLoading ? (
            <div className="flex h-40 items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Loading master locations...
            </div>
          ) : rawLocations.length === 0 ? (
            <TableEmpty
              icon={MapPin}
              title="No locations configured yet"
              hint="Click 'Add location' to register states, districts, and cities."
            />
          ) : filteredLocations.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center text-sm text-muted-foreground">
              <MapPin className="mb-3 size-9 text-muted-foreground/40" />
              <p className="font-medium text-foreground">No matching locations found</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Try adjusting your search query or reset your applied filters.
              </p>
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
            paging.visible.map((loc) => (
              <div
                key={loc.id}
                className={ROW_CLASS}
                style={{ gridTemplateColumns: LOCATION_COLS, minWidth: "720px" }}
              >
                <span className="flex items-center gap-2 font-medium text-foreground">
                  <MapPin className="size-3.5 text-primary shrink-0" />
                  <span className="truncate">{loc.state}</span>
                </span>
                <span className={CELL}>
                  {loc.district ? (
                    <span className="font-medium text-foreground">{loc.district}</span>
                  ) : (
                    <span className="text-muted-foreground italic">All districts</span>
                  )}
                </span>
                <span className={CELL}>
                  {loc.city ? (
                    <span>{loc.city}</span>
                  ) : (
                    <span className="text-muted-foreground italic">—</span>
                  )}
                </span>
                <StatusBadge on={loc.active} onLabel="Active" offLabel="Inactive" />
                <div className="flex items-center justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-muted-foreground hover:text-foreground cursor-pointer"
                    title="Edit location"
                    onClick={() => openEditDialog(loc)}
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-muted-foreground hover:text-destructive cursor-pointer"
                    title="Delete location"
                    onClick={() => {
                      setDeleteId(loc.id);
                      setDeleteLabel(`${loc.state}${loc.district ? ` > ${loc.district}` : ""}${loc.city ? ` > ${loc.city}` : ""}`);
                    }}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </TableScroll>

        <TablePager
          page={paging.page}
          pageCount={paging.pageCount}
          onPage={paging.setPage}
          total={filteredLocations.length}
          pageSize={PAGE_SIZE}
        />
      </TableShell>

      {/* Add / Edit Location Dialog */}
      <LocationDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingLocation={editingLocation}
      />

      {/* Delete Confirmation Alert */}
      <AlertDialog open={Boolean(deleteId)} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Location from Master?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove <strong>{deleteLabel}</strong>? Existing stores or prices tied to this location will remain intact, but it will be removed from master dropdown lists.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="cursor-pointer">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 cursor-pointer"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
