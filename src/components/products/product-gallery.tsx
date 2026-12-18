"use client";

import Image from "next/image";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

export type ProductPhoto = { url: string; alt: string; color: string | null };

// Keep the catalogue order within each group, including photos of other colours.
export function orderedPhotos(images: ProductPhoto[], colour: string | null) {
  return [
    ...images.filter((image) => image.color && image.color === colour),
    ...images.filter((image) => !image.color),
    ...images.filter((image) => image.color && image.color !== colour),
  ];
}

const controlClass = "grid size-11 shrink-0 place-items-center rounded-full border border-hv-green text-hv-green hover:bg-hv-green hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hv-green disabled:pointer-events-none disabled:opacity-40";

export function ProductGallery({ photos, colour, productName }: { photos: ProductPhoto[]; colour: string | null; productName: string }) {
  const [index, setIndex] = useState(0);
  const [failedSources, setFailedSources] = useState<string[]>([]);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const thumbnailRail = useRef<HTMLDivElement>(null);
  const activeThumbnail = useRef<HTMLButtonElement>(null);
  const helpId = useId();
  const activeIndex = Math.min(index, Math.max(0, photos.length - 1));
  const photo = photos[activeIndex];
  const multiple = photos.length > 1;
  const hasColourPhoto = photos.some((image) => image.color === colour && !failedSources.includes(image.url));

  useEffect(() => {
    const rail = thumbnailRail.current;
    const thumbnail = activeThumbnail.current;
    if (!rail || !thumbnail) return;
    const left = thumbnail.offsetLeft;
    const right = left + thumbnail.offsetWidth;
    if (left < rail.scrollLeft) rail.scrollLeft = left;
    else if (right > rail.scrollLeft + rail.clientWidth) rail.scrollLeft = right - rail.clientWidth;
  }, [activeIndex]);

  function move(direction: -1 | 1) {
    setIndex(Math.max(0, Math.min(photos.length - 1, activeIndex + direction)));
  }

  function handleKey(event: KeyboardEvent<HTMLElement>) {
    if (event.target !== event.currentTarget) return;
    switch (event.key) {
      case "ArrowLeft": move(-1); break;
      case "ArrowRight": move(1); break;
      case "Home": setIndex(0); break;
      case "End": setIndex(photos.length - 1); break;
      default: return;
    }
    event.preventDefault();
  }

  function markFailed(url: string) {
    setFailedSources((sources) => sources.includes(url) ? sources : [...sources, url]);
  }

  return (
    <section aria-label="Product gallery" aria-describedby={multiple ? helpId : undefined} tabIndex={multiple ? 0 : undefined} onKeyDown={handleKey} className="min-w-0 space-y-4 rounded-[2rem] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-hv-green">
      {multiple ? <p id={helpId} className="sr-only">Swipe the photo or use the Left and Right Arrow keys to browse. Home and End jump to the first and last photos.</p> : null}
      <div
        className="aspect-[3/4] overflow-hidden rounded-[2rem] bg-hv-studio touch-pan-y touch-pinch-zoom"
        onTouchStart={(event) => {
          const touch = event.touches[0];
          touchStart.current = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
        }}
        onTouchCancel={() => { touchStart.current = null; }}
        onTouchEnd={(event) => {
          const start = touchStart.current;
          touchStart.current = null;
          if (!start || !multiple) return;
          const touch = event.changedTouches[0];
          const dx = touch.clientX - start.x;
          const dy = touch.clientY - start.y;
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 1 : -1);
        }}
      >
        {photo && !failedSources.includes(photo.url) ? (
          <Image key={photo.url} src={photo.url} alt={photo.alt || productName} width={1200} height={1600} loading={activeIndex === 0 ? "eager" : undefined} sizes="(min-width: 768px) 50vw, 100vw" className="size-full object-cover" onError={() => markFailed(photo.url)} />
        ) : (
          <div className="flex size-full items-center justify-center p-4 text-center text-sm text-muted-foreground">Photo unavailable</div>
        )}
      </div>
      {photo && (multiple || photo.color) ? (
        <div className="flex items-center justify-between gap-3">
          <p aria-live="polite" className="min-w-0 text-sm text-muted-foreground">
            {multiple ? <span className="font-semibold tabular-nums text-foreground">{activeIndex + 1} / {photos.length}</span> : null}
            {photo.color ? <span className={cn("block", multiple && "mt-1")}>Photo colour: {photo.color}</span> : null}
          </p>
          {multiple ? (
            <div className="flex gap-2">
              <button type="button" aria-label="Previous photo" disabled={activeIndex === 0} onClick={() => move(-1)} className={controlClass}><ArrowLeft size={20} aria-hidden="true" /></button>
              <button type="button" aria-label="Next photo" disabled={activeIndex === photos.length - 1} onClick={() => move(1)} className={controlClass}><ArrowRight size={20} aria-hidden="true" /></button>
            </div>
          ) : null}
        </div>
      ) : null}
      {colour && photos.length > 0 && !hasColourPhoto ? (
        <p className="text-sm text-muted-foreground">No dedicated photos for {colour}. {photos.some((image) => image.color !== colour) ? "Browse the other product photos." : "Photos are currently unavailable."}</p>
      ) : null}
      {multiple ? (
        <div ref={thumbnailRail} data-lenis-prevent className="relative flex gap-2 overflow-x-auto px-1 py-1" role="group" aria-label="Choose a photo">
          {photos.map((image, i) => (
            <button ref={activeIndex === i ? activeThumbnail : undefined} key={`${image.url}-${i}`} type="button" aria-label={`Show photo ${i + 1}: ${image.alt || image.color || productName}`} aria-pressed={activeIndex === i} onClick={() => setIndex(i)} className={cn("aspect-[3/4] w-16 shrink-0 overflow-hidden rounded-xl border-2 bg-hv-studio focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-hv-green sm:w-20", activeIndex === i ? "border-hv-green" : "border-transparent hover:border-hv-green/50")}>
              {failedSources.includes(image.url) ? <span className="text-[0.65rem] text-muted-foreground">Unavailable</span> : <Image src={image.url} alt="" width={160} height={214} sizes="(min-width: 640px) 80px, 64px" className="size-full object-cover" onError={() => markFailed(image.url)} />}
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}
