import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { assertLocalSupabase, env, users } from "./env";
import { signIn } from "./helpers";

async function fillCheckout(page: Page, phone: string, commune = "483") {
  await page.goto("/products/courage-tee?color=Maroon");
  await page.getByRole("button", { name: "M", exact: true }).first().click();
  await page.getByRole("button", { name: "Add to bag" }).click();
  await expect(page.getByText("Added to your bag")).toBeVisible();
  await page.goto("/checkout");
  await page.getByLabel("Full name").fill("E2E Delivery Buyer");
  await page.getByLabel("Phone").fill(phone);
  await page.getByLabel("Wilaya").selectOption("16");
  await page.getByLabel("Commune").selectOption(commune);
  await page.getByLabel("Street address").fill("E2E test address, do not ship");
}

test("home delivery quote is confirmed and the requested courier appears in admin", async ({ page }) => {
  await fillCheckout(page, "0550000061");
  await expect(page.getByRole("radio", { name: "Test courier" })).toBeChecked();
  await expect(page.getByRole("radio", { name: /Home delivery/ })).toBeChecked();
  await expect(page.getByRole("radio", { name: /Stop-desk/ })).toBeEnabled();
  await expect(page.getByText("To pay on delivery").locator("..")).toContainText(/3[\s\u00a0\u202f]200/);
  await page.getByRole("button", { name: "Confirm order" }).click();
  await expect(page).toHaveURL(/\/checkout\/success/);
  await expect(page.getByText("Test courier", { exact: true })).toBeVisible();
  const ref = new URL(page.url()).searchParams.get("ref");
  await signIn(page, users.admin);
  await page.goto(`/admin/orders?q=${ref}`);
  await page.getByRole("link", { name: ref! }).click();
  await expect(page.getByText("Requested courier: Test courier")).toBeVisible();
  await expect(page.getByText("To collect (COD)").locator("..")).toContainText(/3[\s\u00a0\u202f]200/);
});

test("location and delivery coverage control the options and the COD total", async ({ page }) => {
  await fillCheckout(page, "0550000062", "484"); // home only
  const confirm = page.getByRole("button", { name: "Confirm order" });
  const commune = page.getByLabel("Commune");
  await expect(page.getByRole("radio", { name: "Test courier" })).toBeChecked();
  await expect(page.getByRole("radio", { name: /Stop-desk/ })).toBeDisabled();
  await expect(confirm).toBeEnabled();

  await commune.selectOption("486"); // inactive coverage
  await expect(page.getByText(/No delivery options are available/)).toBeVisible();
  await expect(page.getByRole("radio", { name: "Test courier" })).toHaveCount(0);
  await expect(confirm).toBeDisabled();

  await commune.selectOption("488"); // no coverage
  await expect(page.getByText(/No delivery options are available/)).toBeVisible();
  await expect(confirm).toBeDisabled();

  await commune.selectOption("485"); // desk only
  await expect(page.getByRole("radio", { name: /Home delivery/ })).toBeDisabled();
  await expect(page.getByRole("radio", { name: /Stop-desk/ })).toBeChecked();
  await expect(page.getByLabel("Street address")).toHaveCount(0);
  await expect(page.getByText("To pay on delivery").locator("..")).toContainText(/3[\s\u00a0\u202f]100/);
  await expect(confirm).toBeDisabled();
  await page.getByLabel("Pickup agency").selectOption("16B");
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(page).toHaveURL(/\/checkout\/success/);
  await expect(page.getByText("Agence Sacré-Cœur [Guepex]", { exact: true })).toBeVisible();
  await expect(page.getByText("Amount to pay on delivery:")).toContainText(/3[\s\u00a0\u202f]100/);
  await expect(page.getByText("116 Didouche Mourad, Sacré Cœur, Alger, Alger Centre")).toBeVisible();
  const ref = new URL(page.url()).searchParams.get("ref");

  // Later directory updates must not change the customer's confirmed pickup location.
  assertLocalSupabase(env.supabaseUrl);
  const db = createClient(env.supabaseUrl, env.secretKey, { auth: { persistSession: false } });
  const { error: updateError } = await db.from("courier_desks").update({ address: "New street" }).eq("courier", "test").eq("desk_id", "16B");
  if (updateError) throw updateError;
  try {
    await page.goto(`/track?ref=${ref}`);
    await page.getByLabel("Phone used for the order").fill("0550000062");
    await page.getByRole("button", { name: "Track" }).click();
    await expect(page.getByText("116 Didouche Mourad, Sacré Cœur, Alger, Alger Centre")).toBeVisible();
    await signIn(page, users.admin);
    await page.goto(`/admin/orders?q=${ref}`);
    await page.getByRole("link", { name: ref! }).click();
    await expect(page.getByText("Agency ID: 16B")).toBeVisible();
    await expect(page.getByText("116 Didouche Mourad, Sacré Cœur, Alger, Alger Centre")).toBeVisible();
  } finally {
    const { error } = await db.from("courier_desks").update({ address: "116 Didouche Mourad, Sacré Cœur, Alger" }).eq("courier", "test").eq("desk_id", "16B");
    if (error) throw error;
  }
});

