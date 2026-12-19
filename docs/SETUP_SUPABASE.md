# Setting up Supabase and your admin account

This connects the site to a real database so the shop, checkout and admin work.
It takes about 15 minutes and costs nothing (Supabase free plan).

You will:

1. Create the Supabase project
2. Copy its keys into `.env.local`
3. Create the database (9 SQL files)
4. Create your admin login
5. Lock sign-ups
6. Sign in to the admin
7. (Optional) Turn on order emails with Resend

---

## 1. Create the Supabase project

1. Go to **supabase.com** and sign up (GitHub or email).
2. Click **New project**.
3. Fill in:
   - **Name:** `hovest`
   - **Database password:** click *Generate a password* and save it in your password manager.
     The site doesn't use it, but you'll need it if you ever connect to the database directly.
   - **Region:** pick a European one, the closest to Algeria (Paris or Frankfurt, for example).
     This keeps the site fast for your customers. You can't change it later.
   - If the form has a **Data API** option, leave it **on**. The site reads the database through it.
4. Click **Create new project** and wait 1–2 minutes until the dashboard is ready.

> The free plan allows 2 projects. A free project **pauses after 7 days without visits**.
> If that happens, open the project in the dashboard and click **Restore**. Your data is kept.

---

## 2. Copy the keys into `.env.local`

1. In the project, open **Project Settings → API Keys**. Use the
   **Publishable and secret API keys** tab, not the legacy one.
2. Open `hovest-web/.env.local` in your editor (it already exists, filled with placeholders) and set:

| Line in `.env.local` | Where to find it |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | The project URL, e.g. `https://abcdefgh.supabase.co`. It's in the **Connect** dialog (button at the top of the dashboard). |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The **publishable** key, starting `sb_publishable_` |
| `SUPABASE_SECRET_KEY` | The **secret** key, starting `sb_secret_`. Click to reveal, then copy. |

3. Save the file.

> **The secret key bypasses all security rules.** Never paste it into a chat, a screenshot,
> GitHub, or any variable starting with `NEXT_PUBLIC_`. `.env.local` is already ignored by git.
> If it ever leaks, delete it in **API Keys** and create a new one.

---

## 3. Create the database

You'll run 11 files, **in this order**, in the **SQL Editor** (left sidebar).
For each file:

1. Open it in your code editor, select all, copy.
2. In Supabase: **SQL Editor → New query**, paste, then click **Run**.
3. Wait for **Success. No rows returned** before moving to the next file.

| Order | File | What it does |
|---|---|---|
| 1 | `supabase/migrations/0001_init.sql` | Tables, security rules, the `product-images` photo bucket |
| 2 | `supabase/migrations/0002_algeria_cod.sql` | The 69 wilayas, delivery fees, cash-on-delivery checkout |
| 3 | `supabase/migrations/0003_admin.sql` | Order status changes, dashboard numbers, customer stats |
| 4 | `supabase/migrations/0004_advisor_fixes.sql` | Security hardening from the Supabase advisors |
| 5 | `supabase/migrations/0005_returned_status.sql` | "Returned" order status |
| 6 | `supabase/migrations/0006_fake_orders.sql` | Call log, risk flags, blocked phone numbers |
| 7 | `supabase/migrations/0007_tracking_whatsapp.sql` | Order tracking limits, WhatsApp number |
| 8 | `supabase/migrations/0008_staff_permissions.sql` | Admin vs staff rights |
| 9 | `supabase/migrations/0009_couriers.sql` | Courier shipments (Yalidine, ZR Express, NOEST) |
| 10 | `supabase/migrations/0010_product_size_guide.sql` | Optional verified product size guides |
| 11 | `supabase/migrations/0011_courier_delivery_offers.sql` | Courier coverage and checkout quotes |
| 12 | `supabase/migrations/0012_courier_pickup_desks.sql` | Verified pickup agencies and order snapshots |
| 13 | `supabase/seed.sql` | The demo catalogue: 3 categories, 6 products |

> **If a file shows an error, stop.** Don't run it again and don't run the next one.
> Copy the error message and send it to me. Re-running a file that half-worked
> gives errors like `type "app_role" already exists`, which hide the real problem.

