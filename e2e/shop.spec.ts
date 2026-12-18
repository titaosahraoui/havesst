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

  test("shoppers can search product names within a collection", async ({ page }) => {
    await page.goto("/products");
    const results = page.getByRole("region", { name: "Product results" });
    await page.getByRole("searchbox", { name: "Search products" }).pressSequentially("  cOuRaGe  ");
    await expect(results.getByRole("link", { name: /Courage Tee/ })).toBeVisible();
    await expect(results.getByRole("link")).toHaveCount(1);
    await page.getByRole("navigation", { name: "Shop navigation" }).getByRole("link", { name: "Hoodies" }).click();
    await expect(page.getByRole("searchbox", { name: "Search products" })).toHaveValue("  cOuRaGe  ");
    await expect(results).toContainText("No matching products");
    await results.getByRole("button", { name: "Clear all filters" }).click();
    await expect(results.getByRole("link", { name: /Urban Legacy Hoodie/ })).toBeVisible();
    await expect(results.getByRole("link", { name: /Courage Tee/ })).toHaveCount(0);
  });

  test("shoppers can combine available sizes and colours and return to their results", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/categories/hoodies");
    const results = page.getByRole("region", { name: "Product results" });
    const size = results.getByLabel("Size", { exact: true });
    const colour = results.getByLabel("Colour", { exact: true });
    await size.selectOption("M");
    await colour.selectOption("Pastel Purple");
    await expect(results.getByRole("link")).toHaveCount(2);
    await results.getByRole("searchbox").fill("Urban");
    const product = results.getByRole("link", { name: /Urban Legacy Hoodie/ });
    await expect(product).toBeVisible();
    await expect(product.getByRole("img", { name: "Urban Legacy hoodie in Pastel Purple" })).toBeVisible();
    await expect(results.getByRole("link")).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);

    const listingUrl = page.url();
    await product.click();
    await expect(page.getByRole("heading", { name: "Urban Legacy Hoodie" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Pastel Purple", exact: true })).toHaveAttribute("aria-pressed", "true");
    await page.goBack();
    await expect(page).toHaveURL(listingUrl);
    await expect(results.getByRole("searchbox")).toHaveValue("Urban");
    await expect(size).toHaveValue("M");
    await expect(colour).toHaveValue("Pastel Purple");
    await page.reload();
    await expect(size).toHaveValue("M");
    await expect(colour).toHaveValue("Pastel Purple");
    await product.click();
    await page.getByRole("link", { name: "Continue shopping" }).click();
    await expect(page).toHaveURL(listingUrl);
    await expect(size).toHaveValue("M");
    await results.getByRole("button", { name: "Clear all filters" }).click();
    await expect(page).toHaveURL(/\/categories\/hoodies$/);
    await expect(size).toHaveValue("");
    await expect(colour).toHaveValue("");
    await expect(results.getByRole("searchbox")).toHaveValue("");
    await expect(results.getByRole("link")).toHaveCount(2);
  });

  test("variant filters exclude sold-out and inactive combinations", async ({ page }) => {
    assertLocalSupabase(env.supabaseUrl);
    const db = createClient(env.supabaseUrl, env.secretKey, { auth: { persistSession: false } });
    const { data: variants, error } = await db.from("product_variants")
      .select("id, sku, stock, is_active").in("sku", ["HV-UL-CHERRYRED-M", "HV-UL-CHERRYRED-L"]);
    if (error) throw error;
    expect(variants).toHaveLength(2);

    try {
      const changes = await Promise.all([
        db.from("product_variants").update({ stock: 0 }).eq("sku", "HV-UL-CHERRYRED-M"),
        db.from("product_variants").update({ is_active: false }).eq("sku", "HV-UL-CHERRYRED-L"),
      ]);
      for (const { error } of changes) if (error) throw error;

      await page.goto("/categories/hoodies");
      const results = page.getByRole("region", { name: "Product results" });
      const size = results.getByLabel("Size", { exact: true });
      const colour = results.getByLabel("Colour", { exact: true });
      await colour.selectOption("Cherry Red");
      await expect(size.getByRole("option")).toHaveText(["All sizes", "S", "XL"]);
      await size.selectOption("XL");
      await expect(results.getByRole("link", { name: /Urban Legacy Hoodie/ })).toBeVisible();

      await page.goto("/categories/hoodies?size=M");
      await expect(colour.getByRole("option", { name: "Cherry Red" })).toHaveCount(0);

      // A bookmarked combination that has since sold out must not match a product.
      await page.goto("/categories/hoodies?size=M&color=Cherry+Red");
      await expect(results).toContainText("No matching products");
      await expect(results.getByRole("link")).toHaveCount(0);
      await page.goto("/categories/hoodies?size=L&color=Cherry+Red");
      await expect(results).toContainText("No matching products");
      await results.getByRole("button", { name: "Clear all filters" }).click();
      await expect(results.getByRole("link", { name: /Urban Legacy Hoodie/ })).toBeVisible();
    } finally {
      const restored = await Promise.all(variants.map(({ id, stock, is_active }) => db.from("product_variants").update({ stock, is_active }).eq("id", id)));
      for (const { error } of restored) if (error) throw error;
    }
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

  test("a campaign colourway opens the hoodie with that colour selected", async ({ page }) => {
    await page.goto("/");
    const rail = page.getByRole("region", { name: "Urban Legacy colourways" });
    const purple = rail.getByRole("link", { name: "Shop Pastel Purple" });
    await expect(purple).toBeVisible();
    await purple.click();
    await expect(page).toHaveURL(/\/products\/urban-legacy-hoodie\?color=Pastel(?:%20|\+)Purple$/);
    await expect(page.getByRole("button", { name: "Pastel Purple", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("img", { name: "Urban Legacy hoodie in Pastel Purple" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: "Pastel Purple", exact: true })).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "M", exact: true }).click();
    await page.getByRole("button", { name: "Add to bag" }).click();
    await expect(page.getByText("Added to your bag")).toBeVisible();
    await page.goto("/cart");
    await expect(page.getByText("Pastel Purple / M")).toBeVisible();
  });

  test("unavailable campaign colourways cannot be shopped, even from a stale link", async ({ page }) => {
    assertLocalSupabase(env.supabaseUrl);
    const db = createClient(env.supabaseUrl, env.secretKey, { auth: { persistSession: false } });
    const { data: product, error: productError } = await db.from("products").select("id, status").eq("slug", "urban-legacy-hoodie").single();
    if (productError) throw productError;
    const { data: variants, error: variantError } = await db.from("product_variants")
      .select("id, stock, is_active, color_name").eq("product_id", product.id).in("color_name", ["Cherry Red", "Pastel Purple", "Orange"]);
    if (variantError) throw variantError;

    try {
      const changes = await Promise.all([
        db.from("product_variants").update({ stock: 0 }).eq("product_id", product.id).eq("color_name", "Cherry Red"),
        db.from("product_variants").update({ is_active: false }).eq("product_id", product.id).eq("color_name", "Pastel Purple"),
        db.from("product_variants").update({ color_name: "E2E Renamed Orange" }).eq("product_id", product.id).eq("color_name", "Orange"),
      ]);
      for (const { error } of changes) if (error) throw error;

      await page.goto("/");
      const rail = page.getByRole("region", { name: "Urban Legacy colourways" });
      await expect(rail.getByRole("link", { name: "Shop Forest Green" })).toBeVisible();
      for (const colour of ["Cherry Red", "Pastel Purple", "Orange"]) {
        const card = rail.getByRole("figure").filter({ hasText: colour });
        await expect(card).toContainText("Not available to shop");
        await expect(card.getByRole("link")).toHaveCount(0);
        await page.goto(`/products/urban-legacy-hoodie?color=${encodeURIComponent(colour)}`);
        await expect(page.getByRole("button", { name: "Sold out" })).toBeDisabled();
        await page.goto("/");
      }

      const { error: draftError } = await db.from("products").update({ status: "draft" }).eq("id", product.id);
      if (draftError) throw draftError;
      await page.reload();
      await expect(rail.getByText("Checking availability…")).toHaveCount(0);
      await expect(rail.getByText("Not available to shop").first()).toBeVisible();
      await expect(rail.getByRole("link")).toHaveCount(0);
    } finally {
      const restored = await Promise.all([
        db.from("products").update({ status: product.status }).eq("id", product.id),
        ...variants.map(({ id, ...original }) => db.from("product_variants").update(original).eq("id", id)),
      ]);
      for (const { error } of restored) if (error) throw error;
    }
  });

  test("campaign navigation works with desktop controls and the keyboard", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const rail = page.getByRole("region", { name: "Urban Legacy colourways" });
    const first = rail.getByRole("img", { name: "Urban Legacy hoodie in Forest Green" });
    const last = rail.getByRole("img", { name: "Urban Legacy hoodie in Dark Gray" });
    const previous = page.getByRole("button", { name: "Previous colourway" });
    const next = page.getByRole("button", { name: "Next colourway" });
    await expect(rail.getByRole("link", { name: "Shop Forest Green" })).toBeVisible();
    await rail.scrollIntoViewIfNeeded();
    await expect(first).toBeInViewport({ ratio: 0.5 });
    await expect(previous).toBeDisabled();
    await next.click();
    await rail.scrollIntoViewIfNeeded();
    await expect(first).not.toBeInViewport({ ratio: 0.5 });
    await previous.click();
    await rail.scrollIntoViewIfNeeded();
    await expect(first).toBeInViewport({ ratio: 0.5 });

    await rail.focus();
    await rail.press("End");
    await expect(last).toBeInViewport({ ratio: 0.5 });
    await expect(next).toBeDisabled();
    await rail.press("Home");
    await expect(first).toBeInViewport({ ratio: 0.5 });
    await rail.press("ArrowRight");
    await expect(first).not.toBeInViewport({ ratio: 0.5 });
    await rail.press("ArrowLeft");
    await expect(first).toBeInViewport({ ratio: 0.5 });
  });

  test.describe("mobile colourways", () => {
    test.use({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });

    test("shoppers can swipe through the campaign and shop with reduced motion", async ({ page }) => {
      await page.goto("/");
      const rail = page.getByRole("region", { name: "Urban Legacy colourways" });
      const first = rail.getByRole("img", { name: "Urban Legacy hoodie in Forest Green" });
      const purple = rail.getByRole("link", { name: "Shop Pastel Purple" });
      await expect(purple).toBeVisible();
      await rail.scrollIntoViewIfNeeded();
      await expect(first).toBeInViewport({ ratio: 0.5 });
      await expect(rail).toHaveCSS("scroll-behavior", "auto");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);

      const bounds = await rail.boundingBox();
      if (!bounds) throw new Error("Colourway rail is not visible");
      const startX = bounds.x + bounds.width - 30;
      const endX = bounds.x + 30;
      const y = bounds.y + 100;
      const touch = await page.context().newCDPSession(page);
      await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: startX, y }] });
      for (let step = 1; step <= 6; step++) {
        await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: startX + (endX - startX) * step / 6, y }] });
      }
      await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await touch.detach();

      await expect(first).not.toBeInViewport({ ratio: 0.5 });
      await expect(purple).toBeInViewport({ ratio: 0.5 });
      await purple.tap();
      await expect(page.getByRole("button", { name: "Pastel Purple", exact: true })).toHaveAttribute("aria-pressed", "true");
    });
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
      await photoPending.click();
      await expect(page.getByRole("region", { name: "Product gallery" }).getByText("Photo unavailable")).toBeVisible();
      await expect(page.getByRole("button", { name: "Add to bag" })).toBeEnabled();
      await page.goto("/products/e2e-sold-out");
      await expect(page.getByRole("button", { name: "Sold out" })).toBeDisabled();
      await expect(page.getByRole("status").filter({ hasText: "This product is currently out of stock." })).toBeVisible();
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

  test("mobile shoppers can navigate collections and reach the bag while browsing", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const navigation = page.getByRole("navigation", { name: "Shop navigation" });
    const shop = navigation.getByRole("link", { name: "Shop all" });
    const hoodies = navigation.getByRole("link", { name: "Hoodies" });
    const tees = navigation.getByRole("link", { name: "T-Shirts" });
    const caps = navigation.getByRole("link", { name: "Caps" });
    await expect(shop).toBeInViewport();
    await hoodies.click();
    await expect(page).toHaveURL(/\/categories\/hoodies$/);
    await expect(hoodies).toHaveAttribute("aria-current", "page");
    await hoodies.focus();
    await page.keyboard.press("Tab");
    await expect(tees).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/categories\/t-shirts$/);
    await expect(tees).toHaveAttribute("aria-current", "page");
    await page.goBack();
    await expect(hoodies).toHaveAttribute("aria-current", "page");
    await page.goForward();
    await expect(tees).toHaveAttribute("aria-current", "page");

    await page.goto("/categories/caps");
    await expect(caps).toHaveAttribute("aria-current", "page");
    await expect(caps).toBeInViewport({ ratio: 1 });
    const heading = page.getByRole("heading", { name: "Caps" });
    await expect(heading).toBeInViewport();
    const header = page.getByRole("banner");
    expect((await heading.boundingBox())!.y).toBeGreaterThanOrEqual((await header.boundingBox())!.height);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const bag = header.getByRole("link", { name: /Bag, 0 items/ });
    await expect(bag).toBeInViewport();
    await expect(navigation).toBeInViewport();
    await shop.click();
    await expect(shop).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { name: "Shop all" })).toBeVisible();
    await page.getByRole("main").getByRole("link", { name: /Courage Tee/ }).click();
    await page.getByRole("button", { name: "M", exact: true }).click();
    await page.getByRole("button", { name: "Add to bag" }).click();
    const filledBag = header.getByRole("link", { name: "Bag, 1 items" });
    await expect(filledBag).toBeInViewport();
    await filledBag.click();
    await expect(page).toHaveURL(/\/cart$/);
    await expect(page.getByRole("heading", { name: "Your bag" })).toBeVisible();
    await page.getByRole("main").getByRole("button", { name: "Checkout" }).click();
    await expect(page.getByRole("heading", { name: "Checkout" })).toBeVisible();
  });

  test("collection tabs follow the published catalogue on desktop and mobile", async ({ page }) => {
    assertLocalSupabase(env.supabaseUrl);
    const db = createClient(env.supabaseUrl, env.secretKey, { auth: { persistSession: false } });
    const accessoryCollection = "Accessories and everyday essentials for the next adventure";
    const { data: categories, error } = await db.from("categories").insert([
      { name: accessoryCollection, slug: "e2e-accessories", sort_order: 4 },
      { name: "Upcoming collection", slug: "e2e-upcoming", sort_order: 5 },
      { name: "Empty collection", slug: "e2e-empty", sort_order: 6 },
    ]).select("id, slug");
    if (error) throw error;

    const products = [
      { name: "E2E Active Accessory", slug: "e2e-active-accessory", status: "active", category_id: categories.find((c) => c.slug === "e2e-accessories")!.id, price_cents: 120000 },
      { name: "E2E Draft Accessory", slug: "e2e-draft-accessory", status: "draft", category_id: categories.find((c) => c.slug === "e2e-upcoming")!.id, price_cents: 120000 },
    ];

    try {
      const { error: productError } = await db.from("products").insert(products);
      if (productError) throw productError;
      await page.goto("/products");
      const navigation = page.getByRole("navigation", { name: "Shop navigation" });
      await expect(navigation.getByRole("link", { name: "Shop all" })).toHaveAttribute("aria-current", "page");
      await expect(navigation.getByRole("link")).toHaveText(["Shop all", "Hoodies", "T-Shirts", "Caps", accessoryCollection]);
      const accessories = navigation.getByRole("link", { name: accessoryCollection });
      await expect(accessories).toHaveAttribute("href", "/categories/e2e-accessories");
      await navigation.getByRole("link", { name: "Hoodies" }).click();
      await expect(page.getByRole("heading", { name: "Hoodies" })).toBeVisible();
      await expect(navigation.getByRole("link", { name: "Hoodies" })).toHaveAttribute("aria-current", "page");

      const caps = navigation.getByRole("link", { name: "Caps" });
      await caps.click();
      await expect(page).toHaveURL(/\/categories\/caps$/);
      await expect(caps).toHaveAttribute("aria-current", "page");
      await page.setViewportSize({ width: 320, height: 700 });
      await expect(caps).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
      await caps.focus();
      await page.keyboard.press("Tab");
      await expect(accessories).toBeFocused();
      await expect(accessories).toBeInViewport({ ratio: 1 });
    } finally {
      const { error: productError } = await db.from("products").delete().in("slug", products.map(({ slug }) => slug));
      if (productError) throw productError;
      const { error: categoryError } = await db.from("categories").delete().in("id", categories.map(({ id }) => id));
      if (categoryError) throw categoryError;
    }
  });

  test("Shop all and the bag remain available when there are no active collections", async ({ page }) => {
    assertLocalSupabase(env.supabaseUrl);
    const db = createClient(env.supabaseUrl, env.secretKey, { auth: { persistSession: false } });
    const { data: products, error } = await db.from("products").select("id").eq("status", "active");
    if (error) throw error;
    const ids = products.map(({ id }) => id);

    try {
      const { error: updateError } = await db.from("products").update({ status: "draft" }).in("id", ids);
      if (updateError) throw updateError;
      await page.setViewportSize({ width: 360, height: 800 });
      await page.goto("/products");
      const navigation = page.getByRole("navigation", { name: "Shop navigation" });
      await expect(navigation.getByRole("status")).toHaveText("No collections yet");
      await expect(navigation.getByRole("link")).toHaveText(["Shop all"]);
      await expect(navigation.getByRole("link", { name: "Shop all" })).toHaveAttribute("aria-current", "page");
      await expect(page.getByRole("banner").getByRole("link", { name: /Bag/ })).toBeInViewport();
    } finally {
      const { error: restoreError } = await db.from("products").update({ status: "active" }).in("id", ids);
      if (restoreError) throw restoreError;
    }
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
