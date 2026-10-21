import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Save, Sparkles, TicketPercent, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Coupon } from "@/lib/coupons";

type Draft = Omit<Coupon, "id"> & { id?: string };

export function CouponEditor({ coupon, coupons, agencies, open, onClose, onSave, onDelete }: {
  coupon: Coupon | null;
  coupons: Coupon[];
  agencies: string[];
  open: boolean;
  onClose: () => void;
  onSave: (coupon: Draft) => void;
  onDelete: (id: string) => void;
}) {
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [minOrder, setMinOrder] = useState("");
  const [maxOrder, setMaxOrder] = useState("");
  const [type, setType] = useState<Coupon["type"]>("percent");
  const [value, setValue] = useState("");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [validFrom, setValidFrom] = useState("");
  const [validTill, setValidTill] = useState("");
  const [chosenAgencies, setChosenAgencies] = useState<string[]>([]);
  const [active, setActive] = useState(true);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCode(coupon?.code ?? "");
    setTitle(coupon?.title ?? "");
    setMinOrder(coupon ? String(coupon.minOrder) : "");
    setMaxOrder(coupon?.maxOrder != null ? String(coupon.maxOrder) : "");
    setType(coupon?.type ?? "percent");
    setValue(coupon ? String(coupon.value) : "");
    setMaxDiscount(coupon?.maxDiscount ? String(coupon.maxDiscount) : "");
    setValidFrom(coupon?.validFrom ?? "");
    setValidTill(coupon?.validTill ?? "");
    setChosenAgencies(coupon?.agencies ?? []);
    setActive(coupon?.active ?? true);
    setConfirmingDelete(false);
  }, [open, coupon]);

  const cleanCode = code.trim().toUpperCase();
  const duplicate = coupons.some((item) => item.id !== coupon?.id && item.code.toUpperCase() === cleanCode);
  const min = Number(minOrder);
  const max = maxOrder.trim() ? Number(maxOrder) : null;
  const amount = Number(value);
  const errors = [
    duplicate && "This code already exists.",
    max != null && max <= min && "Maximum must be more than the minimum.",
    type === "percent" && amount > 100 && "Percent can't be above 100.",
    validFrom && validTill && validTill < validFrom && "End date is before start date.",
  ].filter(Boolean) as string[];
  const ready = cleanCode && title.trim() && minOrder.trim() && min >= 0 && amount > 0 && !errors.length;

  function handleGenerateCode() {
    const prefixes = ["GK", "SAVE", "FEST", "DEAL", "BULK"];
    const randomPrefix = prefixes[Math.floor(Math.random() * prefixes.length)];
    const randomSuffix = Math.floor(100 + Math.random() * 900);
    setCode(`${randomPrefix}${randomSuffix}`);
  }

  const label = "block text-xs font-medium text-muted-foreground";
  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/40" />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 right-0 z-50 flex h-dvh w-full max-w-md flex-col overflow-y-auto border-l border-border bg-background p-5 shadow-xl outline-none md:p-6">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
            <Dialog.Title className="font-display text-lg font-semibold">{coupon ? `Edit ${coupon.code}` : "Add offer"}</Dialog.Title>
            <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Close editor"><X /></Button></Dialog.Close>
          </div>

          {confirmingDelete && coupon ? (
            <>
              <p className="mt-4 text-sm leading-6 text-muted-foreground">Delete {coupon.code}? Marketing staff will stop seeing it. This cannot be undone.</p>
              <div className="mt-5 flex justify-end gap-2">
                <Button variant="outline" onClick={() => setConfirmingDelete(false)}>Cancel</Button>
                <Button variant="destructive" onClick={() => onDelete(coupon.id)}><Trash2 />Delete offer</Button>
              </div>
            </>
          ) : (
            <form className="mt-4 flex flex-1 flex-col gap-4" onSubmit={(event) => {
              event.preventDefault();
              if (!ready) return;
              onSave({
                ...(coupon ? { id: coupon.id } : {}),
                code: cleanCode, title: title.trim(), minOrder: min, maxOrder: max, type, value: amount,
                maxDiscount: type === "percent" && maxDiscount.trim() ? Number(maxDiscount) : null,
                validFrom: validFrom || undefined, validTill: validTill || undefined,
                agencies: chosenAgencies, active,
              });
            }}>
              <p className="rounded-md bg-secondary px-3 py-2 text-[11px] leading-5 text-muted-foreground">
                The marketing person sees this offer only when the order value (before GST) falls inside the range you set.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between">
                    <span className={label}>Coupon code</span>
                    <button
                      type="button"
                      onClick={handleGenerateCode}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                      title="Click to auto-generate random promo code"
                    >
                      <Sparkles className="size-3" /> Auto-generate
                    </button>
                  </div>
                  <Input
                    className="mt-1.5 uppercase font-mono font-semibold"
                    required
                    maxLength={20}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\s/g, ""))}
                    placeholder="e.g. GK500"
                  />
                </div>
                <div>
                  <span className={label}>Title staff see</span>
                  <Input
                    className="mt-1.5"
                    required
                    maxLength={60}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Bulk order discount"
                  />
                </div>
              </div>

              <fieldset className="rounded-md border border-border p-3">
                <legend className="px-1 text-xs font-semibold text-foreground">Show for orders between</legend>
                <div className="grid grid-cols-2 gap-3">
                  <label className={label}>Minimum (₹)<Input className="mt-1.5" required type="number" min={0} inputMode="numeric" value={minOrder} onChange={(e) => setMinOrder(e.target.value)} placeholder="60000" /></label>
                  <label className={label}>Maximum (₹, optional)<Input className="mt-1.5" type="number" min={0} inputMode="numeric" value={maxOrder} onChange={(e) => setMaxOrder(e.target.value)} placeholder="No limit" /></label>
                </div>
              </fieldset>

              <fieldset>
                <legend className="text-xs font-medium text-muted-foreground">Discount</legend>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {(["percent", "flat"] as const).map((item) => (
                    <button key={item} type="button" aria-pressed={type === item} onClick={() => setType(item)} className={`rounded-md border px-3 py-2 text-sm font-semibold transition-colors ${type === item ? "border-primary bg-primary/5 text-primary" : "border-border text-foreground hover:bg-muted"}`}>
                      {item === "percent" ? "Percent (%)" : "Flat amount (₹)"}
                    </button>
                  ))}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <label className={label}>{type === "percent" ? "Percent off" : "Amount off (₹)"}<Input className="mt-1.5" required type="number" min={0} step="any" value={value} onChange={(e) => setValue(e.target.value)} placeholder={type === "percent" ? "5" : "3000"} /></label>
                  {type === "percent" && <label className={label}>Max discount (₹, optional)<Input className="mt-1.5" type="number" min={0} value={maxDiscount} onChange={(e) => setMaxDiscount(e.target.value)} placeholder="No cap" /></label>}
                </div>
              </fieldset>

              <div className="grid grid-cols-2 gap-3">
                <label className={label}>Valid from (optional)<Input className="mt-1.5" type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} /></label>
                <label className={label}>Valid till (optional)<Input className="mt-1.5" type="date" value={validTill} onChange={(e) => setValidTill(e.target.value)} /></label>
              </div>

              <fieldset className="rounded-md border border-border p-3">
                <legend className="px-1 text-xs font-semibold text-foreground">Agencies</legend>
                <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-sm">
                  <input type="checkbox" checked={!chosenAgencies.length} onChange={() => setChosenAgencies([])} className="size-4 accent-[var(--primary)]" /> All agencies
                </label>
                {agencies.map((item) => (
                  <label key={item} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-sm">
                    <input type="checkbox" checked={chosenAgencies.includes(item)} onChange={() => setChosenAgencies((cur) => cur.includes(item) ? cur.filter((a) => a !== item) : [...cur, item])} className="size-4 accent-[var(--primary)]" /> {item}
                  </label>
                ))}
              </fieldset>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-border px-3 py-2.5">
                <span><span className="block text-sm font-medium">Active</span><span className="block text-[11px] text-muted-foreground">Inactive offers are never shown.</span></span>
                <input type="checkbox" role="switch" checked={active} onChange={(e) => setActive(e.target.checked)} className="size-4 accent-[var(--primary)]" />
              </label>

              {errors.length > 0 && <ul className="space-y-1 text-xs text-destructive">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}

              <div className="sticky bottom-0 mt-auto -mx-5 flex items-center gap-2 border-t border-border bg-background px-5 py-4 md:-mx-6 md:px-6">
                {coupon && <Button type="button" variant="ghost" className="gap-2 text-destructive" onClick={() => setConfirmingDelete(true)}><Trash2 className="size-4" />Delete</Button>}
                <Button type="submit" className="ml-auto gap-2" disabled={!ready}>
                  {coupon ? <><Save className="size-4" />Save changes</> : <><TicketPercent className="size-4" />Add offer</>}
                </Button>
              </div>
            </form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
