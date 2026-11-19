import { useRef } from "react";
import { ImagePlus, Star, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SafeImage } from "@/components/ui/safe-image";

export type ProductPhotos = { image: string; images: string[] };

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function allPhotos(photos: ProductPhotos): string[] {
  return [photos.image, ...photos.images].filter((src) => src.trim());
}

export function PhotoManager({ value, onChange }: { value: ProductPhotos; onChange: (next: ProductPhotos) => void }) {
  const addInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const replaceIndex = useRef(0);
  const photos = allPhotos(value);

  function commit(next: string[]) {
    onChange({ image: next[0] ?? "", images: next.slice(1) });
  }

  async function handleFiles(files: FileList | null, mode: "add" | "replace") {
    const file = files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    const dataUrl = await readFile(file);
    if (mode === "add") commit([...photos, dataUrl]);
    else commit(photos.map((src, index) => (index === replaceIndex.current ? dataUrl : src)));
  }

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <p className="text-xs font-semibold text-muted-foreground">Product photos</p>
        <p className="text-[10px] text-muted-foreground">First photo = main photo staff see</p>
      </div>
      <div className="flex flex-wrap gap-3">
        {photos.map((src, index) => (
          <div key={`${index}-${src.slice(0, 32)}`} className="w-24">
            <div className={`relative size-24 overflow-hidden rounded-lg border-2 bg-secondary ${index === 0 ? "border-primary" : "border-border"}`}>
              <SafeImage src={src} alt="" className="size-full object-cover" />
              {index === 0 && <span className="absolute inset-x-0 bottom-0 bg-primary/90 py-0.5 text-center text-[9px] font-bold uppercase tracking-wide text-primary-foreground">Main photo</span>}
              <button
                type="button"
                aria-label={`Delete photo ${index + 1}`}
                onClick={() => commit(photos.filter((_, item) => item !== index))}
                className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-foreground/70 text-background transition hover:bg-destructive"
              >
                <Trash2 className="size-3" />
              </button>
            </div>
            <div className="mt-1.5 flex gap-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 flex-1 gap-1 px-1.5 text-[10px]"
                aria-label={`Replace photo ${index + 1}`}
                onClick={() => { replaceIndex.current = index; replaceInput.current?.click(); }}
              >
                <Upload className="size-3" /> Replace
              </Button>
              {index !== 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 flex-1 gap-1 px-1.5 text-[10px]"
                  aria-label={`Make photo ${index + 1} the main photo`}
                  onClick={() => commit([src, ...photos.filter((_, item) => item !== index)])}
                >
                  <Star className="size-3" /> Main
                </Button>
              )}
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() => addInput.current?.click()}
          className="grid size-24 place-items-center rounded-lg border-2 border-dashed border-border text-muted-foreground transition hover:border-primary hover:bg-primary/5 hover:text-primary"
          aria-label="Add a photo"
        >
          <span className="flex flex-col items-center gap-1.5"><ImagePlus className="size-6" /><span className="text-[10px] font-semibold uppercase tracking-wide">Add photo</span></span>
        </button>
      </div>
      {photos.length === 0 && <p className="mt-2 text-xs text-warning">Add at least one photo so staff can recognise the product.</p>}
      <input ref={addInput} type="file" accept="image/*" className="hidden" aria-label="Upload a new photo" onChange={(event) => { void handleFiles(event.target.files, "add"); event.target.value = ""; }} />
      <input ref={replaceInput} type="file" accept="image/*" className="hidden" aria-label="Upload a replacement photo" onChange={(event) => { void handleFiles(event.target.files, "replace"); event.target.value = ""; }} />
    </div>
  );
}
