import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownSelect } from "@/components/ui/dropdown-select";

interface OrdersFilterDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  store: string;
  setStore: (store: string) => void;
  city: string;
  setCity: (city: string) => void;
  from: string;
  setFrom: (from: string) => void;
  to: string;
  setTo: (to: string) => void;
  stores: string[];
  cities: string[];
  shownCount: number;
  onClear: () => void;
  quick: { label: string; from: string; to: string }[];
  today: string;
}

/**
 * Mobile slide-up filter sheet for orders history.
 */
export function OrdersFilterDialog({
  open,
  onOpenChange,
  store,
  setStore,
  city,
  setCity,
  from,
  setFrom,
  to,
  setTo,
  stores,
  cities,
  shownCount,
  onClear,
  quick,
  today,
}: OrdersFilterDialogProps) {
  if (!open) return null;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/40" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col overflow-y-auto rounded-t-2xl border-t border-border bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] outline-none"
        >
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
          <div className="mb-5 flex items-center justify-between">
            <Dialog.Title className="font-display text-lg font-semibold">Filters</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close">
                <X />
              </Button>
            </Dialog.Close>
          </div>

          <p className="mb-2 text-sm font-medium">Store</p>
          <DropdownSelect
            value={store}
            onChange={setStore}
            options={["All", ...stores]}
            placeholder="All stores"
            searchPlaceholder="Search store..."
            searchable={true}
            creatable={false}
            triggerClassName="h-10 text-sm bg-background"
          />

          <p className="mb-2 mt-4 text-sm font-medium">City</p>
          <DropdownSelect
            value={city}
            onChange={setCity}
            options={["All", ...cities]}
            placeholder="All cities"
            searchPlaceholder="Search city..."
            searchable={true}
            creatable={false}
            triggerClassName="h-10 text-sm bg-background"
          />

          <p className="mb-2 mt-4 text-sm font-medium">Date range</p>
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              {quick.map((q) => {
                const on = from === q.from && to === q.to;
                return (
                  <button
                    key={q.label}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setFrom(q.from);
                      setTo(q.to);
                    }}
                    className={`h-8 rounded-full px-3 text-xs font-medium ${
                      on ? "bg-accent text-primary" : "bg-secondary text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {q.label}
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs text-muted-foreground">
                From
                <Input
                  type="date"
                  value={from}
                  max={to || today}
                  onChange={(e) => setFrom(e.target.value)}
                  className="mt-1 h-10"
                />
              </label>
              <label className="text-xs text-muted-foreground">
                To
                <Input
                  type="date"
                  value={to}
                  min={from || undefined}
                  max={today}
                  onChange={(e) => setTo(e.target.value)}
                  className="mt-1 h-10"
                />
              </label>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <Button variant="outline" className="h-12" onClick={onClear}>
              Clear
            </Button>
            <Button className="h-12" onClick={() => onOpenChange(false)}>
              Show {shownCount} {shownCount === 1 ? "order" : "orders"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
