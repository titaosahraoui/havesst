"use server";

import { after } from "next/server";
import { findCommune } from "@/lib/algeria/communes.server";
import { configuredCouriers, COURIER_LABELS, type CourierId } from "@/lib/couriers";
import { sendCustomerEmail } from "@/lib/email/send-customer-email";
import { sendOrderNotification } from "@/lib/email/send-order-notification";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkoutSchema, type CheckoutInput } from "@/lib/validations/checkout";
import type { PickupDesk } from "@/types/database";

export type PlaceOrderResult =
  | { ok: true; reference: string; totalCents: number; courier: CourierId; desk: PickupDesk | null }
  | { ok: false; error: string; refreshOffers?: boolean; fieldErrors?: Record<string, string[]> };

export type DeliveryOffer = {
  courier: CourierId;
  label: string;
  home: number | null;
  desk: number | null;
  desks: PickupDesk[];
};

export async function getDeliveryOffers(wilayaCode: number, communeId: number): Promise<
  { ok: true; offers: DeliveryOffer[] } | { ok: false; error: string }
> {
  if (!Number.isInteger(wilayaCode) || !Number.isInteger(communeId) || !findCommune(wilayaCode, communeId)) {
    return { ok: false, error: "Please choose a commune in your wilaya." };
  }
  const couriers = configuredCouriers().map((courier) => courier.id);
  if (!couriers.length) return { ok: true, offers: [] };

  const db = createAdminClient();
  const { data, error } = await db.rpc("delivery_offers", {
    p_wilaya_code: wilayaCode,
    p_commune_id: communeId,
    p_couriers: couriers,
  });
  if (error) {
    console.error("delivery_offers failed", error);
    return { ok: false, error: "Couldn't load delivery options. Please try again." };
  }
  return { ok: true, offers: data.map((offer) => ({
    courier: offer.courier,
    label: COURIER_LABELS[offer.courier],
    home: offer.home_cents,
    desk: offer.desk_cents,
    desks: offer.desks,
  })) };
}

const friendly: Record<string, string> = {
  EMPTY_CART: "Your bag is empty.",
  INVALID_QUANTITY: "One of the quantities is not valid.",
  OUT_OF_STOCK: "Sorry, one of your items just sold out. Please review your bag.",
  VARIANT_UNAVAILABLE: "One of your items is no longer available.",
  INVALID_WILAYA: "Please choose your wilaya.",
  DELIVERY_UNAVAILABLE: "This delivery option is no longer available. Please choose another courier or delivery method.",
  QUOTE_CHANGED: "The delivery fee has changed. Please review the updated quote before confirming.",
  TOTAL_CHANGED: "Your bag price has changed. Please review your items and add them again before confirming.",
  ADDRESS_REQUIRED: "Please enter your street address for home delivery.",
  DESK_REQUIRED: "Please choose a pickup agency before confirming your order.",
  DESK_UNAVAILABLE: "This pickup agency is no longer available or its details have changed. Please choose a valid pickup agency.",
  // Deliberately neutral: don't tell a blocked number why.
  PHONE_BLOCKED: "We can't take this order online. Please contact us by phone or WhatsApp.",
};

// Cash on delivery: 1. validate  2. save the order atomically (prices and delivery fee
// come from the DB)  3. email the store AFTER the response, so a mail failure never loses an order.
export async function placeOrder(input: CheckoutInput): Promise<PlaceOrderResult> {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    if (parsed.error.issues.some((issue) => issue.path[0] === "quote" && issue.path[1] === "desk")) {
      return { ok: false, error: friendly.DESK_UNAVAILABLE, refreshOffers: true };
    }
    const flat = parsed.error.flatten((issue) => issue.message);
    return {
      ok: false,
      error: "Please check the highlighted fields.",
      fieldErrors: { ...flat.fieldErrors } as Record<string, string[]>,
    };
  }

  const { customer, items, quote } = parsed.data;
  const desk = customer.delivery_type === "desk" ? quote.desk ?? null : null;
  const commune = findCommune(customer.wilaya_code, customer.commune_id);
  if (!commune) {
    return { ok: false, error: "Please choose a commune in your wilaya.", fieldErrors: { commune_id: ["Choose your commune"] } };
  }
  if (!configuredCouriers().some((courier) => courier.id === quote.courier)) {
    return { ok: false, error: friendly.DELIVERY_UNAVAILABLE, refreshOffers: true };
  }

  const db = createAdminClient();
  const { data, error } = await db.rpc("place_order", {
    p_customer: {
      name: customer.name,
      phone: customer.phone,
      email: customer.email || null,
      wilaya_code: customer.wilaya_code,
      commune_id: commune.id,
      commune_name: commune.fr,
      delivery_type: customer.delivery_type,
      requested_courier: quote.courier,
      requested_desk: desk,
      quoted_shipping_cents: quote.shippingCents,
      quoted_total_cents: quote.totalCents,
      address_line1: customer.delivery_type === "home" ? customer.address_line1 || null : null,
      address_line2: customer.delivery_type === "home" ? customer.address_line2 || null : null,
      notes: customer.notes || null,
    },
    p_items: items,
  });

  if (error || !data?.[0]) {
    const code = error?.message.split(":")[0] ?? "";
    if (!friendly[code]) console.error("place_order failed", error);
    return { ok: false, error: friendly[code] ?? "We couldn't place your order. Please try again.", refreshOffers: ["QUOTE_CHANGED", "DELIVERY_UNAVAILABLE", "DESK_REQUIRED", "DESK_UNAVAILABLE"].includes(code) };
  }

  const { new_order_id, new_reference, new_total_cents } = data[0];

  after(async () => {
    try {
      await sendOrderNotification(new_order_id);
    } catch (e) {
      console.error("Order notification failed", new_order_id, e);
    }
    await sendCustomerEmail(new_order_id, "received");
  });

  return { ok: true, reference: new_reference, totalCents: new_total_cents, courier: quote.courier, desk };
}
