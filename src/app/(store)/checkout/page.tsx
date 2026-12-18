import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { CheckoutForm, type RatesByWilaya } from "@/components/checkout/checkout-form";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default function CheckoutPage() {
  return (
    <div className="mx-auto max-w-5xl px-5 pb-24 pt-12 md:px-10">
      <p className="type-eyebrow text-hv-green">Cash on delivery</p>
      <h1 className="type-headline mt-2 text-6xl">Checkout</h1>
      <Suspense fallback={<Skeleton className="mt-10 h-96 rounded-[1.5rem]" />}>
        <CheckoutWithRates />
      </Suspense>
    </div>
  );
}

async function CheckoutWithRates() {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase
    .from("shipping_rates")
    .select("wilaya_code, home_cents, desk_cents")
    .eq("is_active", true);

  const rates: RatesByWilaya = {};
  for (const r of data ?? []) rates[r.wilaya_code] = { home: r.home_cents, desk: r.desk_cents };

  return <CheckoutForm rates={rates} />;
}
