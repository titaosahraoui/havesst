import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { assertLocalSupabase, env, users } from "./env";
import { checkoutBag, signIn } from "./helpers";

test("product gallery navigates every photo and prioritizes the chosen colour", async ({ page }) => {
  await page.goto("/products/urban-legacy-hoodie?color=Pastel%20Purple");
  const gallery = page.getByRole("region", { name: "Product gallery" });
  await expect(gallery.getByRole("img", { name: "Urban Legacy hoodie in Pastel Purple" })).toBeVisible();
  await expect(gallery.getByText("1 / 15")).toBeVisible();
  await gallery.getByRole("button", { name: "Next photo" }).click();
  await expect(gallery.getByText("2 / 15")).toBeVisible();
  await gallery.focus();
  await gallery.press("ArrowLeft");
  await expect(gallery.getByText("1 / 15")).toBeVisible();
  await gallery.press("ArrowRight");
  await expect(gallery.getByText("2 / 15")).toBeVisible();
  await gallery.press("End");
  await expect(gallery.getByText("15 / 15")).toBeVisible();
  const lastThumbnail = gallery.getByRole("button", { name: /Show photo.*Dark Gray/ });
  await expect(lastThumbnail).toHaveAttribute("aria-pressed", "true");
  const thumbnails = gallery.getByRole("group", { name: "Choose a photo" });
  await thumbnails.scrollIntoViewIfNeeded();
  await expect(lastThumbnail).toBeInViewport({ ratio: 0.9 });
  await gallery.press("Home");
  await expect(gallery.getByText("1 / 15")).toBeVisible();
  await gallery.getByRole("button", { name: /Show photo.*Dark Gray/ }).click();
  await expect(gallery.getByRole("img", { name: "Urban Legacy hoodie in Dark Gray" })).toBeVisible();
  await page.getByRole("button", { name: "Cherry Red", exact: true }).click();
  await expect(gallery.getByRole("img", { name: "Urban Legacy hoodie in Cherry Red" })).toBeVisible();
  await expect(gallery.getByText("1 / 15")).toBeVisible();
});

test("changing colour preserves an available size, updates its price and clears an unavailable size", async ({ page }) => {
  assertLocalSupabase(env.supabaseUrl);
  const db = createClient(env.supabaseUrl, env.secretKey, { auth: { persistSession: false } });
  const { data: variants, error } = await db.from("product_variants").select("id, sku, stock, price_cents")
    .in("sku", ["HV-UL-BLACK-M", "HV-UL-CHERRYRED-M"]);
  if (error) throw error;
  expect(variants).toHaveLength(2);
  try {
    const updates = await Promise.all([
      db.from("product_variants").update({ price_cents: 620000 }).eq("sku", "HV-UL-BLACK-M"),
      db.from("product_variants").update({ stock: 0 }).eq("sku", "HV-UL-CHERRYRED-M"),
    ]);
    for (const update of updates) if (update.error) throw update.error;
    await page.goto("/products/urban-legacy-hoodie");
    const size = page.getByRole("button", { name: "M", exact: true });
    await size.click();
    await page.getByRole("button", { name: "Black", exact: true }).click();
    await expect(size).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText(/6\s*200/).first()).toBeVisible();
    await page.getByRole("button", { name: "Cherry Red", exact: true }).click();
    await expect(size).toBeDisabled();
    await expect(size).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByText(/Choose another size/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Add to bag" })).toBeDisabled();
    await page.getByRole("button", { name: "L", exact: true }).click();
    await page.getByRole("button", { name: "Add to bag" }).click();
    await expect(page.getByText("Added to your bag")).toBeVisible();
    await page.goto("/cart");
    await expect(page.getByText("Cherry Red / L")).toBeVisible();
    expect(await checkoutBag(page, "0550000015")).toBeTruthy();
    await expect(page.getByRole("heading", { name: "Thank you" })).toBeVisible();
  } finally {
    for (const { id, stock, price_cents } of variants) {
      const { error } = await db.from("product_variants").update({ stock, price_cents }).eq("id", id);
      if (error) throw error;
    }
  }
});

