"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { validateBagVariant } from "@/actions/validate-bag-variant";
import { orderedPhotos, ProductGallery, type ProductPhoto } from "@/components/products/product-gallery";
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
  sizeGuide: string | null;
  priceCents: number;
  compareAtCents: number | null;
  variants: { id: string; color: string | null; hex: string | null; size: string | null; priceCents: number; stock: number }[];
  images: ProductPhoto[];
};

export function ProductView({ product, whatsappUrl, initialColour, continueShoppingHref = "/products" }: { product: ProductViewData; whatsappUrl?: string | null; initialColour?: string; continueShoppingHref?: string }) {
  const router = useRouter();
  const colours = new Map<string | null, string | null>();
  for (const v of product.variants) if (!colours.has(v.color)) colours.set(v.color, v.hex);
  const showColours = colours.size > 1 || (colours.size === 1 && !colours.has(null));
  const [colour, setColour] = useState<string | null>(initialColour || colours.keys().next().value || null);
  const forColour = product.variants.filter((v) => v.color === colour);
  const [variantId, setVariantId] = useState<string | null>(() => forColour.length === 1 && forColour[0].stock > 0 ? forColour[0].id : null);
  const [sizeCleared, setSizeCleared] = useState(false);
  const [pending, startTransition] = useTransition();
  const colourOptions = useRef<HTMLDivElement>(null);
  const sizeOptions = useRef<HTMLDivElement>(null);
  const soldOutId = useId();
  const available = forColour.filter((v) => v.stock > 0);
  const selected = available.find((v) => v.id === variantId);
  const colourUnavailable = colour !== null && forColour.length === 0;
  const soldOut = available.length === 0;
  const hasStock = product.variants.some((v) => v.stock > 0);
  const gallery = orderedPhotos(product.images, colourUnavailable ? null : colour);
  const prices = (available.length ? available : forColour).map((v) => v.priceCents);
  const lowPrice = selected?.priceCents ?? (prices.length ? Math.min(...prices) : product.priceCents);
  const highPrice = selected?.priceCents ?? (prices.length ? Math.max(...prices) : product.priceCents);
  const price = `${formatMoney(lowPrice)}${highPrice !== lowPrice ? ` – ${formatMoney(highPrice)}` : ""}`;
  const variantLabel = selected ? [selected.color, selected.size].filter(Boolean).join(" / ") : "";
  let mobileAction = "Choose size";
  let mobileStatus = sizeCleared || variantId ? "Selected size unavailable" : "Select your size";
  if (selected) {
    mobileAction = "Add to bag";
    mobileStatus = variantLabel || "In stock";
  } else if (soldOut) {
    mobileAction = hasStock ? "Choose colour" : "Sold out";
    mobileStatus = hasStock ? "Colour unavailable" : "Out of stock";
  }

  function focusOptions(group: HTMLDivElement | null) {
    const option = group?.querySelector<HTMLButtonElement>("button:not(:disabled):not([aria-describedby])");
    option?.scrollIntoView({ block: "center" });
    option?.focus({ preventScroll: true });
  }

  function mobilePurchase() {
    if (selected) addToBag();
    else if (!soldOut) focusOptions(sizeOptions.current);
    else if (colourOptions.current) focusOptions(colourOptions.current);
    else router.push(`/products/${product.slug}`);
  }

  function chooseColour(nextColour: string | null) {
    if (nextColour === colour) return;
    const nextVariants = product.variants.filter((v) => v.color === nextColour);
    const sameSize = selected && nextVariants.find((v) => v.size === selected.size && v.stock > 0);
    const nextSelected = sameSize || (!selected && nextVariants.length === 1 && nextVariants[0].stock > 0 ? nextVariants[0] : undefined);
    setColour(nextColour);
    setVariantId(nextSelected?.id ?? null);
    setSizeCleared(Boolean(selected && !nextSelected));
  }

  function addToBag() {
    if (!selected || pending) return;
    startTransition(async () => {
      try {
        const result = await validateBagVariant(product.slug, selected.id, selected.color, selected.size, selected.priceCents);
        if (!result.ok) {
          toast.error(result.error);
          router.refresh();
          return;
        }
        const added = cart.add({
          variantId: selected.id,
          slug: product.slug,
          name: product.name,
          variantLabel: variantLabel || null,
          priceCents: selected.priceCents,
          image: gallery.find((image) => !image.color || image.color === selected.color)?.url ?? null,
          maxQuantity: result.stock,
        });
        const feedback = {
          action: { label: "View bag", onClick: () => router.push("/cart") },
        };
        if (added) toast.success("Added to your bag", feedback);
        else toast.info("You've reached the available quantity for this option.", feedback);
      } catch {
        toast.error("Couldn't check availability. Please try again.");
      }
    });
  }

  return (
    <div className="grid gap-10 md:grid-cols-2 md:gap-16">
      <ProductGallery key={JSON.stringify(colour)} photos={gallery} colour={colourUnavailable ? null : colour} productName={product.name} />

      {/* Details */}
      <div className="md:sticky md:top-24 md:self-start">
        <span id={soldOutId} hidden>Sold out</span>
        {product.collection ? <p className="type-eyebrow text-hv-green">{product.collection}</p> : null}
        <h1 className="type-headline mt-3 text-5xl md:text-6xl">{product.name}</h1>
        <p className="mt-4 text-2xl font-semibold" aria-live="polite">
          {price}
          {product.compareAtCents && product.compareAtCents > highPrice ? (
            <span className="ml-3 text-lg font-normal text-muted-foreground line-through">{formatMoney(product.compareAtCents)}</span>
          ) : null}
        </p>

        {showColours ? (
          <div className="mt-8">
            <p className="type-eyebrow text-[0.65rem]">Colour: <span className="text-muted-foreground">{colourUnavailable ? "Unavailable" : colour ?? "Not specified"}</span></p>
            <div ref={colourOptions} className="mt-3 flex flex-wrap gap-2.5" role="group" aria-label="Colour">
              {[...colours].map(([name, hex]) => (
                <button
                  key={JSON.stringify(name)}
                  type="button"
                  disabled={pending}
                  onClick={() => chooseColour(name)}
                  aria-label={name ?? "No colour specified"}
                  title={name ?? "No colour specified"}
                  aria-pressed={colour === name}
                  aria-describedby={product.variants.some((v) => v.color === name && v.stock > 0) ? undefined : soldOutId}
                  className={cn(
                    "size-11 rounded-full border border-black/10 ring-offset-2 ring-offset-background transition-shadow focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-hv-green",
                    colour === name ? "ring-2 ring-hv-green" : "hover:ring-2 hover:ring-black/20",
                  )}
                  style={{ backgroundColor: hex ?? "#ddd" }}
                />
              ))}
            </div>
          </div>
        ) : null}

        {colourUnavailable ? (
          <p className="mt-3 text-sm text-muted-foreground" role="status">This colourway is unavailable. {showColours ? "Choose another colour." : <Link className="underline" href={`/products/${product.slug}`}>View available options</Link>}</p>
        ) : null}

        {forColour.some((v) => v.size) || forColour.length > 1 || (forColour.length === 1 && !selected && !soldOut) ? (
          <div className="mt-8">
            <p className="type-eyebrow text-[0.65rem]">Size</p>
            <div ref={sizeOptions} className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Size">
              {forColour.map((v) => {
                const soldOut = v.stock < 1;
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={soldOut || pending}
                    onClick={() => { setVariantId(v.id); setSizeCleared(false); }}
                    aria-pressed={selected?.id === v.id}
                    aria-describedby={soldOut ? soldOutId : undefined}
                    className={cn(
                      "min-h-11 min-w-14 rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hv-green",
                      selected?.id === v.id ? "border-hv-green bg-hv-green text-white" : "border-border bg-white hover:border-hv-green",
                      soldOut && "cursor-not-allowed opacity-40 line-through",
                    )}
                  >
                    {v.size ?? "One size"}
                  </button>
                );
              })}
            </div>
            {!soldOut && forColour.some((v) => v.stock < 1) ? <p className="mt-2 text-xs text-muted-foreground">Crossed-out sizes are sold out.</p> : null}
            {!selected && !soldOut ? (
              <p className="mt-3 text-sm text-muted-foreground" role="status">{sizeCleared || variantId ? "That size is unavailable. Choose another size." : "Choose a size to add this item to your bag."}</p>
            ) : null}
            {selected && selected.stock > 0 && selected.stock <= 3 ? (
              <p className="mt-3 text-sm font-medium text-hv-green">Only {selected.stock} left</p>
            ) : null}
          </div>
        ) : null}

        {product.sizeGuide?.trim() ? (
          <details className="mt-4 rounded-xl border bg-white/60 px-4">
            <summary className="cursor-pointer py-3 text-sm font-semibold text-hv-green">Size guide</summary>
            <p className="pb-4 text-sm leading-relaxed whitespace-pre-line wrap-break-word">{product.sizeGuide}</p>
          </details>
        ) : product.variants.some((v) => v.size && v.size.toLowerCase() !== "one size") ? (
          <p className="mt-3 text-sm text-muted-foreground">Verified measurements are not available yet.</p>
        ) : null}

        {soldOut && !colourUnavailable ? <p className="mt-4 text-sm text-muted-foreground" role="status">{hasStock ? "This colour is sold out. Choose another colour." : "This product is currently out of stock."}</p> : null}
        <Button onClick={addToBag} disabled={!selected || pending} className="mt-10 hidden h-14 w-full rounded-full type-eyebrow text-xs md:inline-flex">
          {soldOut ? "Sold out" : pending ? "Checking availability…" : "Add to bag"}
        </Button>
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

        <section className="mt-8 border-y py-5">
          <h2 className="type-eyebrow text-hv-green">Delivery &amp; payment</h2>
          <p className="mt-3 text-sm font-medium">Pay cash when your order arrives.</p>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Delivery to all 69 wilayas. Choose home delivery or pickup at a courier desk where available. Delivery fees are calculated at checkout based on your wilaya and delivery method.</p>
        </section>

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

      <section aria-label="Purchase options" className="mobile-purchase-bar sticky bottom-0 z-40 -mx-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-t bg-background px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgb(0_0_0/0.06)] md:hidden">
        <div aria-live="polite" className="min-w-0">
          <p className="text-lg font-semibold leading-tight">{price}</p>
          <p className="mt-1 text-xs text-muted-foreground wrap-break-word">{mobileStatus}</p>
        </div>
        <Button
          onClick={mobilePurchase}
          disabled={pending || (soldOut && !hasStock)}
          className="min-h-12 rounded-full px-5 text-sm font-semibold"
        >
          {pending ? "Checking…" : mobileAction}
        </Button>
      </section>
    </div>
  );
}
