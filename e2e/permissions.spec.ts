import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { env, users } from "./env";
import { signIn } from "./helpers";

test.describe("staff permissions", () => {
  test("staff don't see or open admin-only pages", async ({ page }) => {
    await signIn(page, users.staff);
    const nav = page.getByRole("navigation").or(page.locator("[data-sidebar=content]"));
    await expect(page.getByRole("link", { name: "Orders" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Products" })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "Settings" })).toHaveCount(0);

    for (const path of ["/admin/products", "/admin/settings", "/admin/team", "/admin/categories"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/admin\/dashboard/);
    }
  });

  test("the database lets staff change stock but not prices or settings", async () => {
    const db = createClient(env.supabaseUrl, env.publishableKey, { auth: { persistSession: false } });
    const { error: signInError } = await db.auth.signInWithPassword({ email: users.staff, password: env.password });
    expect(signInError).toBeNull();

    const { data: variant } = await db.from("product_variants").select("id, stock, price_cents").limit(1).single();
    expect(variant).not.toBeNull();

    const stock = await db.from("product_variants").update({ stock: variant!.stock }).eq("id", variant!.id).select("id");
    expect(stock.error).toBeNull();
    expect(stock.data).toHaveLength(1);

    const price = await db.from("product_variants").update({ price_cents: 100 }).eq("id", variant!.id).select("id");
    expect(price.error?.message).toContain("OWNER_ONLY");

    const product = await db.from("products").update({ price_cents: 100 }).neq("slug", "").select("id");
    expect(product.error ?? null).toBeNull();
    expect(product.data).toHaveLength(0); // RLS: no rows staff may update

    const settings = await db.from("store_settings").update({ store_name: "Hacked" }).eq("id", 1).select("id");
    expect(settings.data ?? []).toHaveLength(0);

    const del = await db.from("orders").delete().neq("reference", "").select("id");
    expect(del.data ?? []).toHaveLength(0);
  });
});
