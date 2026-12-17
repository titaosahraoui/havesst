-- HOVEST: initial schema
-- Run in Supabase Dashboard > SQL Editor (or `supabase db push` if you use the CLI).
--
-- Security model
--   * Visitors (anon) can only READ active catalogue data.
--   * Orders are never written by the browser. The Next.js server validates the
--     cart with Zod, then calls public.place_order() with the secret key.
--     place_order() re-reads prices from the database, checks stock, and writes
--     the order + item snapshots in ONE transaction.
--   * Admin/staff accounts are rows in public.profiles. Everything else is RLS.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.app_role as enum ('admin', 'staff');
create type public.product_status as enum ('draft', 'active', 'archived');
create type public.order_status as enum (
  'pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'
);
create type public.notification_status as enum ('pending', 'sent', 'failed');

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Profiles (admin + staff accounts only; there are no customer logins in v1)
-- Create the user in Authentication > Users, then:
--   insert into public.profiles (id, email, role) values ('<user uuid>', 'you@example.com', 'admin');
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  role public.app_role not null default 'staff',
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('admin', 'staff')
  );
$$;

-- ---------------------------------------------------------------------------
-- Store settings (single row)
-- ---------------------------------------------------------------------------
create table public.store_settings (
  id smallint primary key default 1 check (id = 1),
  store_name text not null default 'HOVEST',
  notification_email text,
  contact_email text,
  contact_phone text,
  currency char(3) not null default 'DZD',  -- Algerian dinar; amounts in centimes
  shipping_flat_cents integer not null default 0 check (shipping_flat_cents >= 0),
  updated_at timestamptz not null default now()
);
insert into public.store_settings (id) values (1);

-- ---------------------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories (id) on delete set null,
  name text not null,                          -- e.g. "Urban Legacy Hoodie"
  slug text not null unique,
  collection text,                             -- e.g. "FW26/27"
  description text,
  details text[] not null default '{}',        -- "100% Premium Cotton", "340 GSM", ...
  price_cents integer not null check (price_cents >= 0),
  compare_at_price_cents integer check (compare_at_price_cents >= 0),
  status public.product_status not null default 'draft',
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category_idx on public.products (category_id);
create index products_status_idx on public.products (status);
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

-- One row per colour x size. Stock lives here.
create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  sku text not null unique,
  color_name text,                             -- "Forest Green"
  color_hex text check (color_hex ~ '^#[0-9a-fA-F]{6}$'),
  size text,                                   -- "M", "L", "One size"
  price_cents integer check (price_cents >= 0),-- null = use product price
  stock integer not null default 0 check (stock >= 0),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index product_variants_product_idx on public.product_variants (product_id);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  color_name text,                             -- show this image for one colourway
  storage_path text not null,                  -- path inside the product-images bucket
  alt text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id);

-- ---------------------------------------------------------------------------
-- Customers & orders
-- ---------------------------------------------------------------------------
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  full_name text not null,
  phone text,
  created_at timestamptz not null default now()
);

create sequence public.order_reference_seq start 1001;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique
    default ('HV-' || lpad(nextval('public.order_reference_seq')::text, 6, '0')),
  customer_id uuid references public.customers (id) on delete set null,
  -- Contact + delivery snapshot (kept even if the customer row changes)
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  address_line1 text not null,
  address_line2 text,
  city text not null,
  region text,
  postal_code text,
  country text not null,
  notes text,
  status public.order_status not null default 'pending',
  currency char(3) not null,
  subtotal_cents integer not null check (subtotal_cents >= 0),
  shipping_cents integer not null default 0 check (shipping_cents >= 0),
  total_cents integer not null check (total_cents >= 0),
  -- Email notification bookkeeping: the order is saved first, the email can be retried.
  notification_status public.notification_status not null default 'pending',
  notification_error text,
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_status_idx on public.orders (status);
create index orders_created_idx on public.orders (created_at desc);
create index orders_customer_idx on public.orders (customer_id);
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

-- Price/name SNAPSHOT: changing a product later never rewrites past orders.
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  variant_id uuid references public.product_variants (id) on delete set null,
  product_name text not null,
  variant_label text,                          -- "Forest Green / L"
  sku text,
  unit_price_cents integer not null check (unit_price_cents >= 0),
  quantity integer not null check (quantity > 0),
  line_total_cents integer not null check (line_total_cents >= 0)
);
create index order_items_order_idx on public.order_items (order_id);

