import { useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AlertTriangle, Copy, Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownSelect } from "@/components/ui/dropdown-select";
import { ALL_AGENCIES, ALL_DISTRICTS } from "@/lib/workspace-data";
import type { Product, RegionalPrice } from "@/lib/workspace-data";
import { diffPriceRows, rowsFromPrices, validatePriceRows, type PriceRow } from "@/lib/price-rows";

const GST_RATES = [0, 5, 12, 18, 28];
const newKey = () => `new-${Math.random().toString(36).slice(2)}`;

export interface StoreLocationRef {
  name: string;
  state?: string | undefined;
  district?: string | undefined;
  city?: string | undefined;
}

function normalizeLocationName(name?: string): string {
  if (!name) return "";
  return name
    .toLowerCase()
    .replace(/\s+(district|dist\.?)$/i, "")
    .trim();
}

/**
 * Returns store dropdown options filtered by the row's state and district (Rule 1, Rule 3).
 * E.g., Selecting Tamil Nadu & Coimbatore returns Coimbatore stores (DMart Peelamedu, Kovai Murugan Agency, etc.)
 */
export function getRowStoreOptions(
  rowState?: string,
  rowDistrict?: string,
  currentRowAgency?: string,
  stores: StoreLocationRef[] = [],
  fallbackAgencies: string[] = []
): Array<{ value: string; label: string }> {
  const defaultOption = { value: ALL_AGENCIES, label: "All" };

  const normState = normalizeLocationName(rowState);
  const normDistrict = normalizeLocationName(rowDistrict);
  const isDistrictAll =
    !rowDistrict ||
    normDistrict === "" ||
    normDistrict === "all" ||
    normDistrict === normalizeLocationName(ALL_DISTRICTS);

  let candidateNames: string[] = [];

  if (stores && stores.length > 0) {
    const matched = stores.filter((s) => {
      if (!s.name) return false;
      const sState = normalizeLocationName(s.state);
      const sDistrict = normalizeLocationName(s.district);
      const sCity = normalizeLocationName(s.city);

      // If a state is selected in the row, store state must match
      if (normState && sState && sState !== normState) {
        return false;
      }

      // If a specific district is selected (not "All"), store district or city must match
      if (!isDistrictAll) {
        const districtMatches =
          sDistrict &&
          (sDistrict === normDistrict ||
            sDistrict.includes(normDistrict) ||
            normDistrict.includes(sDistrict));
        const cityMatches =
          sCity &&
          (sCity === normDistrict ||
            sCity.includes(normDistrict) ||
            normDistrict.includes(sCity));
        if (!districtMatches && !cityMatches) {
          return false;
        }
      }

      return true;
    });

    candidateNames = matched.map((s) => s.name);
  } else {
    candidateNames = fallbackAgencies.filter((a) => a && a !== ALL_AGENCIES && a !== "All");
  }

  const uniqueNames = Array.from(new Set(candidateNames.filter(Boolean))).sort();

  const options: Array<{ value: string; label: string }> = [
    defaultOption,
    ...uniqueNames.map((name) => ({ value: name, label: name })),
  ];

  // Preserve the row's currently selected agency if it's already populated and not "All"
  if (
    currentRowAgency &&
    currentRowAgency !== ALL_AGENCIES &&
    currentRowAgency !== "All" &&
    !options.some((o) => o.value.toLowerCase() === currentRowAgency.toLowerCase())
  ) {
    options.push({ value: currentRowAgency, label: currentRowAgency });
  }

  return options;
}

