# HOVEST: storefront + admin

Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind v4 · shadcn/ui (Base UI) ·
Motion + GSAP + Lenis · Supabase (Postgres, Auth, Storage) · Zod · React Hook Form ·
Resend + React Email · pnpm.

See [docs/ART_DIRECTION.md](docs/ART_DIRECTION.md) for the visual system.

## First-time setup

Full step-by-step guide: [docs/SETUP_SUPABASE.md](docs/SETUP_SUPABASE.md).

1. **Supabase** (free): create a project at supabase.com.
   - SQL Editor → run `supabase/migrations/0001_init.sql`, then `0002_algeria_cod.sql`, then `0003_admin.sql`, then `0004_advisor_fixes.sql`, `0005_returned_status.sql`, `0006_fake_orders.sql`, `0007_tracking_whatsapp.sql`, `0008_staff_permissions.sql`, `0009_couriers.sql`, `0010_product_size_guide.sql`, then `supabase/seed.sql` (demo catalogue).
   - Set real delivery fees per wilaya in the `shipping_rates` table (the seeded ones are placeholders).
   - Authentication → Users → *Add user* (your admin email + password). Turn **off** public sign-ups
     (Authentication → Sign In / Providers) so nobody else can register.
   - SQL Editor: `insert into public.profiles (id, email, role) values ('<user id>', '<email>', 'admin');`
2. **Resend** (free): create an API key. Without a domain, Resend only delivers to the email address of
   your own Resend account. That's fine for order alerts to yourself.
3. `cp .env.example .env.local` and fill in the values.
4. `pnpm install` then `pnpm dev` → http://localhost:3000 (admin: /admin).

## Scripts

| | |
|---|---|
| `pnpm dev` | dev server |
| `pnpm build` | production build |
| `pnpm lint` / `pnpm typecheck` | checks |
| `pnpm email` | preview email templates on :3001 |
| `pnpm test:e2e` | end-to-end tests (needs Docker running), see below |

## End-to-end tests

`pnpm test:e2e` starts a throwaway Supabase in Docker, rebuilds it from
`supabase/migrations` + `seed.sql`, builds the shop against it into `.next-e2e`, and runs
the Playwright tests in `e2e/` (checkout, tracking, blocked numbers, admin flow, staff
permissions, sitemap). It never touches the real database: the run refuses any
non-local Supabase address, and emails are skipped (`EMAIL_DRY_RUN`).

- `pnpm test:e2e --skip-build` reuses the last test build.
- `npx supabase stop` shuts the local database down afterwards.
- GitHub Actions runs the same thing on every push to `main` and on pull requests
  (`.github/workflows/e2e.yml`). No secrets needed.

## Deployment (Vercel)

- **While building:** Vercel Hobby (free). Import the repo at vercel.com/new, add the same env vars as
  `.env.local` (set `NEXT_PUBLIC_SITE_URL` to the Vercel URL), deploy.
- **Before taking real orders:** upgrade the project to **Vercel Pro**. Hobby is non-commercial only.
- At launch, also: verify a sending domain in Resend (for customer emails), and consider Supabase Pro
  (free projects pause after a week of inactivity and have no backups).

## How an order flows

`checkout form` (cash on delivery, wilaya + commune, eligible courier and home or stop-desk quote) → `placeOrder` server action (Zod, commune checked against wilaya, courier configuration checked) → `place_order()` SQL function (validates coverage, delivery fee and COD total against current DB prices,
locks + decrements stock, snapshots name/price into `order_items`, one transaction) → response to customer →
**after** the response, `sendOrderNotification()` emails you via Resend and records `sent` / `failed` on the
order, so a failed email never loses an order and can be retried.

**Customer emails** (`emails/customer-order.tsx`, `sendCustomerEmail()`), only when the customer typed an
email at checkout (it's optional):
- "We received your order", right after checkout;
- "Your order is confirmed", when the team marks the order **Confirmed**.

They never block or fail an order. Replies go to the store's contact email (Settings).
**They need a verified sending domain in Resend**: until then Resend only delivers to your own Resend
account address, so customers won't receive them. Verify the domain, then set `EMAIL_FROM`, e.g.
`HOVEST <orders@yourdomain.com>`.

## Security rules

- `SUPABASE_SECRET_KEY` and `RESEND_API_KEY` are only read in `server-only` modules.
- Visitors can read **active** catalogue rows only (RLS). Orders/customers/settings: admins only.
- `proxy.ts` keeps signed-out users out of `/admin`; every admin page/action also calls `requireAdmin()`.

## Status

Done: project scaffold, brand tokens and fonts, Supabase schema/RLS/storage, homepage, shop grid,
product page, bag, COD checkout (69 wilayas / 1,541 communes), order email, admin (dashboard, orders,
products with variants and photo upload, inventory, categories, customers, settings and delivery fees).
Next: connect a real Supabase project and test every screen with data.