-- ---------------------------------------------------------------------------
-- place_order: atomic checkout. Only the server (secret key) may call it.
-- p_items: [{ "variant_id": "<uuid>", "quantity": 2 }, ...]
-- ---------------------------------------------------------------------------
create or replace function public.place_order(p_customer jsonb, p_items jsonb)
returns table (new_order_id uuid, new_reference text, new_total_cents integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_settings public.store_settings;
  v_customer_id uuid;
  v_order_id uuid;
  v_reference text;
  v_subtotal integer := 0;
  v_item jsonb;
  v_qty integer;
  v_row record;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_CART';
  end if;

  select * into v_settings from public.store_settings where id = 1;

  insert into public.customers (email, full_name, phone)
  values (lower(p_customer->>'email'), p_customer->>'name', p_customer->>'phone')
  on conflict (email) do update
    set full_name = excluded.full_name, phone = excluded.phone
  returning id into v_customer_id;

  insert into public.orders (
    customer_id, customer_name, customer_email, customer_phone,
    address_line1, address_line2, city, region, postal_code, country, notes,
    currency, subtotal_cents, shipping_cents, total_cents
  ) values (
    v_customer_id, p_customer->>'name', lower(p_customer->>'email'), p_customer->>'phone',
    p_customer->>'address_line1', p_customer->>'address_line2', p_customer->>'city',
    p_customer->>'region', p_customer->>'postal_code', p_customer->>'country', p_customer->>'notes',
    v_settings.currency, 0, v_settings.shipping_flat_cents, 0
  )
  returning id, reference into v_order_id, v_reference;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 20 then
      raise exception 'INVALID_QUANTITY';
    end if;

    -- Lock the variant row so two checkouts cannot oversell the last unit.
    select v.id, v.sku, v.color_name, v.size, v.stock,
           coalesce(v.price_cents, p.price_cents) as unit_price,
           p.id as product_id, p.name as product_name
      into v_row
      from public.product_variants v
      join public.products p on p.id = v.product_id
     where v.id = (v_item->>'variant_id')::uuid
       and v.is_active
       and p.status = 'active'
       for update of v;

    if not found then
      raise exception 'VARIANT_UNAVAILABLE:%', v_item->>'variant_id';
    end if;
    if v_row.stock < v_qty then
      raise exception 'OUT_OF_STOCK:%', v_row.sku;
    end if;

    update public.product_variants set stock = stock - v_qty where id = v_row.id;

    insert into public.order_items (
      order_id, product_id, variant_id, product_name, variant_label, sku,
      unit_price_cents, quantity, line_total_cents
    ) values (
      v_order_id, v_row.product_id, v_row.id, v_row.product_name,
      nullif(concat_ws(' / ', v_row.color_name, v_row.size), ''), v_row.sku,
      v_row.unit_price, v_qty, v_row.unit_price * v_qty
    );

    v_subtotal := v_subtotal + v_row.unit_price * v_qty;
  end loop;

  update public.orders
     set subtotal_cents = v_subtotal,
         total_cents = v_subtotal + shipping_cents
   where id = v_order_id;

  return query
    select v_order_id, v_reference, v_subtotal + v_settings.shipping_flat_cents;
end $$;

-- ---------------------------------------------------------------------------
-- Grants. Projects created after 30 May 2026 no longer auto-expose new tables
-- to the Data API, so access is granted explicitly. RLS still decides which ROWS.
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;

grant select on public.categories, public.products, public.product_variants, public.product_images
  to anon, authenticated;
grant insert, update, delete on public.categories, public.products, public.product_variants, public.product_images
  to authenticated;
grant select, insert, update, delete on public.orders, public.order_items, public.customers, public.store_settings
  to authenticated;
grant select on public.profiles to authenticated;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

revoke all on function public.place_order(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.place_order(jsonb, jsonb) to service_role;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.store_settings enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Profiles: read your own row; admins read all. Roles are changed in the SQL editor only.
create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));

-- Catalogue: public reads active items; admins do everything.
create policy "categories: public read" on public.categories
  for select to anon, authenticated using (true);
create policy "categories: admin write" on public.categories
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "products: public read active" on public.products
  for select to anon, authenticated using (status = 'active' or (select public.is_admin()));
create policy "products: admin write" on public.products
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "variants: public read" on public.product_variants
  for select to anon, authenticated using (
    exists (select 1 from public.products p where p.id = product_id and p.status = 'active')
    or (select public.is_admin())
  );
create policy "variants: admin write" on public.product_variants
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "images: public read" on public.product_images
  for select to anon, authenticated using (
    exists (select 1 from public.products p where p.id = product_id and p.status = 'active')
    or (select public.is_admin())
  );
create policy "images: admin write" on public.product_images
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Private business data: admins only. Orders are created via place_order().
create policy "settings: admin" on public.store_settings
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "customers: admin" on public.customers
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "orders: admin" on public.orders
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "order_items: admin" on public.order_items
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Storage: public bucket for product photos; only admins upload/replace/delete.
-- Free plan: 1 GB storage. Upload compressed WebP (~150-300 KB each).
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880,
        array['image/webp', 'image/jpeg', 'image/png', 'image/avif'])
on conflict (id) do nothing;

create policy "product-images: admin insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'product-images' and (select public.is_admin()));
create policy "product-images: admin update" on storage.objects
  for update to authenticated using (bucket_id = 'product-images' and (select public.is_admin()));
create policy "product-images: admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'product-images' and (select public.is_admin()));
