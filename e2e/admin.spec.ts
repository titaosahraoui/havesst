import { expect, test } from "@playwright/test";
import { phones, users } from "./env";
import { placeOrder, signIn } from "./helpers";

test.describe("admin", () => {
  test("a repeat order is flagged, confirmed and exported", async ({ page }) => {
    // Two orders from the same phone within 24 h: the second is flagged "Duplicate".
    expect(await placeOrder(page, phones.repeat, "E2E First")).toMatch(/^HV-\d{6}$/);
    const ref = await placeOrder(page, phones.repeat, "E2E Repeat");
    expect(ref).toMatch(/^HV-\d{6}$/);

    await signIn(page, users.admin);
    await page.goto(`/admin/orders?q=${ref}`);
    const row = page.getByRole("row", { name: new RegExp(ref!) });
    await expect(row).toContainText("Duplicate");
    await row.getByRole("link", { name: ref! }).click();

    await page.getByRole("button", { name: "Answered" }).click();
    await expect(page.getByText("Answered").last()).toBeVisible();

    await page.getByRole("button", { name: /mark confirmed/i }).click();
    await expect(page.getByText("Confirmed").first()).toBeVisible();

    const csv = await (await page.request.get(`/admin/export/orders?q=${ref}`)).text();
    expect(csv).toContain(ref!);
    expect(csv).toContain("Confirmed");

    await page.goto(`/admin/print/slips?ids=${page.url().split("/").pop()}`);
    await expect(page.getByText(ref!)).toBeVisible();
    await expect(page.getByText("Cash on delivery · À encaisser")).toBeVisible();
  });

  test("signed-out visitors are sent to the login", async ({ page }) => {
    await page.goto("/admin/orders");
    await expect(page).toHaveURL(/\/admin\/login/);
    const res = await page.request.get("/admin/export/orders", { maxRedirects: 0 });
    expect(res.status()).toBeGreaterThanOrEqual(300);
    expect(res.status()).toBeLessThan(400);
  });
});
