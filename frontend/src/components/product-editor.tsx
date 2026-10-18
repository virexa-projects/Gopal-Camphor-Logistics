import { useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Pencil, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PhotoManager } from "@/components/photo-manager";
import type { ProductPhotos } from "@/components/photo-manager";
import type { Product } from "@/lib/workspace-data";

export function ProductEditor({ product, onSave, onDelete, pricesSlot }: {
  product: Product; onSave: (product: Product) => void; onDelete: () => void;
  /** Optional per-product price list shown under the photos. */
  pricesSlot?: ReactNode;
}) {
  const [mode, setMode] = useState<"edit" | "delete" | null>(null);
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<ProductPhotos>({ image: "", images: [] });

  function openEdit() {
    setName(product.name);
    setUnit(product.unit);
    setCategory(product.category);
    setDescription(product.description);
    setPhotos({ image: product.image, images: product.images ?? [] });
    setMode("edit");
  }

  return <>
    <div className="flex shrink-0 items-center gap-1">
      <Button variant="ghost" size="icon" className="size-8" title={`Edit ${product.name}`} aria-label={`Edit ${product.name}`} onClick={openEdit}><Pencil /></Button>
      <Button variant="ghost" size="icon" className="size-8 text-destructive" title={`Delete ${product.name}`} aria-label={`Delete ${product.name}`} onClick={() => setMode("delete")}><Trash2 /></Button>
    </div>
    <Dialog.Root open={mode !== null} onOpenChange={(open) => { if (!open) setMode(null); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/40" />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 right-0 z-50 flex h-dvh w-full max-w-md flex-col overflow-y-auto border-l border-border bg-background p-5 shadow-xl outline-none md:p-6">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
            <Dialog.Title className="font-display text-lg font-semibold [overflow-wrap:anywhere]">{mode === "edit" ? "Edit" : "Delete"} {product.name}</Dialog.Title>
            <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Close editor"><X /></Button></Dialog.Close>
          </div>
          {mode === "edit" ? (
            <form onSubmit={(event) => {
              event.preventDefault();
              onSave({ ...product, name: name.trim(), unit: unit.trim(), category: category.trim(), description: description.trim(), image: photos.image, images: photos.images });
              setMode(null);
            }} className="mt-4 flex flex-1 flex-col gap-4">
              <p className="rounded-md bg-secondary px-3 py-2 text-[11px] leading-5 text-muted-foreground">These are exactly the details and photos the marketing person sees while adding this product to an order.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-medium text-muted-foreground">Product name<Input className="mt-1.5" required value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Camphor tablets" /></label>
                <label className="block text-xs font-medium text-muted-foreground">Pack or unit<Input className="mt-1.5" required value={unit} onChange={(event) => setUnit(event.target.value)} placeholder="e.g. 1 jar · 500 ml" /></label>
                <label className="block text-xs font-medium text-muted-foreground sm:col-span-2">Category<Input className="mt-1.5" required value={category} onChange={(event) => setCategory(event.target.value)} placeholder="e.g. Camphor" /></label>
                <label className="block text-xs font-medium text-muted-foreground sm:col-span-2">Short description
                  <textarea
                    className="mt-1.5 min-h-20 w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-ring"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="Optional product detail staff see under the name"
                    rows={2}
                  />
                </label>
              </div>
              <PhotoManager value={photos} onChange={setPhotos} />
              {pricesSlot}
              <div className="sticky bottom-0 mt-auto -mx-5 border-t border-border bg-background px-5 py-4 md:-mx-6 md:px-6"><Button type="submit" className="w-full gap-2" disabled={!photos.image.trim()}><Save />Save changes</Button></div>
            </form>
          ) : (
            <>
              <p className="mt-4 text-sm leading-6 text-muted-foreground">This removes the product and its price rules from this browser preview and the field team's catalog. This cannot be undone.</p>
              <div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={() => setMode(null)}>Cancel</Button><Button variant="destructive" onClick={() => { onDelete(); setMode(null); }}><Trash2 />Delete product</Button></div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  </>;
}
