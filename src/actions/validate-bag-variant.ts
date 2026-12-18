"use server";

import { createClient } from "@/lib/supabase/server";

// Check the live catalogue before storing a line in the local bag. Checkout
// still checks stock and prices atomically when the order is actually placed.
export async function validateBagVariant(slug: string, variantId: string, colour: string | null, size: string | null, priceCents: number) {
  const db = await createClient();
  const { data, error } = await db.from("products")
    .select("price_cents, product_variants!inner(id, color_name, size, price_cents, stock, is_active)")
    .eq("slug", slug)
    .eq("status", "active")
    .eq("product_variants.id", variantId)
    .eq("product_variants.is_active", true)
    .maybeSingle();

  if (error) return { ok: false as const, error: "Couldn't check availability. Please try again." };
  const product = data as { price_cents: number; product_variants: { color_name: string | null; size: string | null; price_cents: number | null; stock: number }[] } | null;
  const variant = product?.product_variants[0];
  if (!product || !variant || variant.stock < 1 || variant.color_name !== colour || variant.size !== size) {
    return { ok: false as const, error: "This option is no longer available. Please choose again." };
  }
  if ((variant.price_cents ?? product.price_cents) !== priceCents) {
    return { ok: false as const, error: "The price has changed. Please review the updated price." };
  }
  return { ok: true as const, stock: variant.stock };
}
