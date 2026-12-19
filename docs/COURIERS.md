# Couriers: Yalidine, ZR Express, NOEST

The admin can send a **confirmed** order to a courier from the order's page
(card **Courier**). The courier gets the customer, the address and the amount to
collect; the order stores the tracking number and moves to **Preparing**.

## 1. Connect a courier

API keys are secrets, so they are **not** typed into the admin. They go into the
server environment:

- On your computer: the file `.env.local`.
- On Vercel: **Project → Settings → Environment Variables**, then redeploy.

Only couriers with all their keys set appear in the admin. **Settings → Couriers**
shows which are connected (never the keys themselves).

| Courier | Variables | Where to find them |
|---|---|---|
| Yalidine | `YALIDINE_API_ID`, `YALIDINE_API_TOKEN`, `YALIDINE_FROM_WILAYA` | Yalidine dashboard → Développement / API. `YALIDINE_FROM_WILAYA` is the wilaya you ship from, spelled as Yalidine spells it (e.g. `Alger`). |
| ZR Express (new platform) | `ZR_API_KEY`, `ZR_TENANT_ID` | ZR portal → API / integrations: **Secret Key** and **Tenant ID**. |
| ZR Express (older accounts) | `ZR_TOKEN`, `ZR_KEY` | ZR (Procolis) → Paramètres → Info personnelles: **Token** and **Key**. Used only when the two above are empty. |
| NOEST | `NOEST_API_TOKEN`, `NOEST_USER_GUID` | NOEST merchant dashboard → API. |

## 2. Send an order

1. Call the customer and mark the order **Confirmed**.
2. In **Courier**, review the requested carrier, compare provider estimates and
   save another eligible assignment when needed. Home delivery keeps the agreed
   destination; a different pickup agency requires documented customer agreement.
3. Check the parcel weight. Orders placed before courier selection was introduced
   still use the original courier and commune form.
4. **Send**. The tracking number appears, the customer sees it on **Track my order**.

The courier collects the **order total, delivery included** (what the customer saw
at checkout). For Yalidine the parcel is sent as "free shipping", so Yalidine does
not add its own fee on top.

After sending: **Refresh status** asks the courier for the latest event,
**Courier label** opens the courier's printable label, **Cancel shipment** cancels
it at the courier (only before they pick it up). The order is freed to send again
only when cancellation is confirmed.

| | Yalidine | ZR new | ZR older | NOEST |
|---|---|---|---|---|
| Stop-desk picker | ✅ | ✅ | — (not needed) | ✅ |
| Label | ✅ | ✅ | print from ZR dashboard | ✅ (PDF) |
| Cancel through the API | ✅ (while "En préparation") | ✅ | cancel in ZR dashboard | ✅ |

NOEST needs two steps (create, then validate). If validation fails, the order is
created as a draft and the admin shows a warning: validate it in the NOEST dashboard.

If sending times out or the provider cannot confirm cancellation, the Courier
card shows **Reconciliation required** and prevents another send. Search the
provider portal by the order reference (or existing tracking number), contact
provider support if necessary, and record the verified outcome with its evidence.
An interrupted request remains locked for ten minutes before staff can record a
verified outcome. Only provider-confirmed absence or cancellation releases the
shipment. If a parcel was found, record its tracking number and provider parcel
ID to link it to the order.

## 3. Before relying on it

The courier APIs' official docs need a merchant login, so this integration was
written from open-source client libraries and **has not been run against a live
account yet**. Before your first real orders, for each courier you use:

1. Put its keys in `.env.local`, run the shop locally, place a test order, confirm it.
2. Send it, check the parcel in the courier's dashboard (name, phone, commune,
   amount), open the label, then **Cancel shipment**.
3. If anything is refused or wrong, send me the exact error shown in the admin.

## For developers

- Checkout shows a courier only when its credentials are configured and an active
  `courier_coverage` row matches the customer's wilaya and commune. Coverage is
  maintained by the owner in Supabase after verifying the carrier's service area.
  Use the commune IDs in `public/geo/communes/<wilaya>.json`. Enable each delivery
  mode with `home_available` or `desk_available`, then set `is_active` to true.
  The existing admin Delivery fees editor controls wilaya availability and default
  customer prices. Optional `home_cents` and `desk_cents` coverage values override
  those prices for an individual courier and destination. Blank wilaya fees disable
  the corresponding mode. Fees are in centimes.
- Migration `0011_courier_delivery_offers.sql` adds coverage and the requested
  courier to orders. Live coverage starts empty until verified and configured.
  The agreed delivery fee and COD total are stored on the order when checkout
  succeeds; the requested courier is kept separately from shipment assignment.
- Migration `0012_courier_pickup_desks.sql` adds the `courier_desks` directory.
  Before enabling a real pickup offer, verify agencies against the merchant's
  authenticated carrier directory. In Supabase, enter the provider's exact
  `desk_id`, `courier`, `wilaya_code`, `commune_id`, `commune_name`, `name` and
  `address`. Set `verified_at` to the verification time and `is_active` to true.
  Deactivate agencies when the carrier withdraws them. Keep these records and
  the verified `courier_coverage` rows current. Checkout offers active agencies
  in the destination wilaya, lists agencies in the customer's commune first,
  and identifies agencies in other communes. A desk-only offer disappears when
  it has no eligible agencies. Orders retain the exact selected agency details.
- The local Supabase reset loads `dev-courier-desks.sql` with a sample from the
  [Yalidine public agency directory](https://www.yalidine.com/nos-agences/) and
  deterministic fake courier desks derived from those entries. The Yalidine
  sample is inactive until verified through the merchant account. The same
  locations are selectable under the Test courier with `COURIER_TEST_MODE=true`
  on the local stack.
- Migration `0013_courier_assignments.sql` adds optional `home_provider_cost_cents`
  and `desk_provider_cost_cents` to `courier_coverage`. The owner can enter verified
  estimated provider tariffs in Supabase in centimes, independently of the customer
  prices. Unknown provider estimates appear as unavailable. The saved assignment
  records the selected carrier, agency, estimate and the staff member who made the
  change, including the customer's agreement to a changed agency.
- Code: `src/lib/couriers/` (one file per courier, same `Courier` interface),
  actions in `src/actions/admin/courier.ts`, label route `/admin/courier/label/[orderId]`.
- `COURIER_TEST_MODE=true` enables a fake "Test courier" against a local Supabase
  stack. The local seed provides home and/or stop-desk coverage in Ain Benian,
  Ain Taya, Alger Centre and Bab Ezzouar. Bab El Oued is intentionally inactive.
  The fake courier never calls the network and refuses a shipment to `Nowhere`.
