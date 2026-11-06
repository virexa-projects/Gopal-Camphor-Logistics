import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ProductGallery({ images, name }: { images: string[]; name: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  function select(index: number) {
    const element = track.current;
    if (!element) return;
    element.scrollTo({ left: index * element.clientWidth, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    setActive(index);
  }
  return (
    <div aria-label={`${name} photos`} className="min-w-0">
      <div className="relative bg-muted/20">
        <div ref={track} className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" onScroll={(event) => {
          const element = event.currentTarget;
          if (element.clientWidth) setActive(Math.round(element.scrollLeft / element.clientWidth));
        }}>
          {images.map((image, index) => (
            <img
              key={image}
              src={image}
              alt={`${name} · photo ${index + 1}`}
              width={1024}
              height={1024}
              className="aspect-square max-h-[35dvh] w-full shrink-0 snap-center object-contain p-3 sm:max-h-[380px]"
            />
          ))}
        </div>
        {images.length > 1 && <>
          <Button variant="secondary" size="icon" aria-label="Previous product photo" disabled={active === 0} className="absolute left-3 top-1/2 size-9 -translate-y-1/2 rounded-full bg-card/95 shadow-none" onClick={() => select(active - 1)}><ChevronLeft /></Button>
          <Button variant="secondary" size="icon" aria-label="Next product photo" disabled={active === images.length - 1} className="absolute right-3 top-1/2 size-9 -translate-y-1/2 rounded-full bg-card/95 shadow-none" onClick={() => select(active + 1)}><ChevronRight /></Button>
          <span aria-live="polite" className="absolute bottom-3 right-3 rounded-full bg-card/95 px-2.5 py-1 text-[10px] font-semibold tabular-nums">{active + 1} / {images.length}</span>
        </>}
      </div>
      {images.length > 1 && <div className="flex justify-center gap-2 bg-card py-3">
        {images.map((image, index) => <Button key={image} variant="ghost" aria-label={`Show product photo ${index + 1}`} aria-pressed={active === index} className={`size-11 overflow-hidden rounded-md border p-1 ${active === index ? "border-primary ring-1 ring-primary" : "border-border"}`} onClick={() => select(index)}><img src={image} alt="" className="size-full object-contain" /></Button>)}
      </div>}
    </div>
  );
}