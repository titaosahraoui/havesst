"use server";

import { after } from "next/server";
import { findCommune } from "@/lib/algeria/communes.server";
import { sendCustomerEmail } from "@/lib/email/send-customer-email";
import { sendOrderNotification } from "@/lib/email/send-order-notification";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkoutSchema, type CheckoutInput } from "@/lib/validations/checkout";

export type PlaceOrderResult =
  | { ok: true; reference: string; totalCents: number }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

const friendly: Record<string, string> = {
  EMPTY_CART: "Your bag is empty.",
  INVALID_QUANTITY: "One of the quantities is not valid.",
  OUT_OF_STOCK: "Sorry, one of your items just sold out. Please review your bag.",
  VARIANT_UNAVAILABLE: "One of your items is no longer available.",
  INVALID_WILAYA: "Please choose your wilaya.",
  DELIVERY_UNAVAILABLE: "This delivery option isn't available in your wilaya. Please pick the other one.",
  ADDRESS_REQUIRED: "Please enter your street address for home delivery.",
  // Deliberately neutral: don't tell a blocked number why.
  PHONE_BLOCKED: "We can't take this order online. Please contact us by phone or WhatsApp.",
};

// Cash on delivery: 1. validate  2. save the order atomically (prices and delivery fee
// come from the DB)  3. email the store AFTER the response, so a mail failure never loses an order.
export async function placeOrder(input: CheckoutInput): Promise<PlaceOrderResult> {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    const flat = parsed.error.flatten((issue) => issue.message);
    return {
      ok: false,
      error: "Please check the highlighted fields.",
      fieldErrors: { ...flat.fieldErrors } as Record<string, string[]>,
    };
  }

  const { customer, items } = parsed.data;
  const commune = findCommune(customer.wilaya_code, customer.commune_id);
  if (!commune) {
    return { ok: false, error: "Please choose a commune in your wilaya.", fieldErrors: { commune_id: ["Choose your commune"] } };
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
      address_line1: customer.delivery_type === "home" ? customer.address_line1 || null : null,
      address_line2: customer.delivery_type === "home" ? customer.address_line2 || null : null,
      notes: customer.notes || null,
    },
    p_items: items,
  });

  if (error || !data?.[0]) {
    const code = error?.message.split(":")[0] ?? "";
    if (!friendly[code]) console.error("place_order failed", error);
    return { ok: false, error: friendly[code] ?? "We couldn't place your order. Please try again." };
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

  return { ok: true, reference: new_reference, totalCents: new_total_cents };
}
