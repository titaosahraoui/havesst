# HOVEST roadmap

Ordered by value for a cash-on-delivery (COD) shop in Algeria, and by what can be
built without outside accounts. Each phase ships on its own.

Legend: ✅ done · 🚧 in progress · ⏳ waiting on a decision or an account

---

## Phase 1: Fewer fake orders ✅

Fake and refused orders are the biggest cost of COD: the courier fee is paid for
nothing and stock is tied up.

- **Call log on each order.** Outcomes: answered, no answer, refused, wrong number,
  with an optional note. The latest outcome shows in the orders list.
- **Risk flags, set automatically when the order is placed:**
  - `duplicate`: same phone placed another order in the last 24 h.
  - `previous_refusal`: this phone refused a delivery or a confirmation call before.
  - `previous_cancel`: this phone has cancelled orders.
- **Blocked phone numbers.** One click on an order blocks its number. A blocked number
  can't place an order (the database refuses it, not just the website).
- **Returned** status for parcels refused at the door: stock goes back, no revenue counted,
  and the number is flagged `previous_refusal` on its next order.
- Database: migrations `0005_returned_status.sql` and `0006_fake_orders.sql`.

## Phase 2: Customer follow-up ✅

- **Track my order** page: order reference + phone number → status and timeline.
  No login. Rate-limited so it can't be used to guess orders.
- **WhatsApp button** on product, checkout-success and tracking pages and in the footer
  (store WhatsApp number set in admin Settings; hidden while empty).
- Limits: 10 lookups per visitor per 15 min, 8 per order number per hour.
- Database: migration `0007_tracking_whatsapp.sql`.

## Phase 3: Admin extras ✅

- **Export orders to CSV** (current filter and search), for the courier or accounting.
  Semicolon-separated with a UTF-8 BOM so Excel opens it with Arabic names intact.
- **Print delivery slips**: two per A4 page with the COD amount, address, phone and
  contents. "Print slips" on the orders list (confirmed orders by default, or the
  current status filter) and "Print slip" on each order.
- **Team page** (admin only): add people with a first password, change roles, remove access.
- **Two roles, enforced in the database** (migration `0008_staff_permissions.sql`):
  - admin: everything.
  - staff: orders (status, calls, notes, blocking numbers), customers, stock levels,
    CSV and slips. No products, prices, photos, categories, delivery fees, settings
    or team; can't unblock numbers or delete orders.

## Phase 4: Search and sharing ✅

- `sitemap.xml` (home, shop, categories, products with photos, tracking) and
  `robots.txt` (keeps `/admin`, `/cart`, `/checkout` out of search).
- Product structured data for Google rich results: photos, brand, price range in DZD,
  in stock or not. Store details (`OnlineStore`) on the home page.
- Titles, descriptions, canonical URLs and link previews (Open Graph) for products,
  categories and the shop. Bag and checkout are `noindex`.
- Product photo above the fold and the home hero poster are preloaded.
- Product and category edits refresh the sitemap and titles at once (`catalog` cache tag).
- **At launch:** set `NEXT_PUBLIC_SITE_URL` in Vercel to the real domain, or every
  sitemap and preview link points at localhost. Then submit the sitemap in Google
  Search Console.

## Phase 5: Automated checkout test ✅

- Playwright tests (`e2e/`, 9 tests): pages and titles load; COD checkout → success →
  tracking; wrong phone finds nothing; blocked number is refused; a repeat order is
  flagged Duplicate, logged as Answered, confirmed, exported to CSV and printed as a slip;
  signed-out visitors go to the login; staff can't open admin-only pages and the
  database refuses their price, product, settings and order-delete changes.
- `pnpm test:e2e` and GitHub Actions run them against a throwaway **local Supabase in
  Docker** built from the migrations, never the live shop. No second Supabase project
  or secrets needed.

## Phase 6: Anti-bot and ad tracking ⏳

- **Cloudflare Turnstile** on checkout. ⏳ Needs a free Cloudflare account (site key + secret key).
- **Ad pixels**: Meta (Facebook/Instagram) and TikTok, with a *purchase* event sent when an
  order is **confirmed by phone**, not when it's placed, so ads optimise for real buyers.
  ⏳ Needs the pixel IDs and which platforms you'll advertise on.

## Phase 7: Arabic and French ⏳

- Shop in French and Arabic (right-to-left layout for Arabic), language switcher,
  translated product names and descriptions in the admin.
- ⏳ Decide: French + Arabic only, or English too? Who writes the Arabic product texts?

## Phase 8: Courier integration ✅ (first version)

- ✅ Yalidine, ZR Express (new platform and legacy Procolis) and NOEST adapters: send a
  confirmed order from its admin page, pick the courier's stop-desk, store the tracking
  number, refresh the status, open the courier label, cancel the parcel.
- ✅ The customer tracking page shows the courier and tracking number; the CSV export too.
- ✅ Keys live in server environment variables only; see docs/COURIERS.md.
- ⏳ Not yet tested against a live courier account: the API contracts come from
  open-source clients. Test each courier with a real order before relying on it.
- Later: sync delivered / returned back into the order automatically (a cron job
  or the courier's webhooks), and use the couriers' fee lists instead of the manual table.
