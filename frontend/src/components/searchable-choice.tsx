import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { CheckCircle2, ChevronDown, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type ChoiceOption = { value: string; label: string; detail?: string | undefined };

export function SearchableChoice({ label, value, options, placeholder, disabled, onChange }: {
  label: string; value: string; options: ChoiceOption[]; placeholder: string; disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const selected = options.find((option) => option.value === value);
  const visible = options.filter((option) => `${option.label} ${option.detail ?? ""}`.toLowerCase().includes(search.trim().toLowerCase()));
  return <Dialog.Root open={open} onOpenChange={(next) => { setOpen(next); setSearch(""); }}>
    <Dialog.Trigger asChild>
      <Button variant="outline" disabled={disabled} aria-label={label} className="grid h-auto min-h-12 w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-3 whitespace-normal bg-card px-3 py-3 text-left shadow-none">
        <span className={`min-w-0 text-sm ${selected ? "text-foreground" : "text-muted-foreground"}`}>
          <span className="block truncate">{selected?.label ?? placeholder}</span>
          {selected?.detail && <span className="mt-1 block text-xs font-normal leading-5 text-muted-foreground [overflow-wrap:anywhere]">{selected.detail}</span>}
        </span><ChevronDown />
      </Button>
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/40 data-[state=open]:animate-in data-[state=open]:fade-in motion-reduce:animate-none" />
      <Dialog.Content
        aria-describedby={undefined}
        className="fixed inset-x-0 bottom-0 z-50 mx-auto flex h-[82dvh] max-h-[85dvh] w-full max-w-xl flex-col rounded-t-lg border border-border bg-background pb-[max(1rem,env(safe-area-inset-bottom))] outline-none data-[state=open]:animate-in data-[state=open]:fade-in data-[state=open]:slide-in-from-bottom-5 motion-reduce:animate-none lg:bottom-auto lg:left-1/2 lg:right-auto lg:top-1/2 lg:mx-0 lg:h-[520px] lg:max-h-[80dvh] lg:w-[36rem] lg:max-w-[calc(100vw-2rem)] lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-xl lg:pb-5 lg:shadow-xl"
      >
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-border lg:hidden" />
        <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 pb-3 pt-4">
          <Dialog.Title className="font-display text-lg font-semibold">{label}</Dialog.Title>
          <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Close selection"><X /></Button></Dialog.Close>
        </div>
        <div className="shrink-0 px-5 pb-4">
          <div className="relative">
            <Search className="absolute left-3 top-3.5 size-4 text-muted-foreground" />
            <Input
              aria-label={`Search ${label.toLowerCase()}`}
              placeholder="Search…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-11 pl-9 text-base sm:text-sm"
            />
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto border-t border-border px-3 py-2">
          {visible.map((option) => <Button key={option.value} variant="ghost" onClick={() => { onChange(option.value); setOpen(false); }} aria-pressed={value === option.value} className={`grid h-auto min-h-12 w-full grid-cols-[minmax(0,1fr)_auto] gap-3 whitespace-normal px-3 py-3 text-left ${value === option.value ? "bg-accent" : ""}`}>
            <span className="min-w-0"><span className="block text-sm [overflow-wrap:anywhere]">{option.label}</span>{option.detail && <span className="mt-1 block text-xs font-normal leading-5 text-muted-foreground [overflow-wrap:anywhere]">{option.detail}</span>}</span>
            {value === option.value && <CheckCircle2 className="text-primary" />}
          </Button>)}
          {!visible.length && <p className="px-3 py-8 text-center text-sm text-muted-foreground">No matching options</p>}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}