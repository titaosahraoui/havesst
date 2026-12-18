import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { assertLocalSupabase, env, phones } from "./env";
import { placeOrder } from "./helpers";

test.describe("shop", () => {
  test("home, shop and product pages load with titles", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/HOVEST/);
    await page.goto("/products");
    await expect(page.getByRole("link", { name: /Courage Tee/i }).first()).toBeVisible();
    await page.goto("/products/courage-tee");
    await expect(page).toHaveTitle("Courage Tee | HOVEST");
    await expect(page.getByRole("button", { name: "Add to bag" })).toBeVisible();
  });

  test("shoppers can open a new arrival directly from the homepage", async ({ page }) => {
    await page.goto("/");
    const arrivals = page.getByRole("region", { name: "New arrivals" });
    const courage = arrivals.getByRole("link", { name: /Courage Tee/i });
    await expect(courage).toContainText(/2\s*800/);
    await expect(courage.getByRole("img")).toBeVisible();
    await courage.click();
    await expect(page).toHaveURL(/\/products\/courage-tee$/);
    await expect(page.getByRole("button", { name: "Add to bag" })).toBeVisible();
  });

  test("new arrivals exclude unavailable products and keep missing photos shoppable", async ({ page }) => {
    assertLocalSupabase(env.supabaseUrl);
    const db = createClient(env.supabaseUrl, env.secretKey, { auth: { persistSession: false } });
    const fixtures = [
      { name: "E2E Photo Pending", slug: "e2e-photo-pending", status: "active", stock: 5 },
      { name: "E2E Sold Out", slug: "e2e-sold-out", status: "active", stock: 0 },
      { name: "E2E Draft", slug: "e2e-draft", status: "draft", stock: 5 },
    ] as const;
    const { data: products, error } = await db.from("products").insert(fixtures.map(({ name, slug, status }) => ({
      name, slug, status, price_cents: 320000, is_featured: true,
    }))).select("id, slug");
    if (error) throw error;

    try {
      const { error: variantError } = await db.from("product_variants").insert(products.map((product) => ({
        product_id: product.id,
        sku: product.slug,
        stock: fixtures.find((fixture) => fixture.slug === product.slug)!.stock,
        price_cents: 300000,
      })));
      if (variantError) throw variantError;

      await page.goto("/");
      const arrivals = page.getByRole("region", { name: "New arrivals" });
      const photoPending = arrivals.getByRole("link", { name: /E2E Photo Pending/ });
      await expect(photoPending).toContainText("Photo unavailable");
      await expect(photoPending).toContainText(/3\s*000/);
      await expect(photoPending).toHaveAttribute("href", "/products/e2e-photo-pending");
      await expect(arrivals.getByRole("link", { name: /E2E Sold Out/ })).toHaveCount(0);
      await expect(arrivals.getByRole("link", { name: /E2E Draft/ })).toHaveCount(0);
    } finally {
      const { error: cleanupError } = await db.from("products").delete().in("id", products.map((product) => product.id));
      if (cleanupError) throw cleanupError;
    }
  });

  test("the mobile campaign stays readable and navigable with reduced motion", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const hero = page.getByRole("region", { name: "Wear your narrative" });
    await expect(hero.getByRole("heading")).toBeInViewport();
    const shop = hero.getByRole("link", { name: "Shop the drop" });
    await expect(shop).toBeInViewport();
    await expect(hero.locator("video")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    await shop.focus();
    await expect(shop).toBeFocused();
    await shop.press("Enter");
    await expect(page).toHaveURL(/\/products$/);
    await expect(page.getByRole("heading", { name: "Shop all" })).toBeVisible();
  });

  test("shoppers can pause the campaign film and browse a collection", async ({ page }) => {
    await page.goto("/");
    const pause = page.getByRole("button", { name: "Pause campaign film" });
    await expect(pause).toBeVisible();
    await pause.click();
    await expect(page.getByRole("button", { name: "Play campaign film" })).toBeVisible();
    const range = page.getByRole("region", { name: "The range" });
    await range.getByRole("link", { name: "Hoodies" }).click();
    await expect(page).toHaveURL(/\/categories\/hoodies$/);
    await expect(page.getByRole("heading", { name: "Hoodies" })).toBeVisible();
  });

  test("cash-on-delivery checkout creates an order customers can track", async ({ page }) => {
    const ref = await placeOrder(page, phones.buyer);
    expect(ref).toMatch(/^HV-\d{6}$/);
    await expect(page.getByText(ref!)).toBeVisible();

    // The success page button (the footer has a "Track my order" link too).
    await page.getByRole("main").getByRole("button", { name: "Track my order" }).click();
    await expect(page).toHaveURL(new RegExp(`/track\\?ref=${ref}`));
    await expect(page.getByLabel("Order number")).toHaveValue(ref!);
    await page.getByLabel("Phone used for the order").fill(phones.buyer);
    await page.getByRole("button", { name: "Track" }).click();
    await expect(page.getByRole("heading", { name: ref! })).toBeVisible();
    await expect(page.getByText("We'll call you to confirm your order.")).toBeVisible();
  });

  test("tracking with the wrong phone finds nothing", async ({ page }) => {
    await page.goto("/track?ref=HV-001001");
    await page.getByLabel("Phone used for the order").fill("0550000012");
    await page.getByRole("button", { name: "Track" }).click();
    await expect(page.locator("form").getByRole("alert")).toContainText("couldn't find an order");
  });

  test("a blocked phone number can't order", async ({ page }) => {
    const ref = await placeOrder(page, phones.blocked);
    expect(ref).toBeNull();
    await expect(page).toHaveURL(/\/checkout$/);
  });

  test("search engines get a sitemap and robots rules", async ({ request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /admin");
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("/products/courage-tee");
  });
});
