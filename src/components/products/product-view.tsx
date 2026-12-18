"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cart } from "@/lib/cart/store";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

export type ProductViewData = {
  name: string;
  slug: string;
  collection: string | null;
  description: string | null;
  details: string[];
  priceCents: number;
  compareAtCents: number | null;
  variants: { id: string; color: string | null; hex: string | null; size: string | null; priceCents: number; stock: number }[];
  images: { url: string; alt: string; color: string | null }[];
};

export function ProductView({ product, whatsappUrl, initialColour, continueShoppingHref = "/products" }: { product: ProductViewData; whatsappUrl?: string | null; initialColour?: string; continueShoppingHref?: string }) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const colours = useMemo(() => {
    const seen = new Map<string, string | null>();
    for (const v of product.variants) if (v.color && !seen.has(v.color)) seen.set(v.color, v.hex);
    return [...seen].map(([name, hex]) => ({ name, hex }));
  }, [product.variants]);

  const [colour, setColour] = useState<string | null>(initialColour ?? colours[0]?.name ?? null);
  const [variantId, setVariantId] = useState<string | null>(null);

  const forColour = product.variants.filter((v) => colour === null || v.color === colour);
  const selected = forColour.find((v) => v.id === variantId) ?? (forColour.length === 1 ? forColour[0] : undefined);
  const colourUnavailable = colour !== null && forColour.length === 0;
  const soldOut = !forColour.some((v) => v.stock > 0) || selected?.stock === 0;
  const images = product.images.filter((i) => !i.color || i.color === colour);
  const gallery = images.length || colourUnavailable ? images : product.images;
  const price = selected?.priceCents ?? product.priceCents;

  function addToBag() {
    if (soldOut) return;
    if (!selected) {
      toast.error("Choose a size first");
      return;
    }
    cart.add({
      variantId: selected.id,
      slug: product.slug,
      name: product.name,
      variantLabel: [selected.color, selected.size].filter(Boolean).join(" / ") || null,
      priceCents: selected.priceCents,
      image: gallery[0]?.url ?? null,
      maxQuantity: selected.stock,
    });
    toast.success("Added to your bag", {
      action: { label: "View bag", onClick: () => router.push("/cart") },
    });
  }

  return (
    <div className="grid gap-10 md:grid-cols-2 md:gap-16">
      {/* Gallery */}
      <div className="space-y-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={gallery[0]?.url ?? "empty"}
            initial={reduceMotion ? false : { opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden rounded-[2rem] bg-hv-studio"
          >
            {gallery[0] ? (
              <Image src={gallery[0].url} alt={gallery[0].alt} width={1200} height={1600} preload fetchPriority="high" sizes="(min-width: 768px) 50vw, 100vw" className="aspect-[3/4] w-full object-cover" />
            ) : (
              <div className="aspect-[3/4]" />
            )}
          </motion.div>
        </AnimatePresence>
        {gallery.length > 1 ? (
          <div className="grid grid-cols-3 gap-4">
            {gallery.slice(1, 4).map((img) => (
              <Image key={img.url} src={img.url} alt={img.alt} width={600} height={800} sizes="17vw" className="aspect-[3/4] w-full rounded-2xl bg-hv-studio object-cover" />
            ))}
          </div>
        ) : null}
      </div>

      {/* Details */}
      <div className="md:sticky md:top-24 md:self-start">
        {product.collection ? <p className="type-eyebrow text-hv-green">{product.collection}</p> : null}
        <h1 className="type-headline mt-3 text-5xl md:text-6xl">{product.name}</h1>
        <p className="mt-4 text-2xl font-semibold">
          {formatMoney(price)}
          {product.compareAtCents && product.compareAtCents > price ? (
            <span className="ml-3 text-lg font-normal text-muted-foreground line-through">{formatMoney(product.compareAtCents)}</span>
          ) : null}
        </p>

        {colours.length > 0 ? (
          <div className="mt-8">
            <p className="type-eyebrow text-[0.65rem]">Colour: <span className="text-muted-foreground">{colourUnavailable ? "Unavailable" : colour}</span></p>
            <div className="mt-3 flex flex-wrap gap-2.5">
              {colours.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => {
                    setColour(c.name);
                    setVariantId(null);
                  }}
                  aria-label={c.name}
                  aria-pressed={colour === c.name}
                  className={cn(
                    "size-9 rounded-full border border-black/10 ring-offset-2 ring-offset-background transition-shadow",
                    colour === c.name ? "ring-2 ring-hv-green" : "hover:ring-2 hover:ring-black/20",
                  )}
                  style={{ backgroundColor: c.hex ?? "#ddd" }}
                />
              ))}
            </div>
          </div>
        ) : null}

        {colourUnavailable ? (
          <p className="mt-3 text-sm text-muted-foreground" role="status">This colourway is unavailable. {colours.length ? "Choose another colour." : <Link className="underline" href={`/products/${product.slug}`}>View available options</Link>}</p>
        ) : null}

        {forColour.some((v) => v.size) ? (
          <div className="mt-8">
            <p className="type-eyebrow text-[0.65rem]">Size</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {forColour.map((v) => {
                const soldOut = v.stock < 1;
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={soldOut}
                    onClick={() => setVariantId(v.id)}
                    aria-pressed={selected?.id === v.id}
                    className={cn(
                      "min-w-14 rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors",
                      selected?.id === v.id ? "border-hv-green bg-hv-green text-white" : "border-border bg-white hover:border-hv-green",
                      soldOut && "cursor-not-allowed opacity-40 line-through",
                    )}
                  >
                    {v.size}
                  </button>
                );
              })}
            </div>
            {selected && selected.stock > 0 && selected.stock <= 3 ? (
              <p className="mt-3 text-sm font-medium text-hv-green">Only {selected.stock} left</p>
            ) : null}
          </div>
        ) : null}

        <Button onClick={addToBag} disabled={soldOut} className="mt-10 h-14 w-full rounded-full type-eyebrow text-xs">
          {soldOut ? "Sold out" : "Add to bag"}
        </Button>
        <p className="mt-3 text-center text-sm text-muted-foreground">Cash on delivery · Delivery to all 69 wilayas</p>
        {whatsappUrl ? (
          <a
            href={`${whatsappUrl}?text=${encodeURIComponent(`Hello, I have a question about the ${product.name}${selected?.color ? ` (${[selected.color, selected.size].filter(Boolean).join(" / ")})` : ""}.`)}`}
            target="_blank"
            rel="noreferrer"
            className="mt-2 block text-center text-sm font-medium text-[#128C7E] underline-offset-4 hover:underline"
          >
            Questions about size or colour? Ask us on WhatsApp
          </a>
        ) : null}

        {product.description ? <p className="mt-10 leading-relaxed text-muted-foreground">{product.description}</p> : null}
        {product.details.length ? (
          <ul className="mt-6 space-y-1.5 text-sm">
            {product.details.map((d) => (
              <li key={d} className="flex gap-2"><span className="text-hv-green">·</span>{d}</li>
            ))}
          </ul>
        ) : null}

        <Link href={continueShoppingHref} className="mt-10 inline-block text-sm underline underline-offset-4">Continue shopping</Link>
      </div>
    </div>
  );
}
