import { expect, test } from "@playwright/test";
import { phones, users } from "./env";
import { placeOrder, signIn } from "./helpers";

// Uses the fake "Test courier" (COURIER_TEST_MODE=true): no real courier is called.
test("a confirmed order is sent to a courier and the customer sees the tracking", async ({ page }) => {
  const ref = await placeOrder(page, phones.courier, "E2E Courier", "e2e-buyer@example.test");
  expect(ref).toMatch(/^HV-\d{6}$/);

  await signIn(page, users.admin);
  await page.goto(`/admin/orders?q=${ref}`);
  await page.getByRole("link", { name: ref! }).click();
  await expect(page).toHaveURL(/\/admin\/orders\/[0-9a-f-]{36}$/);
  const orderUrl = page.url();

  // Not confirmed yet: no send form.
  await expect(page.getByText("Confirm the order by phone first")).toBeVisible();
  await page.getByRole("button", { name: /mark confirmed/i }).click();
  await expect(page.getByRole("button", { name: "Send to Test courier" })).toBeVisible();

  // A courier refusal is shown and nothing is saved.
  await page.getByLabel("Weight (kg)").fill("29");
  await page.getByRole("button", { name: "Send to Test courier" }).click();
  await expect(page.getByText(/Last attempt failed: .*weight refused/)).toBeVisible();

  // Fixed commune: the parcel is created and the order moves to Preparing.
  await page.getByLabel("Weight (kg)").fill("1");
  await page.getByRole("button", { name: "Send to Test courier" }).click();
  await expect(page.getByText(`TEST-${ref}`, { exact: true })).toBeVisible();
  await expect(page.getByText("Preparing").first()).toBeVisible();

  await page.getByRole("button", { name: "Refresh status" }).click();
  await expect(page.getByText("In transit (test) · Test hub")).toBeVisible();

  const csv = await (await page.request.get(`/admin/export/orders?q=${ref}`)).text();
  expect(csv).toContain(`TEST-${ref}`);

  // The customer's tracking page shows the courier and number.
  await page.goto(`/track?ref=${ref}`);
  await page.getByLabel("Phone used for the order").fill(phones.courier);
  await page.getByRole("button", { name: "Track" }).click();
  await expect(page.getByText(`TEST-${ref}`, { exact: true })).toBeVisible();

  // Cancelling unlinks the parcel so the order can be sent again.
  await page.goto(orderUrl);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Cancel shipment" }).click();
  await expect(page.getByRole("button", { name: "Send to Test courier" })).toBeVisible();
});


test("uncertain creation and cancellation block new shipments until verified", async ({ page, context }) => {
  const ref = await placeOrder(page, "0550000034", "E2E Uncertain Courier");
  expect(ref).toMatch(/^HV-\d{6}$/);
  await signIn(page, users.admin);
  await page.goto(`/admin/orders?q=${ref}`);
  await page.getByRole("link", { name: ref! }).click();
  await page.getByRole("button", { name: /mark confirmed/i }).click();
  await expect(page.getByRole("button", { name: "Send to Test courier" })).toBeVisible();
  await page.getByLabel("Weight (kg)").fill("28");
  const repeated = await context.newPage();
  await repeated.goto(page.url());
  await repeated.getByLabel("Weight (kg)").fill("28");
  await Promise.all([
    page.getByRole("button", { name: "Send to Test courier" }).click(),
    repeated.getByRole("button", { name: "Send to Test courier" }).click(),
  ]);
  await expect(page.getByText("Reconciliation required")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Send to Test courier" })).toHaveCount(0);
  await expect(page.getByText(/timed out after creating the parcel/)).toBeVisible();
  await page.getByLabel("Verified tracking number").fill(`TEST-${ref}-UNCERTAIN`);
  await page.getByLabel("Provider verification details").fill("Test portal: remote parcel found for order reference.");
  await page.getByRole("button", { name: "Record verified outcome" }).click();
  await expect(page.getByText(`TEST-${ref}-UNCERTAIN`, { exact: true })).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Cancel shipment" }).click();
  await expect(page.getByText("Reconciliation required")).toBeVisible();
  await expect(page.getByText(`TEST-${ref}-UNCERTAIN`, { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Send to Test courier" })).toHaveCount(0);
  await page.getByLabel("Provider verification details").fill("Test portal confirms that the parcel was cancelled.");
  await page.getByRole("button", { name: "Record verified outcome" }).click();
  await expect(page.getByRole("button", { name: "Send to Test courier" })).toBeVisible();
});
