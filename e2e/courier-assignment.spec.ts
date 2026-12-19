import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { assertLocalSupabase, env, users } from "./env";
import { placeOrder, signIn } from "./helpers";

test("staff can assign a cheaper connected carrier without changing the agreed COD or requested carrier", async ({ page }) => {
  assertLocalSupabase(env.supabaseUrl);
  const db = createClient(env.supabaseUrl, env.secretKey, { auth: { persistSession: false } });
  const ref = await placeOrder(page, "0550000071");
  expect(ref).toBeTruthy();
  // Simulate a historic requested carrier that is no longer connected, without live provider calls.
  const { data: order, error } = await db.from("orders").update({ requested_courier: "yalidine" }).eq("reference", ref).select("id, commune_id").single();
  if (error) throw error;
  const cost = await db.from("courier_coverage").update({ home_provider_cost_cents: 20000 }).eq("courier", "test").eq("wilaya_code", 16).eq("commune_id", order.commune_id);
  if (cost.error) throw cost.error;
  try {
    await signIn(page, users.staff);
    await page.goto(`/admin/orders/${order.id}`);
    const codAmount = page.getByText("To collect (COD)", { exact: true }).locator("xpath=following-sibling::span");
    const total = await codAmount.innerText();
    await expect(page.getByText("Requested courier: Yalidine")).toBeVisible();
    await page.getByLabel("Assigned carrier").selectOption("test");
    await expect(page.getByText(/Estimated provider cost.*200/)).toBeVisible();
    await page.getByRole("button", { name: "Save assignment" }).click();
    await expect(page.getByText("Assigned courier: Test courier")).toBeVisible();
    await expect(codAmount).toHaveText(total);
    await expect(page.getByText("E2E test address, do not ship")).toBeVisible();
    await expect(page.getByText(/Yalidine → Test courier/)).toBeVisible();
    await expect(page.getByText(users.staff)).toBeVisible();
    await expect(page.getByRole("button", { name: "Send to Test courier" })).toHaveCount(0);
    await page.reload();
    await expect(page.getByText("Assigned courier: Test courier")).toBeVisible();
  } finally {
    await db.from("courier_coverage").update({ home_provider_cost_cents: null }).eq("courier", "test").eq("wilaya_code", 16).eq("commune_id", order.commune_id);
  }
});

test("a replacement pickup agency requires eligibility and recorded customer agreement", async ({ page }) => {
  await page.goto("/products/courage-tee");
  await page.getByRole("button", { name: "M", exact: true }).first().click();
  await page.getByRole("button", { name: "Add to bag" }).click();
  await expect(page.getByText("Added to your bag")).toBeVisible();
  await page.goto("/checkout");
  await page.getByLabel("Full name").fill("E2E Pickup Buyer");
  await page.getByLabel("Phone").fill("0550000072");
  await page.getByLabel("Wilaya").selectOption("16");
  await page.getByLabel("Commune").selectOption("483");
  await page.getByRole("radio", { name: /Stop-desk/ }).check();
  await page.getByLabel("Pickup agency").selectOption("16A");
  await page.getByRole("button", { name: "Confirm order" }).click();
  await expect(page).toHaveURL(/\/checkout\/success/);
  const ref = new URL(page.url()).searchParams.get("ref");
  await signIn(page, users.admin);
  await page.goto(`/admin/orders?q=${ref}`);
  await page.getByRole("link", { name: ref! }).click();
  const codAmount = page.getByText("To collect (COD)", { exact: true }).locator("xpath=following-sibling::span");
  const total = await codAmount.innerText();
  await page.getByLabel("Replacement pickup agency").selectOption("16B");
  const save = page.getByRole("button", { name: "Save assignment" });
  await expect(save).toBeDisabled();
  await page.getByLabel("Customer agreement to changed pickup location").fill("Customer confirmed agency 16B by phone");
  for (const attempt of [{ field: "deskId", value: "1A", error: /Choose a valid pickup agency/ }, { field: "agreement", value: "", error: /Record the customer's agreement/ }]) {
    let manipulated = false;
    await page.route("**/admin/orders/**", async (route) => {
      const body = route.request().postData();
      if (route.request().method() !== "POST" || !body?.includes('"agreement"')) return route.continue();
      const args = JSON.parse(body);
      args[1][attempt.field] = attempt.value;
      manipulated = true;
      await route.continue({ postData: JSON.stringify(args) });
    });
    await save.click();
    await expect(page.getByText(attempt.error)).toBeVisible();
    expect(manipulated).toBe(true);
    await page.unroute("**/admin/orders/**");
  }
  await save.click();
  await expect(page.getByText(/Assigned pickup agency: Agence Sacré-Cœur/)).toBeVisible();
  await expect(page.getByText("Agency ID: 16A")).toBeVisible();
  await expect(page.getByText("Customer agreement: Customer confirmed agency 16B by phone")).toBeVisible();
  await expect(codAmount).toHaveText(total);
  await page.getByRole("button", { name: /mark confirmed/i }).click();
  await page.getByRole("button", { name: "Send to Test courier" }).click();
  await expect(page.getByText(`TEST-${ref}`, { exact: true })).toBeVisible();
  await expect(save).toHaveCount(0);
});

test("anonymous and direct staff database requests cannot bypass assignment validation", async ({ page }) => {
  assertLocalSupabase(env.supabaseUrl);
  const ref = await placeOrder(page, "0550000073");
  const admin = createClient(env.supabaseUrl, env.secretKey, { auth: { persistSession: false } });
  const { data: order, error } = await admin.from("orders").select("id").eq("reference", ref).single();
  if (error) throw error;
  const client = createClient(env.supabaseUrl, env.publishableKey, { auth: { persistSession: false } });
  const args = { p_order_id: order.id, p_courier: "test", p_desk_id: null, p_agreement: "", p_actor: order.id, p_version: 0 };
  expect((await client.rpc("assign_order_courier", args)).error).not.toBeNull();
  const { error: loginError } = await client.auth.signInWithPassword({ email: users.staff, password: env.password });
  expect(loginError).toBeNull();
  expect((await client.rpc("assign_order_courier", args)).error).not.toBeNull();
  expect((await client.from("orders").update({ assigned_courier: "test" }).eq("id", order.id)).error?.message).toContain("ASSIGNMENT_PROTECTED");
});
