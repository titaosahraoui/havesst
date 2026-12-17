import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { WhatsAppLink } from "@/components/storefront/whatsapp-link";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Order received", robots: { index: false } };

export default function SuccessPage({ searchParams }: PageProps<"/checkout/success">) {
  return (
    <div className="mx-auto flex min-h-[80svh] max-w-2xl flex-col items-center justify-center px-5 pt-24 text-center">
      <p className="type-eyebrow text-hv-green">Order received</p>
      <h1 className="type-headline mt-3 text-6xl md:text-7xl">Thank you</h1>
      <Suspense>
        <Summary searchParams={searchParams} />
      </Suspense>
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <Suspense fallback={<Button nativeButton={false} variant="outline" render={<Link href="/track" />} className="h-12 rounded-full px-8">Track my order</Button>}>
          <TrackButton searchParams={searchParams} />
        </Suspense>
        <Button nativeButton={false} render={<Link href="/products" />} className="h-12 rounded-full px-8">Continue shopping</Button>
      </div>
      <WhatsAppLink className="mt-6" label="Questions? Message us on WhatsApp" />
    </div>
  );
}

async function TrackButton({ searchParams }: Pick<PageProps<"/checkout/success">, "searchParams">) {
  const { ref } = await searchParams;
  const href = typeof ref === "string" && /^HV-\d{6}$/.test(ref) ? `/track?ref=${ref}` : "/track";
  return (
    <Button nativeButton={false} variant="outline" render={<Link href={href} />} className="h-12 rounded-full px-8">
      Track my order
    </Button>
  );
}

async function Summary({ searchParams }: Pick<PageProps<"/checkout/success">, "searchParams">) {
  const params = await searchParams;
  const ref = typeof params.ref === "string" ? params.ref : null;
  const total = typeof params.total === "string" ? Number(params.total) : NaN;
  return (
    <div className="mt-6 space-y-2 text-muted-foreground">
      {ref ? <p>Your order number is <span className="font-mono font-semibold text-foreground">{ref}</span>.</p> : null}
      <p>We&apos;ll call you shortly to confirm your order before it ships.</p>
      {Number.isFinite(total) ? <p>Amount to pay on delivery: <span className="font-semibold text-foreground">{formatMoney(total)}</span></p> : null}
    </div>
  );
}