/** One side panel holding every price for a product; add, copy, remove rows, then save all at once. */
export function ProductPricesPanel({ open, productId, products, prices, states, districts, districtsByState = {}, agencies, stores = [], onClose, onSave }: {
  open: boolean;
  productId: string | null; // null = ask which product first
  products: Product[];
  prices: RegionalPrice[];
  states: string[];
  districts: string[];
  districtsByState?: Record<string, string[]>;
  agencies: string[];
  stores?: StoreLocationRef[];
  onClose: () => void;
  onSave: (changes: ReturnType<typeof diffPriceRows>, productName: string, productId?: string) => void;
}) {
  const [selectedId, setSelectedId] = useState("");
  const [rows, setRows] = useState<PriceRow[]>([]);
  const product = products.find((item) => item.id === selectedId);
  const original = useMemo(() => prices.filter((price) => price.productId === selectedId), [prices, selectedId]);

  function blankRow(from?: PriceRow): PriceRow {
    return {
      key: newKey(),
      state: from?.state ?? "",
      district: from?.district ?? "",
      agency: from?.agency ?? ALL_AGENCIES,
      amount: "",
      gstRate: from?.gstRate ?? "0",
    };
  }
  function load(id: string) {
    setSelectedId(id);
    const existing = rowsFromPrices(prices.filter((price) => price.productId === id));
    setRows(
      existing.length
        ? existing.map((r) => ({
            ...r,
            agency: !r.agency || r.agency === "All" ? ALL_AGENCIES : r.agency,
          }))
        : [blankRow()],
    );
  }

  useEffect(() => {
    if (!open) {
      setSelectedId("");
      setRows([]);
      return;
    }
    if (productId) load(productId);
    else { setSelectedId(""); setRows([]); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, productId]);

  const check = validatePriceRows(rows);
  const changes = diffPriceRows(selectedId, original, rows);
  const changeCount = changes.added.length + changes.updated.length + changes.deleted.length;
  const update = (key: string, patch: Partial<PriceRow>) => setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/40" />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 right-0 z-50 flex h-dvh w-full max-w-3xl flex-col border-l border-border bg-background shadow-xl outline-none">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-b border-border px-5 py-4 md:px-6">
            <div className="min-w-0">
              <Dialog.Title className="truncate font-display text-lg font-semibold">{product ? `Prices · ${product.name}` : "Add price"}</Dialog.Title>
              <p className="mt-0.5 text-xs text-muted-foreground">{product ? `${product.unit} · add every state, district or store price here, then save once.` : "Choose the product to price."}</p>
            </div>
            <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Close prices"><X /></Button></Dialog.Close>
          </div>

          <div className="flex-1 overflow-y-auto overflow-x-hidden px-4 py-4 md:px-6">
            {!productId && (
              <div className="mb-4">
                <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  Product
                </label>
                <DropdownSelect
                  id="select-product-to-price"
                  value={selectedId}
                  onChange={(val) => load(val)}
                  options={products.map((item) => ({
                    value: item.id,
                    label: `${item.name} · ${item.unit}`,
                  }))}
                  placeholder="Select a product..."
                  searchPlaceholder="Search product..."
                  searchable={true}
                  creatable={false}
                  triggerClassName="h-10 text-sm bg-background border-input"
                />
              </div>
            )}

            {product && (
              <>
                <div className="hidden grid-cols-[minmax(0,1.15fr)_minmax(0,1.15fr)_minmax(0,1.2fr)_95px_76px_68px] gap-2 px-1 pb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground md:grid">
                  <span>State</span><span>District</span><span>Store</span><span>Price (Excl.)</span><span>GST</span><span className="sr-only">Actions</span>
                </div>
                <div className="space-y-2">
                  {rows.map((row, index) => {
                    const dup = check.duplicates.has(row.key);
                    const bad = check.incomplete.has(row.key);
                    const rowState = row.state?.trim();
                    const rowDistricts = rowState && districtsByState[rowState] ? districtsByState[rowState] : districts;

                    return (
                      <div key={row.key} className={`grid grid-cols-2 gap-2 rounded-md border p-2 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1.15fr)_minmax(0,1.2fr)_90px_76px_68px] md:items-center md:border-transparent md:p-1 ${dup ? "border-destructive/40 md:border-destructive/40" : bad ? "border-warning/40 md:border-warning/40" : "border-border"}`}>
                        <DropdownSelect
                          id={`row-${index}-state`}
                          value={row.state}
                          onChange={(v) => {
                            const newValid = v && districtsByState[v] ? districtsByState[v] : [];
                            const shouldReset = row.district && row.district !== ALL_DISTRICTS && !newValid.includes(row.district);
                            const nextDistrict = shouldReset ? ALL_DISTRICTS : row.district;
                            const nextStoreOptions = getRowStoreOptions(v, nextDistrict, undefined, stores, agencies);
                            const isStoreValid =
                              !row.agency ||
                              row.agency === ALL_AGENCIES ||
                              row.agency === "All" ||
                              nextStoreOptions.some((s) => s.value.toLowerCase() === row.agency.toLowerCase());

                            update(row.key, {
                              state: v,
                              district: nextDistrict,
                              ...(!isStoreValid ? { agency: ALL_AGENCIES } : {}),
                            });
                          }}
                          onCreateOption={(newVal) => {
                            update(row.key, { state: newVal });
                          }}
                          options={states}
                          placeholder="Select state..."
                          searchPlaceholder="Search or type state..."
                          creatable={true}
                          className="w-full min-w-0"
                          triggerClassName="h-9 px-2.5 text-xs bg-background"
                        />
                        <DropdownSelect
                          id={`row-${index}-district`}
                          value={row.district || ""}
                          onChange={(v) => {
                            const nextStoreOptions = getRowStoreOptions(row.state, v, undefined, stores, agencies);
                            const isStoreValid =
                              !row.agency ||
                              row.agency === ALL_AGENCIES ||
                              row.agency === "All" ||
                              nextStoreOptions.some((s) => s.value.toLowerCase() === row.agency.toLowerCase());

                            update(row.key, {
                              district: v,
                              ...(!isStoreValid ? { agency: ALL_AGENCIES } : {}),
                            });
                          }}
                          onCreateOption={(newVal) => {
                            if (newVal !== ALL_DISTRICTS) {
                              const nextStoreOptions = getRowStoreOptions(row.state, newVal, undefined, stores, agencies);
                              const isStoreValid =
                                !row.agency ||
                                row.agency === ALL_AGENCIES ||
                                row.agency === "All" ||
                                nextStoreOptions.some((s) => s.value.toLowerCase() === row.agency.toLowerCase());

                              update(row.key, {
                                district: newVal,
                                ...(!isStoreValid ? { agency: ALL_AGENCIES } : {}),
                              });
                            }
                          }}
                          options={[ALL_DISTRICTS, ...rowDistricts]}
                          placeholder="Select district..."
                          searchPlaceholder="Search or type district..."
                          creatable={true}
                          className="w-full min-w-0"
                          triggerClassName="h-9 px-2.5 text-xs bg-background"
                        />
                        <DropdownSelect
                          id={`row-${index}-store`}
                          value={row.agency || ALL_AGENCIES}
                          onChange={(v) => update(row.key, { agency: v === "All" ? ALL_AGENCIES : v })}
                          onCreateOption={(newVal) => {
                            const cleaned = newVal.trim();
                            update(row.key, { agency: cleaned.toLowerCase() === "all" ? ALL_AGENCIES : cleaned });
                          }}
                          options={getRowStoreOptions(row.state, row.district, row.agency, stores, agencies)}
                          placeholder="Select store..."
                          searchPlaceholder="Search or type store..."
                          creatable={true}
                          className="col-span-2 md:col-span-1 w-full min-w-0"
                          triggerClassName="h-9 px-2.5 text-xs bg-background"
                        />
                        <Input
                          aria-label={`Row ${index + 1} price`}
                          type="number"
                          min="0"
                          step="0.01"
                          inputMode="decimal"
                          value={row.amount}
                          onChange={(event) => update(row.key, { amount: event.target.value })}
                          placeholder="0.00"
                          className="h-9 text-xs tabular-nums bg-background"
                        />
                        <DropdownSelect
                          id={`row-${index}-gst`}
                          value={row.gstRate !== undefined ? String(row.gstRate) : "0"}
                          onChange={(v) => update(row.key, { gstRate: v })}
                          options={GST_RATES.map((rate) => ({
                            value: String(rate),
                            label: `${rate}%`,
                          }))}
                          placeholder="0%"
                          searchable={false}
                          creatable={false}
                          align="right"
                          className="w-full min-w-0"
                          triggerClassName="h-9 px-2 text-xs bg-background"
                          menuClassName="min-w-[6.5rem] w-auto right-0"
                        />
                        <div className="col-span-2 flex justify-end gap-1 md:col-span-1">
                          <Button type="button" variant="ghost" size="icon" className="size-7.5" aria-label={`Copy row ${index + 1}`} title="Copy row" onClick={() => setRows((current) => { const at = current.findIndex((item) => item.key === row.key); const copy = { ...row, key: newKey() }; delete copy.id; return [...current.slice(0, at + 1), copy, ...current.slice(at + 1)]; })}><Copy className="size-3.5" /></Button>
                          <Button type="button" variant="ghost" size="icon" className="size-7.5 text-destructive hover:bg-destructive/10" aria-label={`Remove row ${index + 1}`} title="Remove row" onClick={() => setRows((current) => current.filter((item) => item.key !== row.key))}><Trash2 className="size-3.5" /></Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <Button type="button" variant="outline" className="mt-3 w-full gap-2 border-dashed" onClick={() => setRows((current) => [...current, blankRow(current[current.length - 1])])}><Plus className="size-4" />Add another price</Button>

                {check.duplicates.size > 0 && <p role="alert" className="mt-3 flex items-start gap-2 text-xs text-destructive"><AlertTriangle className="mt-0.5 size-3.5 shrink-0" />Highlighted rows have the same state, district and store. Change or remove one.</p>}
              </>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-4 md:px-6">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button
              type="button"
              className="gap-2"
              disabled={!product || !check.valid || changeCount === 0}
              onClick={() => {
                if (!product) return;
                onSave(changes, product.name, product.id);
                setSelectedId("");
                setRows([]);
                onClose();
              }}
            >
              <Save className="size-4" />{changeCount ? `Save ${changeCount} change${changeCount === 1 ? "" : "s"}` : "No changes"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
