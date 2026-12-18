import type { Metadata } from "next";
import { BagView } from "@/components/checkout/bag-view";

export const metadata: Metadata = { title: "Your bag", robots: { index: false } };

export default function CartPage() {
  return (
    <div className="mx-auto max-w-5xl px-5 pb-24 pt-12 md:px-10">
      <h1 className="type-headline text-6xl">Your bag</h1>
      <BagView />
    </div>
  );
}
