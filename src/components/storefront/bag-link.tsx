"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useCart } from "@/lib/cart/store";

export function BagLink() {
  const { count } = useCart();
  return (
    <Link href="/cart" aria-label={`Bag, ${count} items`} className="inline-flex min-h-11 items-center gap-2 type-eyebrow text-[0.7rem]">
      <ShoppingBag className="size-4" /> Bag{count > 0 ? ` (${count})` : ""}
    </Link>
  );
}
