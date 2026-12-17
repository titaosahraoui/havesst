import { cn } from "@/lib/utils";

// Text wordmark set in Michroma until a vector (SVG) logo is available.
export function Wordmark({ className, tagline = false }: { className?: string; tagline?: boolean }) {
  return (
    <span className={cn("inline-flex flex-col items-center leading-none", className)}>
      <span className="type-display text-[1.35em] tracking-[0.06em]">Hovest</span>
      {tagline ? (
        <span className="type-eyebrow mt-[0.45em] text-[0.32em] tracking-[0.42em] opacity-80">
          Wear your narrative
        </span>
      ) : null}
    </span>
  );
}