test("missing dedicated photos and stale direct links have safe fallbacks", async ({ page }) => {
  await page.goto("/products/courage-tee?color=Navy");
  const gallery = page.getByRole("region", { name: "Product gallery" });
  await expect(gallery.getByText(/No dedicated photos for Navy/)).toBeVisible();
  await expect(gallery.getByRole("img", { name: "Courage tees in five colours" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add to bag" })).toBeEnabled();
  await page.goto("/products/courage-tee?color=Unknown");
  await expect(page.getByRole("status").filter({ hasText: "This colourway is unavailable" })).toBeVisible();
  await expect(gallery.getByRole("img", { name: "Courage tees in five colours" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sold out" })).toBeDisabled();
  await page.getByRole("button", { name: "Navy", exact: true }).click();
  await expect(page.getByRole("button", { name: "Add to bag" })).toBeEnabled();
});

test("a variant that sells out after page load cannot be added to the bag", async ({ page }) => {
  assertLocalSupabase(env.supabaseUrl);
  const db = createClient(env.supabaseUrl, env.secretKey, { auth: { persistSession: false } });
  const { data: variant, error } = await db.from("product_variants").select("id, stock").eq("sku", "HV-CRG-NAVY-M").single();
  if (error) throw error;
  try {
    await page.goto("/products/courage-tee?color=Navy");
    await expect(page.getByRole("button", { name: "Add to bag" })).toBeEnabled();
    const { error } = await db.from("product_variants").update({ stock: 0 }).eq("id", variant.id);
    if (error) throw error;
    await page.getByRole("button", { name: "Add to bag" }).click();
    await expect(page.getByText(/This option is no longer available/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Sold out" })).toBeDisabled();
    await page.goto("/cart");
    await expect(page.getByText("Your bag is empty.")).toBeVisible();
  } finally {
    const { error } = await db.from("product_variants").update({ stock: variant.stock }).eq("id", variant.id);
    if (error) throw error;
  }
});

test("adding beyond available stock gives accurate bag feedback", async ({ page }) => {
  assertLocalSupabase(env.supabaseUrl);
  const db = createClient(env.supabaseUrl, env.secretKey, { auth: { persistSession: false } });
  const { data: variant, error } = await db.from("product_variants").select("id, stock").eq("sku", "HV-CRG-NAVY-M").single();
  if (error) throw error;
  try {
    const { error } = await db.from("product_variants").update({ stock: 1 }).eq("id", variant.id);
    if (error) throw error;
    await page.goto("/products/courage-tee?color=Navy");
    const add = page.getByRole("button", { name: "Add to bag" });
    await add.click();
    await expect(page.getByText("Added to your bag")).toBeVisible();
    await add.click();
    await expect(page.getByText("You've reached the available quantity for this option.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Bag, 1 items" })).toBeVisible();
  } finally {
    const { error } = await db.from("product_variants").update({ stock: variant.stock }).eq("id", variant.id);
    if (error) throw error;
  }
});

test("checkout still rejects a variant that sells out after being added", async ({ page }) => {
  assertLocalSupabase(env.supabaseUrl);
  const db = createClient(env.supabaseUrl, env.secretKey, { auth: { persistSession: false } });
  const { data: variant, error } = await db.from("product_variants").select("id, stock").eq("sku", "HV-CRG-NAVY-M").single();
  if (error) throw error;
  try {
    await page.goto("/products/courage-tee?color=Navy");
    await page.getByRole("button", { name: "Add to bag" }).click();
    await expect(page.getByText("Added to your bag")).toBeVisible();
    const { error } = await db.from("product_variants").update({ stock: 0 }).eq("id", variant.id);
    if (error) throw error;
    await page.goto("/checkout");
    await page.getByLabel("Full name").fill("E2E Unavailable Buyer");
    await page.getByLabel("Phone").fill("0550000014");
    await page.getByLabel("Wilaya").selectOption("16");
    const commune = page.getByLabel("Commune");
    await expect(commune.locator("option").nth(1)).toBeAttached();
    await commune.selectOption({ index: 1 });
    await page.getByLabel("Street address").fill("E2E test address, do not ship");
    await page.getByRole("button", { name: /confirm order/i }).click();
    await expect(page.getByText(/one of your items just sold out/)).toBeVisible();
    await expect(page).toHaveURL(/\/checkout$/);
  } finally {
    const { error } = await db.from("product_variants").update({ stock: variant.stock }).eq("id", variant.id);
    if (error) throw error;
  }
});

test("size guides are shown only when supplied, with delivery and COD details", async ({ page }) => {
  await page.goto("/products/urban-legacy-hoodie");
  const main = page.getByRole("main");
  await expect(main.getByText("Verified measurements are not available yet.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Delivery & payment" })).toBeVisible();
  await expect(main.getByText(/Delivery fees are calculated at checkout/)).toBeVisible();
  await expect(main.getByText(/Pay cash when your order arrives/)).toBeVisible();

  assertLocalSupabase(env.supabaseUrl);
  const db = createClient(env.supabaseUrl, env.secretKey, { auth: { persistSession: false } });
  const { data: product, error } = await db.from("products").select("id, size_guide").eq("slug", "urban-legacy-hoodie").single();
  if (error) throw error;

  try {
    await signIn(page, users.admin);
    await page.goto(`/admin/products/${product.id}`);
    // Synthetic measurements for this test only, never seeded into the catalogue.
    await page.getByLabel("Verified size guide").fill("Garment measurements (cm)\nM: chest 110 cm, length 68 cm");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Product saved")).toBeVisible();

    await page.goto("/products/urban-legacy-hoodie");
    await main.getByText("Size guide", { exact: true }).click();
    await expect(main.getByText(/M: chest 110 cm, length 68 cm/)).toBeVisible();
    await expect(main.getByText("Verified measurements are not available yet.")).toHaveCount(0);
  } finally {
    const { error } = await db.from("products").update({ size_guide: product.size_guide }).eq("id", product.id);
    if (error) throw error;
  }
});

test.describe("mobile product gallery", () => {
  test.use({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });

  test("swipe changes the displayed photograph without overflowing the screen", async ({ page }) => {
    await page.goto("/products/brand-new-person-hoodie");
    const gallery = page.getByRole("region", { name: "Product gallery" });
    const image = gallery.getByRole("img", { name: "Two people wearing the Brand New Person hoodie" });
    await expect(image).toBeVisible();
    await image.scrollIntoViewIfNeeded();
    const bounds = await image.boundingBox();
    if (!bounds) throw new Error("Product photo is not visible");
    const y = bounds.y + 100;
    const start = bounds.x + bounds.width - 30;
    const end = bounds.x + 30;
    const touch = await page.context().newCDPSession(page);
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: start, y }] });
    for (let step = 1; step <= 6; step++) {
      await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: start + (end - start) * step / 6, y }] });
    }
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await touch.detach();
    await expect(gallery.getByRole("img", { name: "Brand New Person hoodie graphics" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  });
});

test.describe("mobile product purchase", () => {
  test.use({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });

  test("purchase action stays reachable and guides the shopper to a size", async ({ page }) => {
    await page.goto("/products/urban-legacy-hoodie");
    const purchase = page.getByRole("region", { name: "Purchase options" });
    await expect(purchase.getByText(/5\s*500/)).toBeInViewport();
    await purchase.getByRole("button", { name: "Choose size" }).click();
    const sizes = page.getByRole("group", { name: "Size" });
    await expect(sizes.getByRole("button", { name: "S", exact: true })).toBeFocused();
    await sizes.getByRole("button", { name: "M", exact: true }).click();
    await page.getByRole("button", { name: "Black", exact: true }).click();
    await expect(purchase.getByText("Black / M")).toBeVisible();
    await page.getByRole("link", { name: "Continue shopping" }).click({ trial: true });
    await expect(purchase.getByRole("button", { name: "Add to bag" })).toBeInViewport();
    await purchase.getByRole("button", { name: "Add to bag" }).click();
    await expect(page.getByText("Added to your bag")).toBeVisible();
    await expect(sizes.getByRole("button", { name: "M", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("link", { name: "Bag, 1 items" })).toBeVisible();
    await page.getByRole("button", { name: "View bag" }).click();
    await expect(page).toHaveURL(/\/cart$/);
    await expect(page.getByRole("region", { name: "Purchase options" })).toHaveCount(0);
    await expect(page.getByRole("main").getByText("Black / M").filter({ visible: true })).toBeVisible();
    expect(await checkoutBag(page, "0550000016")).toBeTruthy();
    await expect(page.getByRole("heading", { name: "Thank you" })).toBeVisible();
  });

  test("unavailable colour and size choices lead to purchasable options with their actual price", async ({ page }) => {
    assertLocalSupabase(env.supabaseUrl);
    const db = createClient(env.supabaseUrl, env.secretKey, { auth: { persistSession: false } });
    const { data: variants, error } = await db.from("product_variants").select("id, sku, stock, price_cents")
      .in("sku", ["HV-UL-BLACK-M", "HV-UL-BLACK-L"]);
    if (error) throw error;
    expect(variants).toHaveLength(2);
    try {
      const updates = await Promise.all([
        db.from("product_variants").update({ stock: 0 }).eq("sku", "HV-UL-BLACK-M"),
        db.from("product_variants").update({ price_cents: 620000 }).eq("sku", "HV-UL-BLACK-L"),
      ]);
      for (const update of updates) if (update.error) throw update.error;

      await page.goto("/products/urban-legacy-hoodie?color=Unknown");
      const purchase = page.getByRole("region", { name: "Purchase options" });
      await expect(purchase.getByText("Colour unavailable")).toBeVisible();
      await purchase.getByRole("button", { name: "Choose colour" }).click();
      await expect(page.getByRole("button", { name: "Forest Green", exact: true })).toBeFocused();
      await page.getByRole("button", { name: "Forest Green", exact: true }).click();
      await page.getByRole("button", { name: "M", exact: true }).click();
      await page.getByRole("button", { name: "Black", exact: true }).click();
      await expect(purchase.getByText("Selected size unavailable")).toBeVisible();
      await expect(page.getByRole("button", { name: "M", exact: true })).toBeDisabled();
      await purchase.getByRole("button", { name: "Choose size" }).click();
      await expect(page.getByRole("button", { name: "S", exact: true })).toBeFocused();
      await page.getByRole("button", { name: "L", exact: true }).click();
      await expect(purchase.getByText(/6\s*200/)).toBeVisible();
      await expect(purchase.getByText("Black / L")).toBeVisible();
      await page.getByRole("link", { name: "Track my order" }).click({ trial: true });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    } finally {
      for (const { id, stock, price_cents } of variants) {
        const { error } = await db.from("product_variants").update({ stock, price_cents }).eq("id", id);
        if (error) throw error;
      }
    }
  });
});
