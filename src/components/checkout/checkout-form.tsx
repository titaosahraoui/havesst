"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { getDeliveryOffers, placeOrder, type DeliveryOffer } from "@/actions/place-order";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { WILAYAS, communesUrl, wilayaLabel, type Commune } from "@/lib/algeria";
import { cart, useCart } from "@/lib/cart/store";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { checkoutCustomerSchema } from "@/lib/validations/checkout";
import type { CourierId } from "@/types/database";

type FormIn = z.input<typeof checkoutCustomerSchema>;
type FormOut = z.output<typeof checkoutCustomerSchema>;

const selectClass =
  "h-10 w-full rounded-lg border border-input bg-white px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive disabled:opacity-50";

export function CheckoutForm() {
  const router = useRouter();
  const { items, subtotalCents } = useCart();
  const [pending, startTransition] = useTransition();
  const [communes, setCommunes] = useState<Commune[]>([]);
  const [loadingCommunes, setLoadingCommunes] = useState(false);
  const [preferredCourier, setPreferredCourier] = useState<CourierId | null>(null);
  const [deskId, setDeskId] = useState("");
  const [quoteVersion, setQuoteVersion] = useState(0);
  const [offerResult, setOfferResult] = useState<{ key: string; offers: DeliveryOffer[]; error?: string } | null>(null);

  const form = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(checkoutCustomerSchema),
    defaultValues: { delivery_type: "home", name: "", phone: "", email: "", address_line1: "", address_line2: "", notes: "" },
  });
  const { register, control, setValue, setError, formState: { errors } } = form;

  const wilayaCode = useWatch({ control, name: "wilaya_code" });
  const communeId = useWatch({ control, name: "commune_id" });
  const delivery = useWatch({ control, name: "delivery_type" });
  const offerKey = `${wilayaCode}:${communeId}:${quoteVersion}`;
  const currentOffers = offerResult?.key === offerKey ? offerResult : null;
  const offers = currentOffers?.offers ?? [];
  const rate = offers.find((offer) => offer.courier === preferredCourier) ?? offers[0];
  const shippingCents = rate ? (delivery === "home" ? rate.home : rate.desk) : null;
  const selectedDesk = delivery === "desk" ? rate?.desks.find((desk) => desk.id === deskId) : undefined;

  // Load the chosen wilaya's communes (static JSON in /public/geo).
  useEffect(() => {
    if (!wilayaCode) return;
    let cancelled = false;
    fetch(communesUrl(wilayaCode))
      .then((r) => r.json() as Promise<Commune[]>)
      .then((list) => {
        if (!cancelled) setCommunes(list);
      })
      .catch(() => toast.error("Couldn't load communes. Please try again."))
      .finally(() => {
        if (!cancelled) setLoadingCommunes(false);
      });
    return () => {
      cancelled = true;
    };
  }, [wilayaCode]);

  // Quotes belong to one destination. Ignore responses for a previous selection.
  useEffect(() => {
    if (!wilayaCode || !communeId) return;
    let cancelled = false;
    getDeliveryOffers(wilayaCode, communeId).then((result) => {
      if (cancelled) return;
      setOfferResult(result.ok
        ? { key: offerKey, offers: result.offers }
        : { key: offerKey, offers: [], error: result.error });
    }).catch(() => {
      if (!cancelled) setOfferResult({ key: offerKey, offers: [], error: "Couldn't load delivery options. Please try again." });
    });
    return () => { cancelled = true; };
  }, [wilayaCode, communeId, offerKey]);

  // If the chosen courier only offers one delivery option, switch to it.
  useEffect(() => {
    if (!rate) return;
    if (delivery === "home" && rate.home == null && rate.desk != null) setValue("delivery_type", "desk");
    if (delivery === "desk" && rate.desk == null && rate.home != null) setValue("delivery_type", "home");
  }, [rate, delivery, setValue]);

  const onSubmit = form.handleSubmit((customer) => {
    if (!rate || shippingCents == null || (delivery === "desk" && !selectedDesk)) return;
    startTransition(async () => {
      const result = await placeOrder({
        customer,
        items: items.map((l) => ({ variant_id: l.variantId, quantity: l.quantity })),
        quote: { courier: rate.courier, shippingCents, totalCents: subtotalCents + shippingCents, desk: selectedDesk ?? null },
      });
      if (!result.ok) {
        for (const [field, messages] of Object.entries(result.fieldErrors ?? {})) {
          setError(field as keyof FormIn, { message: messages[0] });
        }
        toast.error(result.error);
        if (result.refreshOffers) {
          setDeskId("");
          setQuoteVersion((version) => version + 1);
        }
        return;
      }
      cart.clear();
      const params = new URLSearchParams({ ref: result.reference, total: String(result.totalCents), courier: result.courier });
      if (result.desk) {
        params.set("desk", result.desk.name);
        params.set("deskAddress", result.desk.address);
        params.set("deskCommune", result.desk.communeName);
      }
      router.push(`/checkout/success?${params}`);
    });
  });

  if (!items.length) {
    return (
      <div className="mt-10">
        <p className="text-muted-foreground">Your bag is empty.</p>
        <Button nativeButton={false} render={<Link href="/products" />} className="mt-6 h-12 rounded-full px-8">Shop the drop</Button>
      </div>
    );
  }

  const err = (name: keyof FormIn) =>
    errors[name]?.message ? <p className="text-sm text-destructive">{String(errors[name]?.message)}</p> : null;

  return (
    <form onSubmit={onSubmit} noValidate className="mt-10 grid gap-10 md:grid-cols-[1fr_340px]">
      <div className="space-y-10">
        <fieldset className="space-y-5" disabled={pending}>
          <legend className="type-eyebrow mb-4 text-hv-green">1 · Contact</legend>
          <div className="space-y-2">
            <Label htmlFor="name">Full name</Label>
            <Input id="name" autoComplete="name" aria-invalid={!!errors.name} {...register("name")} />
            {err("name")}
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0550 12 34 56" aria-invalid={!!errors.phone} {...register("phone")} />
              {err("phone")}
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email <span className="text-muted-foreground">(optional)</span></Label>
              <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} />
              {err("email")}
            </div>
          </div>
        </fieldset>

        <fieldset className="space-y-5" disabled={pending}>
          <legend className="type-eyebrow mb-4 text-hv-green">2 · Delivery</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="wilaya_code">Wilaya</Label>
              <select
                id="wilaya_code"
                className={selectClass}
                aria-invalid={!!errors.wilaya_code}
                defaultValue=""
                {...register("wilaya_code", {
                  setValueAs: (v) => (v === "" ? undefined : Number(v)),
                  onChange: () => {
                    setDeskId("");
                    setCommunes([]);
                    setLoadingCommunes(true);
                    setQuoteVersion((version) => version + 1);
                    setValue("commune_id", undefined as unknown as number);
                  },
                })}
              >
                <option value="" disabled>Choose your wilaya</option>
                {WILAYAS.map((w) => (
                  <option key={w.code} value={w.code}>{wilayaLabel(w)}</option>
                ))}
              </select>
              {err("wilaya_code")}
            </div>
            <div className="space-y-2">
              <Label htmlFor="commune_id">Commune</Label>
              <select
                id="commune_id"
                className={selectClass}
                aria-invalid={!!errors.commune_id}
                disabled={!wilayaCode || loadingCommunes}
                defaultValue=""
                {...register("commune_id", {
                  setValueAs: (v) => (v === "" || v == null ? undefined : Number(v)),
                  onChange: () => {
                    setDeskId("");
                    setQuoteVersion((version) => version + 1);
                  },
                })}
              >
                <option value="">{loadingCommunes ? "Loading…" : wilayaCode ? "Choose your commune" : "Choose a wilaya first"}</option>
                {communes.map((c) => (
                  <option key={c.id} value={c.id}>{c.fr}</option>
                ))}
              </select>
              {err("commune_id")}
            </div>
          </div>

          {wilayaCode && communeId ? (
            <div className="space-y-3" aria-live="polite">
              {!currentOffers ? <p className="text-sm text-muted-foreground">Loading delivery options…</p> : currentOffers.error ? (
                <div className="space-y-2">
                  <p role="alert" className="text-sm text-destructive">{currentOffers.error}</p>
                  <Button type="button" variant="outline" onClick={() => setQuoteVersion((version) => version + 1)}>Try again</Button>
                </div>
              ) : !offers.length ? (
                <p role="alert" className="text-sm text-destructive">No delivery options are available for this location. Choose another commune or wilaya.</p>
              ) : (
                <div className="space-y-2" role="radiogroup" aria-label="Courier">
                  <p className="text-sm font-medium">Courier</p>
                  {offers.map((offer) => (
                    <label key={offer.courier} className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-2xl border bg-white p-4",
                      rate?.courier === offer.courier ? "border-hv-green ring-1 ring-hv-green" : "hover:border-hv-green/50",
                    )}>
                      <input type="radio" name="courier" value={offer.courier} checked={rate?.courier === offer.courier} onChange={() => { setDeskId(""); setPreferredCourier(offer.courier); }} className="accent-[var(--hv-green)]" />
                      <span className="font-semibold">{offer.label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          ) : <p className="text-sm text-muted-foreground">Choose your wilaya and commune to see available couriers.</p>}

          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Delivery method">
            {([
              { value: "home", title: "Home delivery", hint: "To your door", cents: rate?.home },
              { value: "desk", title: "Stop-desk", hint: "Pick up at the courier office", cents: rate?.desk },
            ] as const).map((opt) => {
              const unavailable = opt.cents == null;
              return (
                <label
                  key={opt.value}
                  className={cn(
                    "flex cursor-pointer items-start justify-between gap-3 rounded-2xl border bg-white p-4 transition-colors",
                    delivery === opt.value ? "border-hv-green ring-1 ring-hv-green" : "hover:border-hv-green/50",
                    unavailable && "cursor-not-allowed opacity-40",
                  )}
                >
                  <span className="flex gap-3">
                    <input type="radio" value={opt.value} disabled={unavailable} className="mt-1 accent-[var(--hv-green)]" {...register("delivery_type", { onChange: () => setDeskId("") })} />
                    <span>
                      <span className="block font-semibold">{opt.title}</span>
                      <span className="block text-sm text-muted-foreground">{opt.hint}</span>
                    </span>
                  </span>
                  <span className="text-sm font-semibold">
                    {!rate ? "" : unavailable ? "N/A" : formatMoney(opt.cents!)}
                  </span>
                </label>
              );
            })}
          </div>

          {delivery === "home" ? (
            <div className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="address_line1">Street address</Label>
                <Input id="address_line1" autoComplete="street-address" placeholder="Cité, rue, numéro" aria-invalid={!!errors.address_line1} {...register("address_line1")} />
                {err("address_line1")}
              </div>
              <div className="space-y-2">
                <Label htmlFor="address_line2">Building, floor, landmark <span className="text-muted-foreground">(optional)</span></Label>
                <Input id="address_line2" {...register("address_line2")} />
              </div>
            </div>
          ) : rate?.desk != null ? (
            <div className="space-y-2">
              <Label htmlFor="pickup-agency">Pickup agency</Label>
              <select id="pickup-agency" className={selectClass} value={selectedDesk?.id ?? ""} onChange={(e) => setDeskId(e.target.value)} required>
                <option value="">Choose your pickup agency</option>
                {rate.desks.map((desk) => (
                  <option key={desk.id} value={desk.id}>{desk.name} · {desk.communeName} · {desk.address}{desk.communeId !== communeId ? " (outside your commune)" : ""}</option>
                ))}
              </select>
              {selectedDesk ? (
                <div className="space-y-1 rounded-lg border p-3 text-sm">
                  <p className="font-semibold">{selectedDesk.name}</p>
                  <p>{selectedDesk.address}, {selectedDesk.communeName}</p>
                  {selectedDesk.communeId !== communeId ? <p className="font-medium text-amber-800">This pickup agency is outside your selected commune.</p> : null}
                </div>
              ) : <p className="text-sm text-muted-foreground">Choose the agency where you will collect your order.</p>}
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="notes">Note for the delivery <span className="text-muted-foreground">(optional)</span></Label>
            <Textarea id="notes" rows={3} {...register("notes")} />
          </div>
        </fieldset>
      </div>

      <aside className="h-fit space-y-4 rounded-[1.5rem] bg-white p-6 md:sticky md:top-24">
        <p className="type-eyebrow text-[0.65rem]">Your order</p>
        <ul className="space-y-2 text-sm">
          {items.map((l) => (
            <li key={l.variantId} className="flex justify-between gap-3">
              <span>{l.quantity} × {l.name}{l.variantLabel ? <span className="text-muted-foreground"> · {l.variantLabel}</span> : null}</span>
              <span className="shrink-0">{formatMoney(l.priceCents * l.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="space-y-1 border-t pt-4 text-sm">
          <div className="flex justify-between"><span>Subtotal</span><span>{formatMoney(subtotalCents)}</span></div>
          <div className="flex justify-between"><span>Delivery</span><span>{shippingCents != null ? formatMoney(shippingCents) : "Choose a delivery option"}</span></div>
        </div>
        <div className="flex justify-between border-t pt-4 text-lg font-bold">
          <span>To pay on delivery</span>
          <span>{shippingCents != null ? formatMoney(subtotalCents + shippingCents) : "—"}</span>
        </div>
        <Button type="submit" disabled={pending || shippingCents == null || (delivery === "desk" && !selectedDesk)} className="h-12 w-full rounded-full">
          {pending ? "Placing order…" : "Confirm order"}
        </Button>
        <p className="text-center text-xs text-muted-foreground">We&apos;ll call you to confirm before shipping. Pay cash when it arrives.</p>
      </aside>
    </form>
  );
}