**Check it worked.** In a new SQL query, run:

```sql
select
  (select count(*) from public.wilayas)  as wilayas,   -- expect 69
  (select count(*) from public.products) as products;  -- expect 6
```

---

## 4. Create your admin login

There are no customer accounts. Only you (and later, staff) sign in, at `/admin`.

1. Go to **Authentication → Users → Add user → Create new user**.
2. Fill in:
   - **Email address:** the email you'll sign in with
   - **User Password:** a strong password (save it in your password manager)
   - **Auto confirm user?** leave it **ticked**, so no confirmation email is needed
3. Click **Create user**.

Creating the login isn't enough: the site only lets someone in if they're also on the
admin list. In **SQL Editor → New query**, run this, with your email in place of the example:

```sql
insert into public.profiles (id, email, role)
select id, email, 'admin'
from auth.users
where email = 'you@example.com';
```

It should say **Success. 1 row affected**. *0 rows* means the email doesn't match the user
exactly; check it in **Authentication → Users**.

> **Admin vs staff.** `admin` can do everything. `staff` can manage orders, products and stock,
> but can't change Settings or delivery fees. To add a staff member later, repeat this step
> with their email and `'staff'` instead of `'admin'`.

---

## 5. Lock sign-ups

Otherwise anyone could create a login on your project. They still couldn't reach the admin,
but there's no reason to allow it.

1. Go to **Authentication → Sign In / Providers**.
2. Turn **off** *Allow new users to sign up*, then **Save**.

You can still add users yourself from **Authentication → Users**, as in step 4.

---

## 6. Sign in to the admin

1. Restart the dev server so it reads the new keys. In the terminal running it, press `Ctrl+C`, then:

   ```powershell
   pnpm dev
   ```

2. Open **http://localhost:3000/admin** and sign in with the email and password from step 4.
3. You should land on the **Dashboard**.

**First things to do in the admin:**

- **Settings → Delivery fees:** replace the placeholder fees with your courier's real prices.
  Untick any wilaya you don't deliver to.
- **Settings → Store:** add your customer service phone number.
- **Products:** check the 6 demo products. Change prices, stock and photos, or archive the
  ones you don't sell.
- **Shop test:** open http://localhost:3000, add something to the bag, and place a test order.
  It should appear in **Orders**, and the stock should go down.

---

## 7. (Optional) Turn on order emails with Resend

Orders are saved even without this. You just won't get an email for each new order.

1. Sign up at **resend.com** and create an API key (**API Keys → Create API key**, permission *Sending access*).
2. In `.env.local`:
   - `RESEND_API_KEY=` the key, starting `re_`
   - `ORDER_NOTIFICATION_EMAIL=` **the same email as your Resend account.** Until you verify your own
     domain in Resend, it only delivers to that address.
   - Leave `EMAIL_FROM` as it is.
3. Restart `pnpm dev` and place another test order. The order page in the admin shows
   **Email sent** or **Email failed**, with a button to resend it.

---

## Troubleshooting

| What you see | Likely cause and fix |
|---|---|
| Sign-in says **Invalid login credentials** | Wrong email or password, or the user isn't confirmed. Check **Authentication → Users**. If unsure, delete the user and redo step 4. |
| Sign-in works but says **This account is not an admin** | The `insert into public.profiles` query from step 4 wasn't run, or matched 0 rows. |
| The site loads but shows no products | `seed.sql` wasn't run, or the keys in `.env.local` belong to another project. Check the URL. |
| **Couldn't load the dashboard** | `0003_admin.sql` wasn't run. |
| **permission denied for table …** | A migration stopped partway. Send me the error. |
| Photo upload fails | Check you're signed in as admin or staff, and that **Storage** has a bucket named `product-images` (created by `0001_init.sql`). |
| Everything stopped working after a quiet week | The free project paused. Open it in the dashboard and click **Restore**. |
| Changes in `.env.local` have no effect | Restart `pnpm dev`. |

---

## When you deploy to Vercel

Add the same lines from `.env.local` to the Vercel project's **Environment Variables**, with
`NEXT_PUBLIC_SITE_URL` set to the Vercel address. Supabase needs no change for that. See the
[README](../README.md#deployment-vercel) for the rest.
