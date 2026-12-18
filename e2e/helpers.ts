import { expect, type Page } from "@playwright/test";
import { env } from "./env";

// Adds one Courage Tee (size M) to the bag and checks out with home delivery to Alger.
// Returns the order reference from the success page, or null if checkout was refused.
export async function placeOrder(page: Page, phone: string, name = "E2E Buyer", email?: string) {
  await page.goto("/products/courage-tee");
  await page.getByRole("button", { name: "M", exact: true }).first().click();
  await page.getByRole("button", { name: "Add to bag" }).click();
  await expect(page.getByText("Added to your bag")).toBeVisible();

  return checkoutBag(page, phone, name, email);
}

export async function checkoutBag(page: Page, phone: string, name = "E2E Buyer", email?: string) {
  await page.goto("/checkout");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Phone").fill(phone);
  if (email) await page.getByLabel(/^Email/).fill(email);
  await page.getByLabel("Wilaya").selectOption("16");
  const commune = page.getByLabel("Commune");
  await expect(commune.locator("option").nth(1)).toBeAttached(); // communes load after the wilaya
  await commune.selectOption({ index: 1 });
  await page.getByLabel("Street address").fill("E2E test address, do not ship");
  await page.getByRole("button", { name: /confirm order/i }).click();

  const outcome = await Promise.race([
    page.waitForURL(/\/checkout\/success/).then(() => "ok" as const),
    page.getByText(/can't take this order online/i).waitFor().then(() => "refused" as const),
  ]);
  if (outcome === "refused") return null;
  return new URL(page.url()).searchParams.get("ref");
}

export async function signIn(page: Page, email: string) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(env.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/admin\/dashboard/);
}
