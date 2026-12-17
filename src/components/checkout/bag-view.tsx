"use client";

import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cart, useCart } from "@/lib/cart/store";
import { formatMoney } from "@/lib/money";

export function BagView() {
  const { items, subtotalCents } = useCart();

  if (!items.length) {
    return (
      <div className="mt-10">
        <p className="text-muted-foreground">Your bag is empty.</p>
        <Button nativeButton={false} render={<Link href="/products" />} className="mt-6 h-12 rounded-full px-8">Shop the drop</Button>
      </div>
    );
  }

  return (
    <div className="mt-10 grid gap-10 md:grid-cols-[1fr_320px]">
      <ul className="divide-y">
        {items.map((l) => (
          <li key={l.variantId} className="flex gap-4 py-5">
            <Link href={`/products/${l.slug}`} className="w-24 shrink-0 overflow-hidden rounded-xl bg-hv-studio">
              {l.image ? <Image src={l.image} alt={l.name} width={200} height={267} className="aspect-[3/4] w-full object-cover" /> : null}
            </Link>
            <div className="flex flex-1 flex-col">
              <div className="flex justify-between gap-4">
                <div>
                  <p className="font-semibold">{l.name}</p>
                  {l.variantLabel ? <p className="text-sm text-muted-foreground">{l.variantLabel}</p> : null}
                </div>
                <button type="button" onClick={() => cart.remove(l.variantId)} aria-label={`Remove ${l.name}`} className="text-muted-foreground hover:text-foreground">
                  <X className="size-4" />
                </button>
              </div>
              <div className="mt-auto flex items-center justify-between">
                <div className="flex items-center rounded-full border bg-white">
                  <button type="button" className="p-2.5" aria-label="Decrease" onClick={() => cart.setQuantity(l.variantId, l.quantity - 1)}><Minus className="size-3.5" /></button>
                  <span className="w-6 text-center text-sm font-semibold">{l.quantity}</span>
                  <button type="button" className="p-2.5 disabled:opacity-30" aria-label="Increase" disabled={l.quantity >= Math.min(20, l.maxQuantity)} onClick={() => cart.setQuantity(l.variantId, l.quantity + 1)}><Plus className="size-3.5" /></button>
                </div>
                <p className="font-semibold">{formatMoney(l.priceCents * l.quantity)}</p>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <aside className="h-fit rounded-[1.5rem] bg-white p-6">
        <div className="flex justify-between text-sm"><span>Subtotal</span><span className="font-semibold">{formatMoney(subtotalCents)}</span></div>
        <p className="mt-2 text-sm text-muted-foreground">Delivery is calculated at checkout from your wilaya.</p>
        <Button nativeButton={false} render={<Link href="/checkout" />} className="mt-6 h-12 w-full rounded-full">Checkout</Button>
        <p className="mt-3 text-center text-xs text-muted-foreground">Pay cash when your order arrives</p>
      </aside>
    </div>
  );
}
