import { z } from "zod";

// Algerian mobile (05/06/07 + 8 digits) or landline (0 + 8 digits), optionally +213 / 00213.
// Normalised to the local "0XXXXXXXXX" form.
export const algerianPhone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s.-]/g, "").replace(/^(\+|00)213/, "0"))
  .pipe(
    z
      .string()
      .regex(/^0([567]\d{8}|[2-4]\d{7})$/, "Enter an Algerian number, e.g. 0550 12 34 56"),
  );

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().or(z.literal(""));

// Shared by the checkout form (client) and the placeOrder action (server).
// The server NEVER trusts prices or delivery fees from the browser.
export const checkoutCustomerSchema = z
  .object({
    name: z.string().trim().min(3, "Enter your full name").max(120),
    phone: algerianPhone,
    email: z.email("Enter a valid email").max(200).optional().or(z.literal("")),
    wilaya_code: z.number({ error: "Choose your wilaya" }).int().min(1).max(69),
    commune_id: z.number({ error: "Choose your commune" }).int().positive(),
    delivery_type: z.enum(["home", "desk"]),
    address_line1: optionalText(200),
    address_line2: optionalText(200),
    notes: optionalText(1000),
  })
  .refine((c) => c.delivery_type === "desk" || (c.address_line1 ?? "").length >= 5, {
    path: ["address_line1"],
    message: "Enter your street address for home delivery",
  });

export const cartItemSchema = z.object({
  variant_id: z.uuid(),
  quantity: z.number().int().min(1).max(20),
});

export const pickupDeskSchema = z.object({
  courier: z.enum(["yalidine", "zr", "noest", "test"]),
  id: z.string().trim().min(1).max(100),
  name: z.string().min(1).max(300),
  address: z.string().min(1).max(1000),
  communeId: z.number().int().positive(),
  communeName: z.string().min(1).max(200),
});

export const checkoutSchema = z.object({
  customer: checkoutCustomerSchema,
  items: z.array(cartItemSchema).min(1, "Your bag is empty").max(50),
  quote: z.object({
    courier: z.enum(["yalidine", "zr", "noest", "test"]),
    shippingCents: z.number().int().min(0).max(2147483647),
    totalCents: z.number().int().min(0).max(2147483647),
    desk: pickupDeskSchema.nullish(),
  }),
});

export type CheckoutCustomer = z.input<typeof checkoutCustomerSchema>;
export type CheckoutInput = z.input<typeof checkoutSchema>;
