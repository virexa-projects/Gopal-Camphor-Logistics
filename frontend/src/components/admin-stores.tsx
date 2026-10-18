import * as React from "react";
import { Store, Plus, Save, MapPin, Check } from "lucide-react";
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
  ROW_CLASS,
  CELL,
} from "@/components/admin-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MasterRecordActions } from "@/components/master-record-actions";
import {
  sampleStates as defaultSampleStates,
  useWorkspaceData,
  type Store as StoreType,
} from "@/lib/workspace-data";

const STORE_COLS = "minmax(0,1.5fr) 0.8fr 0.8fr minmax(0,1.6fr) 96px";
const STORE_PAGE_SIZE = 12;

interface AdminStoresProps {
  stores?: StoreType[];
  addStore?: (store: Omit<StoreType, "id">) => void;
  updateStore?: (store: StoreType) => void;
  deleteStore?: (id: string) => void;
  sampleStates?: readonly string[];
  setNotice?: (msg: string) => void;
}

export function AdminStores(props: AdminStoresProps = {}) {
  const ws = useWorkspaceData();
  const stores = props.stores ?? ws.stores;
  const addStore = props.addStore ?? ws.addStore;
  const updateStore = props.updateStore ?? ws.updateStore;
  const deleteStore = props.deleteStore ?? ws.deleteStore;
  const sampleStates = props.sampleStates ?? defaultSampleStates;
  const [internalNotice, setInternalNotice] = React.useState("");
  const setNotice = props.setNotice ?? setInternalNotice;

  const [storeForm, setStoreForm] = React.useState(false);
  const [storeSearch, setStoreSearch] = React.useState("");
  const [storeCityFilter, setStoreCityFilter] = React.useState("All cities");
  const [storePage, setStorePage] = React.useState(0);

  const [storeName, setStoreName] = React.useState("");
  const [storeArea, setStoreArea] = React.useState("");
  const [storeCity, setStoreCity] = React.useState("");
  const [storeState, setStoreState] = React.useState<string>(sampleStates[0] ?? "Tamil Nadu");
  const [storeAddress, setStoreAddress] = React.useState("");
  const [storeDistrict, setStoreDistrict] = React.useState("");

  const storeCities = React.useMemo(() => Array.from(new Set(stores.map((store) => store.city))).sort(), [stores]);

  const filteredStores = React.useMemo(() => {
    const query = storeSearch.trim().toLowerCase();
    return stores.filter((store) => {
      const matchesCity = storeCityFilter === "All cities" || store.city === storeCityFilter;
      const matchesQuery =
        !query || `${store.name} ${store.area} ${store.city} ${store.state} ${store.address}`.toLowerCase().includes(query);
      return matchesCity && matchesQuery;
    });
  }, [stores, storeSearch, storeCityFilter]);

  const storePageCount = Math.max(1, Math.ceil(filteredStores.length / STORE_PAGE_SIZE));
  const safeStorePage = Math.min(storePage, storePageCount - 1);
  const pagedStores = filteredStores.slice(safeStorePage * STORE_PAGE_SIZE, safeStorePage * STORE_PAGE_SIZE + STORE_PAGE_SIZE);

  return (
    <section>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 text-xs font-semibold text-primary">FIELD OPERATIONS</p>
          <h1 className="font-display text-[27px] font-semibold leading-tight md:text-[31px]">Stores</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            Manage authorized retail stores, delivery outlets, and address records.
          </p>
        </div>
      </div>

      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
            <Store className="size-4" />
          </span>
          <div>
            <h2 className="font-display text-base font-semibold">Outlet directory</h2>
            <p className="mt-1 text-xs text-muted-foreground">Grouped by city and store name in the order form.</p>
          </div>
        </div>
        <Button size="sm" onClick={() => setStoreForm((open) => !open)} className="gap-1.5 self-start sm:self-auto">
          <Plus className="size-4" /> Add store
        </Button>
      </div>

      {internalNotice && (
        <div role="status" className="mb-4 flex items-start gap-2 rounded-md border border-success/20 bg-success/5 px-3 py-2.5 text-xs leading-5 text-success">
          <Check className="mt-0.5 size-3.5 shrink-0" />
          {internalNotice}
        </div>
      )}

      {storeForm && (
        <form
          className="mb-5 rounded-md border border-primary/25 bg-card p-4 md:p-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (!storeName.trim() || !storeArea.trim() || !storeCity.trim()) return;
            addStore({
              name: storeName.trim(),
              area: storeArea.trim(),
              city: storeCity.trim(),
              district: storeDistrict.trim() || storeCity.trim(),
              state: storeState,
              address: storeAddress.trim() || `${storeArea.trim()}, ${storeCity.trim()}`,
            });
            setNotice("Outlet added to this browser preview.");
            setStoreName("");
            setStoreArea("");
            setStoreCity("");
            setStoreAddress("");
            setStoreDistrict("");
            setStoreForm(false);
          }}
        >
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold">New outlet</h3>
              <p className="mt-1 text-xs text-muted-foreground">Use the location details the field team recognises.</p>
            </div>
            <Button type="button" size="sm" variant="ghost" onClick={() => setStoreForm(false)}>
              Cancel
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block min-w-0 text-xs font-semibold text-muted-foreground">
              <span className="mb-1.5 block">Store / chain name</span>
              <Input required value={storeName} onChange={(e) => setStoreName(e.target.value)} placeholder="e.g. DMart" />
            </label>
            <label className="block min-w-0 text-xs font-semibold text-muted-foreground">
              <span className="mb-1.5 block">City</span>
              <Input required value={storeCity} onChange={(e) => setStoreCity(e.target.value)} placeholder="e.g. Coimbatore" />
            </label>
            <label className="block min-w-0 text-xs font-semibold text-muted-foreground">
              <span className="mb-1.5 block">Outlet area</span>
              <Input required value={storeArea} onChange={(e) => setStoreArea(e.target.value)} placeholder="e.g. Peelamedu" />
            </label>
            <label className="block min-w-0 text-xs font-semibold text-muted-foreground">
              <span className="mb-1.5 block">District</span>
              <Input value={storeDistrict} onChange={(e) => setStoreDistrict(e.target.value)} placeholder="Defaults to city" />
            </label>
            <label className="block min-w-0 text-xs font-semibold text-muted-foreground">
              <span className="mb-1.5 block">State</span>
              <Input required value={storeState} onChange={(e) => setStoreState(e.target.value)} />
            </label>
            <label className="block min-w-0 text-xs font-semibold text-muted-foreground">
              <span className="mb-1.5 block">Full address</span>
              <Input required value={storeAddress} onChange={(e) => setStoreAddress(e.target.value)} placeholder="Full outlet address" />
            </label>
            <div className="flex items-end sm:col-span-2 justify-end">
              <Button type="submit" className="gap-2">
                <Save className="size-4" /> Save outlet
              </Button>
            </div>
          </div>
        </form>
      )}

      <TableShell>
        <TableToolbar>
          <TableSearch
            label="Search outlets"
            placeholder="Search name, area, address"
            value={storeSearch}
            onChange={(v) => {
              setStoreSearch(v);
              setStorePage(0);
            }}
          />
          <TableFilter
            label="Filter by city"
            value={storeCityFilter}
            onChange={(v) => {
              setStoreCityFilter(v);
              setStorePage(0);
            }}
          >
            <option>All cities</option>
            {storeCities.map((city) => (
              <option key={city}>{city}</option>
            ))}
          </TableFilter>
        </TableToolbar>
        <TableSummary shown={filteredStores.length} total={stores.length} noun="outlets" />
        <TableScroll>
          <TableHead cols={STORE_COLS} minWidth="760px">
            <span>Outlet</span>
            <span>City</span>
            <span>State</span>
            <span>Address</span>
            <span className="text-right">Actions</span>
          </TableHead>
          {pagedStores.length ? (
            pagedStores.map((store) => (
              <div key={store.id} className={ROW_CLASS} style={{ gridTemplateColumns: STORE_COLS, minWidth: "760px" }}>
                <span className="flex min-w-0 items-center gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-sm bg-secondary text-foreground">
                    <Store className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-foreground">{store.name}</span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">{store.area}</span>
                  </span>
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm text-foreground/80">{store.city}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {store.district ? `${store.district} district` : "District not set"}
                  </span>
                </span>
                <span className="truncate text-sm text-foreground/80">{store.state}</span>
                <span className="flex min-w-0 items-start gap-1.5 text-xs leading-5 text-muted-foreground">
                  <MapPin className="mt-1 size-3.5 shrink-0" />
                  <span className="line-clamp-2">{store.address}</span>
                </span>
                <MasterRecordActions
                  name={`${store.name} · ${store.area}`}
                  fields={[
                    { key: "name", label: "Store / chain name", value: store.name },
                    { key: "city", label: "City", value: store.city },
                    { key: "district", label: "District", value: store.district ?? "" },
                    { key: "state", label: "State", value: store.state },
                    { key: "area", label: "Outlet area", value: store.area },
                    { key: "address", label: "Full address", value: store.address },
                  ]}
                  onSave={(values) => {
                    updateStore({
                      ...store,
                      name: (values["name"] ?? "").trim(),
                      city: (values["city"] ?? "").trim(),
                      district: (values["district"] ?? "").trim(),
                      state: (values["state"] ?? "").trim(),
                      area: (values["area"] ?? "").trim(),
                      address: (values["address"] ?? "").trim(),
                    });
                    setNotice("Outlet updated in this browser preview.");
                  }}
                  onDelete={() => {
                    deleteStore(store.id);
                    setNotice("Outlet deleted from this browser preview.");
                  }}
                />
              </div>
            ))
          ) : (
            <TableEmpty icon={Store} title="No outlets found" hint="Try a different name, area or city." />
          )}
        </TableScroll>
        <TablePager page={safeStorePage} pageCount={storePageCount} onPage={setStorePage} />
      </TableShell>
    </section>
  );
}
