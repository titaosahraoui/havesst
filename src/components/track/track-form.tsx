"use client";

import { useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { Check, Package, PackageX } from "lucide-react";
import { trackOrder, type TrackedOrder } from "@/actions/track-order";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { OrderStatus } from "@/types/database";

const STEPS: { status: OrderStatus; label: string; hint: string }[] = [
  { status: "pending", label: "Received", hint: "We'll call you to confirm your order." },
  { status: "confirmed", label: "Confirmed", hint: "Thanks for confirming by phone." },
  { status: "processing", label: "Preparing", hint: "Your order is being packed." },
  { status: "shipped", label: "On its way", hint: "Handed to the courier. Keep your phone nearby." },
  { status: "delivered", label: "Delivered", hint: "Delivered and paid. Enjoy!" },
];

const CLOSED: Partial<Record<OrderStatus, { label: string; hint: string }>> = {
  cancelled: { label: "Cancelled", hint: "This order was cancelled. Contact us if this is a mistake." },
  returned: { label: "Returned", hint: "This parcel was returned to us. Contact us to arrange a new delivery." },
};

const dateFmt = new Intl.DateTimeFormat("fr-DZ", { dateStyle: "long", timeZone: "Africa/Algiers" });

// Reads ?ref= in the browser, so the number is filled in after client-side
// navigation too (the page shell itself is prerendered). Render inside <Suspense>.
export function TrackForm() {
  const searchParams = useSearchParams();
  const [reference, setReference] = useState(() => (searchParams.get("ref") ?? "").slice(0, 12));
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="space-y-8">
      <form
        className="grid gap-4 rounded-3xl bg-white p-6 shadow-sm sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          start(async () => {
            const r = await trackOrder({ reference, phone });
            if (r.ok) setOrder(r.order);
            else {
              setOrder(null);
              setError(r.error);
            }
          });
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="reference">Order number</Label>
          <Input id="reference" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="HV-001002" autoComplete="off" required className="h-11 font-mono" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone">Phone used for the order</Label>
          <Input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0550 12 34 56" autoComplete="tel" required className="h-11" />
        </div>
        <Button type="submit" disabled={pending} className="h-11 rounded-full px-7">
          {pending ? "Searching…" : "Track"}
        </Button>
        {error ? <p role="alert" className="text-sm text-destructive sm:col-span-3">{error}</p> : null}
      </form>

      {order ? <OrderStatusCard order={order} /> : null}
    </div>
  );
}

function OrderStatusCard({ order }: { order: TrackedOrder }) {
  const closed = CLOSED[order.status];
  const current = STEPS.findIndex((s) => s.status === order.status);

  return (
    <section aria-live="polite" className="space-y-6 rounded-3xl bg-white p-6 shadow-sm md:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-mono text-2xl font-bold">{order.reference}</h2>
        <p className="text-sm text-muted-foreground">Placed on {dateFmt.format(new Date(order.createdAt))}</p>
      </div>

      {closed ? (
        <div className="flex items-start gap-3 rounded-2xl bg-orange-50 p-4 text-orange-950">
          <PackageX className="mt-0.5 size-5 shrink-0" />
          <div>
            <p className="font-semibold">{closed.label}</p>
            <p className="text-sm">{closed.hint}</p>
          </div>
        </div>
      ) : (
        <>
          <ol className="grid grid-cols-5 gap-2">
            {STEPS.map((step, i) => (
              <li key={step.status} className="space-y-2">
                <div className={cn("h-1.5 rounded-full", i <= current ? "bg-hv-green" : "bg-muted")} />
                <p className={cn("flex items-center gap-1 text-xs font-medium md:text-sm", i <= current ? "text-foreground" : "text-muted-foreground")}>
                  {i < current ? <Check className="size-3.5 shrink-0" aria-hidden /> : null}
                  {step.label}
                </p>
              </li>
            ))}
          </ol>
          <p className="flex items-start gap-2 text-sm">
            <Package className="mt-0.5 size-4 shrink-0 text-hv-green" />
            {STEPS[current]?.hint}
          </p>
        </>
      )}

      <div className="grid gap-6 border-t pt-6 text-sm sm:grid-cols-2">
        <div className="space-y-1">
          <p className="type-eyebrow text-muted-foreground">Items</p>
          {order.items.map((item, i) => (
            <p key={i}>
              {item.quantity} × {item.name}
              {item.variant ? <span className="text-muted-foreground"> · {item.variant}</span> : null}
            </p>
          ))}
        </div>
        <div className="space-y-1">
          <p className="type-eyebrow text-muted-foreground">Delivery</p>
          <p>{order.deliveryType === "home" ? "Home delivery" : "Stop-desk pickup"} · {order.communeName}, {order.wilayaName}</p>
          {order.requestedCourier ? <p>Requested courier: {order.requestedCourier}</p> : null}
          {order.desk ? <div><p>Pickup agency: <span className="font-medium">{order.desk.name}</span></p><p>{order.desk.address}, {order.desk.communeName}</p></div> : null}
          {order.courier ? (
            <p>
              Courier: {order.courier.name} · <span className="font-mono">{order.courier.tracking}</span>
            </p>
          ) : null}
          <p className="pt-2 font-semibold">To pay on delivery: {formatMoney(order.totalCents, order.currency)}</p>
        </div>
      </div>
    </section>
  );
}
