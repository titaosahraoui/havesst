import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default function CheckoutPage() {
  return (
    <div className="mx-auto max-w-5xl px-5 pb-24 pt-12 md:px-10">
      <p className="type-eyebrow text-hv-green">Cash on delivery</p>
      <h1 className="type-headline mt-2 text-6xl">Checkout</h1>
      <Suspense fallback={<Skeleton className="mt-10 h-96 rounded-[1.5rem]" />}>
        <Checkout />
      </Suspense>
    </div>
  );
}

async function Checkout() {
  await connection();
  return <CheckoutForm />;
}