test("pickup agency selection is destination-specific and clears when the delivery method changes", async ({ page }) => {
  await fillCheckout(page, "0550000065");
  const deskRadio = page.getByRole("radio", { name: /Stop-desk/ });
  const confirm = page.getByRole("button", { name: "Confirm order" });
  await deskRadio.check();
  const agency = page.getByLabel("Pickup agency");
  await expect(agency.locator("option")).toHaveCount(3); // placeholder + two active local agencies
  await expect(agency.locator('option[value="16A"]')).toContainText("Ain Benian");
  await expect(agency.locator('option[value="16B"]')).toContainText("outside your commune");
  await agency.selectOption("16B");
  await expect(page.getByText("This pickup agency is outside your selected commune.")).toBeVisible();
  await page.getByRole("radio", { name: /Home delivery/ }).check();
  await expect(agency).toHaveCount(0);
  await expect(confirm).toBeEnabled();
  await deskRadio.check();
  await expect(agency).toHaveValue("");
  await expect(confirm).toBeDisabled();
  await agency.selectOption("16A");
  await page.getByLabel("Commune").selectOption("485");
  await expect(agency).toHaveValue("");
  await expect(confirm).toBeDisabled();
});

test("checkout rejects missing, mismatched, unavailable and stale pickup agencies", async ({ page }) => {
  await fillCheckout(page, "0550000066");
  await page.getByRole("radio", { name: /Stop-desk/ }).check();
  const agency = page.getByLabel("Pickup agency");
  const confirm = page.getByRole("button", { name: "Confirm order" });
  for (const attempt of [
    { patch: null, error: /Please choose a pickup agency/ },
    { patch: { courier: "yalidine" }, error: /Please choose a valid pickup agency/ },
    { patch: { id: "unknown" }, error: /Please choose a valid pickup agency/ },
    { patch: { id: "16C" }, error: /Please choose a valid pickup agency/ },
    { patch: { id: "1A" }, error: /Please choose a valid pickup agency/ },
    { patch: { address: "Changed address" }, error: /Please choose a valid pickup agency/ },
  ]) {
    await agency.selectOption("16A");
    let manipulated = false;
    await page.route("**/checkout", async (route) => {
      const body = route.request().postData();
      if (route.request().method() !== "POST" || !body?.includes('"quote"')) return route.continue();
      const args = JSON.parse(body);
      args[0].quote.desk = attempt.patch === null ? null : { ...args[0].quote.desk, ...attempt.patch };
      manipulated = true;
      await route.continue({ postData: JSON.stringify(args) });
    });
    await confirm.click();
    await expect(page.getByText(attempt.error).first()).toBeVisible();
    await expect.poll(() => manipulated).toBe(true);
    await expect(page).toHaveURL(/\/checkout$/);
    await page.unroute("**/checkout");
    await expect(agency).toHaveValue("");
    await expect(confirm).toBeDisabled();
  }

  assertLocalSupabase(env.supabaseUrl);
  const db = createClient(env.supabaseUrl, env.secretKey, { auth: { persistSession: false } });
  await agency.selectOption("16A");
  const { error: disableError } = await db.from("courier_desks").update({ is_active: false }).eq("courier", "test").eq("desk_id", "16A");
  if (disableError) throw disableError;
  try {
    await confirm.click();
    await expect(page.getByText(/Please choose a valid pickup agency/).first()).toBeVisible();
    await expect(page).toHaveURL(/\/checkout$/);
    await expect(agency.locator('option[value="16A"]')).toHaveCount(0);
    await expect(confirm).toBeDisabled();
    await agency.selectOption("16B");
    await confirm.click();
    await expect(page).toHaveURL(/\/checkout\/success/);
    await expect(page.getByText("Agence Sacré-Cœur [Guepex]", { exact: true })).toBeVisible();
  } finally {
    const { error } = await db.from("courier_desks").update({ is_active: true }).eq("courier", "test").eq("desk_id", "16A");
    if (error) throw error;
  }
});

