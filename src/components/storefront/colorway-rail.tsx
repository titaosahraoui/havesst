"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

const controlClassName = "grid size-11 place-items-center rounded-full border border-hv-green text-hv-green hover:bg-hv-green hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hv-green aria-disabled:pointer-events-none aria-disabled:opacity-40";

// Mirrors the campaign's rounded white "card on studio grey" layout.
export function ColorwayRail({ children }: { children: ReactNode }) {
  const railRef = useRef<HTMLDivElement>(null);
  const railId = useId();
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const updateEdges = useCallback(() => {
    const rail = railRef.current;
    if (!rail) return;
    setAtStart(rail.scrollLeft <= 1);
    setAtEnd(rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 1);
  }, []);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const observer = new ResizeObserver(updateEdges);
    observer.observe(rail);
    return () => observer.disconnect();
  }, [updateEdges]);

  function move(direction: -1 | 1) {
    const rail = railRef.current;
    if (!rail || (direction === -1 ? atStart : atEnd)) return;
    const cards = rail.querySelectorAll(":scope > figure");
    if (cards.length < 2) return;
    const step = cards[1].getBoundingClientRect().left - cards[0].getBoundingClientRect().left;
    rail.scrollBy({ left: direction * step });
  }

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    const rail = event.currentTarget;
    switch (event.key) {
      case "ArrowLeft":
        move(-1);
        break;
      case "ArrowRight":
        move(1);
        break;
      case "Home":
        rail.scrollTo({ left: 0 });
        break;
      case "End":
        rail.scrollTo({ left: rail.scrollWidth });
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  return (
    <section aria-labelledby="colourways-title" className="bg-hv-studio py-16 md:py-24">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-end justify-between gap-5 px-5 md:px-10">
        <div>
          <p className="type-eyebrow text-hv-green">HovestCollection</p>
          <h2 id="colourways-title" className="type-headline mt-3 text-5xl text-hv-green-ink md:text-7xl">Urban Legacy</h2>
          <p className="mt-4 max-w-md text-muted-foreground">100% premium cotton · 340 GSM · boxy oversized fit · unisex.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Previous colourway" aria-controls={railId} aria-disabled={atStart} onClick={() => move(-1)} className={controlClassName}>
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
          <button type="button" aria-label="Next colourway" aria-controls={railId} aria-disabled={atEnd} onClick={() => move(1)} className={controlClassName}>
            <ArrowRight size={20} aria-hidden="true" />
          </button>
        </div>
      </div>
      <p id={`${railId}-help`} className="sr-only">Swipe or use Left and Right Arrow keys to explore. Home and End jump to the first or last colourway.</p>
      <div id={railId} ref={railRef} onScroll={updateEdges} onKeyDown={handleKey} tabIndex={0} role="region" aria-label="Urban Legacy colourways" aria-describedby={`${railId}-help`} data-lenis-prevent className="mx-auto mt-10 flex max-w-[1440px] snap-x snap-mandatory gap-5 overflow-x-auto scroll-px-5 px-5 pb-6 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-hv-green motion-safe:scroll-smooth md:scroll-px-10 md:px-10">
        {children}
      </div>
    </section>
  );
}
