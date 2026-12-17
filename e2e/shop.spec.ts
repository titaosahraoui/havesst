import { expect, test } from "@playwright/test";
import { phones } from "./env";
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
