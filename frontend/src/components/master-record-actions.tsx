import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Pencil, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type MasterField = { key: string; label: string; value: string; type?: "number" | "text"; min?: number; max?: number; required?: boolean };

export function MasterRecordActions({ name, fields, onSave, onDelete }: {
  name: string; fields: MasterField[]; onSave: (values: Record<string, string>) => void; onDelete: () => void;
}) {
  const [mode, setMode] = useState<"edit" | "delete" | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  function edit() { setValues(Object.fromEntries(fields.map((field) => [field.key, field.value]))); setMode("edit"); }
  return <>
    <div className="flex shrink-0 items-center gap-1">
      <Button variant="ghost" size="icon" className="size-8" title={`Edit ${name}`} aria-label={`Edit ${name}`} onClick={edit}><Pencil /></Button>
      <Button variant="ghost" size="icon" className="size-8 text-destructive" title={`Delete ${name}`} aria-label={`Delete ${name}`} onClick={() => setMode("delete")}><Trash2 /></Button>
    </div>
    <Dialog.Root open={mode !== null} onOpenChange={(open) => { if (!open) setMode(null); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/40" />
        <Dialog.Content aria-describedby={undefined} className="fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-lg border border-border bg-background p-5 outline-none">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3"><Dialog.Title className="font-display text-lg font-semibold [overflow-wrap:anywhere]">{mode === "edit" ? "Edit" : "Delete"} {name}</Dialog.Title><Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Close editor"><X /></Button></Dialog.Close></div>
          {mode === "edit" ? <form onSubmit={(event) => { event.preventDefault(); onSave(values); setMode(null); }} className="mt-4 space-y-4">
            {fields.map((field) => <label key={field.key} className="block text-xs font-medium text-muted-foreground">{field.label}<Input className="mt-1.5" required={field.required !== false} type={field.type ?? "text"} min={field.min} max={field.max} step={field.type === "number" ? "any" : undefined} value={values[field.key] ?? ""} onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))} /></label>)}
            <Button type="submit" className="w-full gap-2"><Save />Save changes</Button>
          </form> : <><p className="mt-4 text-sm leading-6 text-muted-foreground">This removes the record from this browser preview and the field team's choices. This cannot be undone.</p><div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={() => setMode(null)}>Cancel</Button><Button variant="destructive" onClick={() => { onDelete(); setMode(null); }}><Trash2 />Delete record</Button></div></>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  </>;
}