import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { TrackOrderLink } from "@/components/checkout/track-order-link";
import { WhatsAppLink } from "@/components/storefront/whatsapp-link";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import { COURIER_LABELS } from "@/lib/couriers";
import type { CourierId } from "@/types/database";

export const metadata: Metadata = { title: "Order received", robots: { index: false } };

export default function SuccessPage({ searchParams }: PageProps<"/checkout/success">) {
  return (
    <div className="mx-auto flex min-h-[80svh] max-w-2xl flex-col items-center justify-center px-5 py-8 text-center">
      <p className="type-eyebrow text-hv-green">Order received</p>
      <h1 className="type-headline mt-3 text-6xl md:text-7xl">Thank you</h1>
      <Suspense>
        <Summary searchParams={searchParams} />
      </Suspense>
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <TrackOrderLink />
        <Button nativeButton={false} render={<Link href="/products" />} className="h-12 rounded-full px-8">Continue shopping</Button>
      </div>
      <WhatsAppLink className="mt-6" label="Questions? Message us on WhatsApp" />
    </div>
  );
}

async function Summary({ searchParams }: Pick<PageProps<"/checkout/success">, "searchParams">) {
  const params = await searchParams;
  const ref = typeof params.ref === "string" ? params.ref : null;
  const total = typeof params.total === "string" ? Number(params.total) : NaN;
  const courier = typeof params.courier === "string" && Object.hasOwn(COURIER_LABELS, params.courier)
    ? COURIER_LABELS[params.courier as CourierId] : null;
  const desk = typeof params.desk === "string" ? params.desk : null;
  const deskAddress = typeof params.deskAddress === "string" ? params.deskAddress : null;
  const deskCommune = typeof params.deskCommune === "string" ? params.deskCommune : null;
  return (
    <div className="mt-6 space-y-2 text-muted-foreground">
      {ref ? <p>Your order number is <span className="font-mono font-semibold text-foreground">{ref}</span>.</p> : null}
      <p>We&apos;ll call you shortly to confirm your order before it ships.</p>
      {courier ? <p>Requested courier: <span className="font-semibold text-foreground">{courier}</span></p> : null}
      {desk && deskAddress && deskCommune ? <div><p>Pickup agency: <span className="font-semibold text-foreground">{desk}</span></p><p>{deskAddress}, {deskCommune}</p></div> : null}
      {Number.isFinite(total) ? <p>Amount to pay on delivery: <span className="font-semibold text-foreground">{formatMoney(total)}</span></p> : null}
    </div>
  );
}