test("a changed merchant fee requires the customer to review the new quote", async ({ page }) => {
  assertLocalSupabase(env.supabaseUrl);
  const db = createClient(env.supabaseUrl, env.secretKey, { auth: { persistSession: false } });
  await fillCheckout(page, "0550000063");
  const total = page.getByText("To pay on delivery").locator("..");
  await expect(total).toContainText(/3[\s\u00a0\u202f]200/);
  const { data: rate, error: readError } = await db.from("shipping_rates").select("home_cents").eq("wilaya_code", 16).single();
  if (readError) throw readError;
  try {
    const { error } = await db.from("shipping_rates").update({ home_cents: 55000 }).eq("wilaya_code", 16);
    if (error) throw error;
    await page.getByRole("button", { name: "Confirm order" }).click();
    await expect(page.getByText(/The delivery fee has changed/)).toBeVisible();
    await expect(page).toHaveURL(/\/checkout$/);
    await expect(total).toContainText(/3[\s\u00a0\u202f]350/);
    await page.getByRole("button", { name: "Confirm order" }).click();
    await expect(page).toHaveURL(/\/checkout\/success/);
    await expect(page.getByText("Amount to pay on delivery:")).toContainText(/3[\s\u00a0\u202f]350/);
  } finally {
    const { error } = await db.from("shipping_rates").update({ home_cents: rate.home_cents }).eq("wilaya_code", 16);
    if (error) throw error;
  }
});

test("checkout rejects a manipulated delivery fee, COD total or unavailable courier", async ({ page }) => {
  await fillCheckout(page, "0550000064");
  const total = page.getByText("To pay on delivery").locator("..");
  await expect(total).toContainText(/3[\s\u00a0\u202f]200/);

  const confirm = page.getByRole("button", { name: "Confirm order" });
  for (const attempt of [
    { field: "shippingCents", value: 0, error: /The delivery fee has changed/ },
    { field: "totalCents", value: 0, error: /Your bag price has changed/ },
    { field: "courier", value: "noest", error: /This delivery option is no longer available/ },
  ]) {
    let manipulated = false;
    await page.route("**/checkout", async (route) => {
      const body = route.request().postData();
      if (route.request().method() !== "POST" || !body?.includes('"quote"')) return route.continue();
      const args = JSON.parse(body);
      args[0].quote[attempt.field] = attempt.value;
      manipulated = true;
      await route.continue({ postData: JSON.stringify(args) });
    });
    await confirm.click();
    await expect(page.getByText(attempt.error)).toBeVisible();
    expect(manipulated).toBe(true);
    await expect(page).toHaveURL(/\/checkout$/);
    await page.unroute("**/checkout");
    await expect(total).toContainText(/3[\s\u00a0\u202f]200/);
  }
  await confirm.click();
  await expect(page).toHaveURL(/\/checkout\/success/);
});
