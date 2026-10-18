import { useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AlertTriangle, Copy, Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DropdownSelect } from "@/components/ui/dropdown-select";
import { ALL_AGENCIES, ALL_DISTRICTS } from "@/lib/workspace-data";
import type { Product, RegionalPrice } from "@/lib/workspace-data";
import { diffPriceRows, rowsFromPrices, validatePriceRows, type PriceRow } from "@/lib/price-rows";

const GST_RATES = [0, 5, 12, 18, 28];
const selectClass = "h-9 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm outline-none focus:border-ring";
const newKey = () => `new-${Math.random().toString(36).slice(2)}`;

/** One side panel holding every price for a product; add, copy, remove rows, then save all at once. */
export function ProductPricesPanel({ open, productId, products, prices, states, districts, agencies, onClose, onSave }: {
  open: boolean;
  productId: string | null; // null = ask which product first
  products: Product[];
  prices: RegionalPrice[];
  states: string[];
  districts: string[];
  agencies: string[];
  onClose: () => void;
  onSave: (changes: ReturnType<typeof diffPriceRows>, productName: string, productId?: string) => void;
}) {
  const [selectedId, setSelectedId] = useState("");
  const [rows, setRows] = useState<PriceRow[]>([]);
  const product = products.find((item) => item.id === selectedId);
  const original = useMemo(() => prices.filter((price) => price.productId === selectedId), [prices, selectedId]);

  function blankRow(from?: PriceRow): PriceRow {
    return { key: newKey(), state: from?.state ?? states[0] ?? "", district: ALL_DISTRICTS, agency: ALL_AGENCIES, amount: "", gstRate: from?.gstRate ?? "0" };
  }
  function load(id: string) {
    setSelectedId(id);
    const existing = rowsFromPrices(prices.filter((price) => price.productId === id));
    setRows(existing.length ? existing : [blankRow()]);
  }

  useEffect(() => {
    if (!open) return;
    if (productId) load(productId);
    else { setSelectedId(""); setRows([]); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, productId]);

  // Synchronize initial blank row with live API states only if state was empty
  useEffect(() => {
    if (!open || !states.length) return;
    setRows((prev) => {
      const first = prev[0];
      if (prev.length === 1 && first && !first.state && !first.amount) {
        const firstState = states[0];
        if (firstState) {
          return [{ ...first, state: firstState } as PriceRow];
        }
      }
      return prev;
    });
  }, [open, states]);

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
              <p className="mt-0.5 text-xs text-muted-foreground">{product ? `${product.unit} · add every state, district or agency price here, then save once.` : "Choose the product to price."}</p>
            </div>
            <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Close prices"><X /></Button></Dialog.Close>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 md:px-6">
            {!productId && (
              <div className="mb-4">
                <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  Product
                </label>
                <Select value={selectedId} onValueChange={(val) => load(val)}>
                  <SelectTrigger className="h-10 w-full bg-background border-input text-sm">
                    <SelectValue placeholder="Select a product">
                      {product ? `${product.name} · ${product.unit}` : undefined}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    {products.map((item) => (
                      <SelectItem
                        key={item.id}
                        value={item.id}
                        textValue={`${item.name} · ${item.unit}`}
                        className="cursor-pointer"
                      >
                        <span className="font-medium text-foreground">{item.name}</span>
                        <span className="text-muted-foreground ml-1.5">· {item.unit}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {product && (
              <>
                <div className="hidden grid-cols-[minmax(0,1.1fr)_minmax(0,1.1fr)_minmax(0,1.2fr)_96px_84px_64px] gap-2 px-1 pb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground md:grid">
                  <span>State</span><span>District</span><span>Agency</span><span>Price ₹</span><span>GST</span><span className="sr-only">Actions</span>
                </div>
                <div className="space-y-2">
                  {rows.map((row, index) => {
                    const dup = check.duplicates.has(row.key);
                    const bad = check.incomplete.has(row.key);
                    return (
                      <div key={row.key} className={`grid grid-cols-2 gap-2 rounded-md border p-2 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.1fr)_minmax(0,1.2fr)_96px_84px_64px] md:items-center md:border-transparent md:p-1 ${dup ? "border-destructive/40 bg-destructive/5 md:border-destructive/40" : bad ? "border-warning/40 bg-warning/5 md:border-warning/40" : "border-border"}`}>
                        <DropdownSelect
                          id={`row-${index}-state`}
                          value={row.state}
                          onChange={(v) => update(row.key, { state: v })}
                          options={states}
                          placeholder="Select state..."
                          searchPlaceholder="Search or type state..."
                          creatable={true}
                          className="w-full min-w-0"
                          triggerClassName="h-9 px-2.5 text-xs bg-background"
                        />
                        <DropdownSelect
                          id={`row-${index}-district`}
                          value={row.district || ALL_DISTRICTS}
                          onChange={(v) => update(row.key, { district: v })}
                          options={[ALL_DISTRICTS, ...districts]}
                          placeholder={ALL_DISTRICTS}
                          searchPlaceholder="Search or type district..."
                          creatable={true}
                          className="w-full min-w-0"
                          triggerClassName="h-9 px-2.5 text-xs bg-background"
                        />
                        <DropdownSelect
                          id={`row-${index}-agency`}
                          value={row.agency || ALL_AGENCIES}
                          onChange={(v) => update(row.key, { agency: v })}
                          options={[ALL_AGENCIES, ...agencies]}
                          placeholder={ALL_AGENCIES}
                          searchPlaceholder="Search or type agency..."
                          creatable={true}
                          className="col-span-2 md:col-span-1 w-full min-w-0"
                          triggerClassName="h-9 px-2.5 text-xs bg-background"
                        />
                        <Input aria-label={`Row ${index + 1} price`} type="number" min="0" step="0.01" inputMode="decimal" value={row.amount} onChange={(event) => update(row.key, { amount: event.target.value })} placeholder="0.00" className="h-9 text-xs tabular-nums" />
                        <Select
                          value={row.gstRate}
                          onValueChange={(val) => update(row.key, { gstRate: val })}
                        >
                          <SelectTrigger
                            aria-label={`Row ${index + 1} GST`}
                            className="h-9 w-full bg-background border-input text-xs"
                          >
                            <SelectValue placeholder="0%">
                              {row.gstRate !== undefined ? `${row.gstRate}%` : "0%"}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {GST_RATES.map((rate) => (
                              <SelectItem
                                key={rate}
                                value={String(rate)}
                                textValue={`${rate}%`}
                              >
                                {rate}%
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <div className="col-span-2 flex justify-end gap-0.5 md:col-span-1">
                          <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Copy row ${index + 1}`} title="Copy row" onClick={() => setRows((current) => { const at = current.findIndex((item) => item.key === row.key); const copy = { ...row, key: newKey() }; delete copy.id; return [...current.slice(0, at + 1), copy, ...current.slice(at + 1)]; })}><Copy className="size-4" /></Button>
                          <Button type="button" variant="ghost" size="icon" className="size-8 text-destructive" aria-label={`Remove row ${index + 1}`} title="Remove row" onClick={() => setRows((current) => current.filter((item) => item.key !== row.key))}><Trash2 className="size-4" /></Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <Button type="button" variant="outline" className="mt-3 w-full gap-2 border-dashed" onClick={() => setRows((current) => [...current, blankRow(current[current.length - 1])])}><Plus className="size-4" />Add another price</Button>

                {check.duplicates.size > 0 && <p role="alert" className="mt-3 flex items-start gap-2 text-xs text-destructive"><AlertTriangle className="mt-0.5 size-3.5 shrink-0" />Highlighted rows have the same state, district and agency. Change or remove one.</p>}
              </>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-4 md:px-6">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="button" className="gap-2" disabled={!product || !check.valid || changeCount === 0} onClick={() => { if (!product) return; onSave(changes, product.name, product.id); onClose(); }}>
              <Save className="size-4" />{changeCount ? `Save ${changeCount} change${changeCount === 1 ? "" : "s"}` : "No changes"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
