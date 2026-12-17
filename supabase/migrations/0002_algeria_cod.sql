-- HOVEST: Algeria checkout. Cash on delivery (COD), wilaya + commune addresses,
-- delivery fees per wilaya for home delivery and stop-desk pickup.
-- Run after 0001_init.sql.

create type public.delivery_type as enum ('home', 'desk');
create type public.payment_method as enum ('cod');

-- ---------------------------------------------------------------------------
-- 69 wilayas (Law 26-06, JO n° 25 of 5 April 2026). Source: geoalgeria (MIT).
-- ---------------------------------------------------------------------------
create table public.wilayas (
  code smallint primary key,
  name_fr text not null,
  name_ar text not null
);

insert into public.wilayas (code, name_fr, name_ar) values
  (1, 'Adrar', 'أدرار'),
  (2, 'Chlef', 'الشلف'),
  (3, 'Laghouat', 'الأغواط'),
  (4, 'Oum El Bouaghi', 'أم البواقي'),
  (5, 'Batna', 'باتنة'),
  (6, 'Béjaïa', 'بجاية'),
  (7, 'Biskra', 'بسكرة'),
  (8, 'Béchar', 'بشار'),
  (9, 'Blida', 'البليدة'),
  (10, 'Bouira', 'البويرة'),
  (11, 'Tamanrasset', 'تمنراست'),
  (12, 'Tébessa', 'تبسة'),
  (13, 'Tlemcen', 'تلمسان'),
  (14, 'Tiaret', 'تيارت'),
  (15, 'Tizi Ouzou', 'تيزي وزو'),
  (16, 'Alger', 'الجزائر'),
  (17, 'Djelfa', 'الجلفة'),
  (18, 'Jijel', 'جيجل'),
  (19, 'Sétif', 'سطيف'),
  (20, 'Saïda', 'سعيدة'),
  (21, 'Skikda', 'سكيكدة'),
  (22, 'Sidi Bel Abbès', 'سيدي بلعباس'),
  (23, 'Annaba', 'عنابة'),
  (24, 'Guelma', 'قالمة'),
  (25, 'Constantine', 'قسنطينة'),
  (26, 'Médéa', 'المدية'),
  (27, 'Mostaganem', 'مستغانم'),
  (28, 'M''Sila', 'المسيلة'),
  (29, 'Mascara', 'معسكر'),
  (30, 'Ouargla', 'ورقلة'),
  (31, 'Oran', 'وهران'),
  (32, 'El Bayadh', 'البيض'),
  (33, 'Illizi', 'إليزي'),
  (34, 'Bordj Bou Arreridj', 'برج بوعريريج'),
  (35, 'Boumerdès', 'بومرداس'),
  (36, 'El Tarf', 'الطارف'),
  (37, 'Tindouf', 'تندوف'),
  (38, 'Tissemsilt', 'تيسمسيلت'),
  (39, 'El Oued', 'الوادي'),
  (40, 'Khenchela', 'خنشلة'),
  (41, 'Souk Ahras', 'سوق أهراس'),
  (42, 'Tipaza', 'تيبازة'),
  (43, 'Mila', 'ميلة'),
  (44, 'Aïn Defla', 'عين الدفلى'),
  (45, 'Naâma', 'النعامة'),
  (46, 'Aïn Témouchent', 'عين تموشنت'),
  (47, 'Ghardaïa', 'غرداية'),
  (48, 'Relizane', 'غليزان'),
  (49, 'Timimoun', 'تيميمون'),
  (50, 'Bordj Badji Mokhtar', 'برج باجي مختار'),
  (51, 'Ouled Djellal', 'أولاد جلال'),
  (52, 'Béni Abbès', 'بني عباس'),
  (53, 'In Salah', 'إن صالح'),
  (54, 'In Guezzam', 'عين قزام'),
  (55, 'Touggourt', 'توقرت'),
  (56, 'Djanet', 'جانت'),
  (57, 'El M''Ghair', 'المغير'),
  (58, 'El Meniaa', 'المنيعة'),
  (59, 'Aflou', 'آفلو'),
  (60, 'Barika', 'بريكة'),
  (61, 'El Kantara', 'القنطرة'),
  (62, 'Bir El Ater', 'بئر العاتر'),
  (63, 'El Aricha', 'العريشة'),
  (64, 'Ksar Chellala', 'قصر الشلالة'),
  (65, 'Aïn Ouessara', 'عين وسارة'),
  (66, 'Messaad', 'مسعد'),
  (67, 'Ksar El Boukhari', 'قصر البخاري'),
  (68, 'Bou Saâda', 'بوسعادة'),
  (69, 'El Abiodh Sidi Cheikh', 'الأبيض سيدي الشيخ');

-- ---------------------------------------------------------------------------
-- Delivery fees, in centimes (70000 = 700 DA). NULL = that option is not offered.
-- PLACEHOLDER VALUES: replace them with your courier's real prices
-- (Yalidine, ZR Express, Maystro...) from the admin dashboard.
-- ---------------------------------------------------------------------------
create table public.shipping_rates (
  wilaya_code smallint primary key references public.wilayas (code) on delete cascade,
  home_cents integer check (home_cents >= 0),
  desk_cents integer check (desk_cents >= 0),
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);
create trigger shipping_rates_updated_at before update on public.shipping_rates
  for each row execute function public.set_updated_at();

insert into public.shipping_rates (wilaya_code, home_cents, desk_cents)
select code,
       case when code = 16 then 40000 when code in (1,8,11,33,37,49,50,52,53,54,56,58) then 120000 else 70000 end,
       case when code = 16 then 30000 when code in (1,8,11,33,37,49,50,52,53,54,56,58) then 80000 else 45000 end
from public.wilayas;

alter table public.store_settings drop column shipping_flat_cents;

-- ---------------------------------------------------------------------------
-- Customers: phone is the identity for COD; email is optional.
-- ---------------------------------------------------------------------------
alter table public.customers alter column email drop not null;
alter table public.customers drop constraint customers_email_key;
alter table public.customers alter column phone set not null;
alter table public.customers add constraint customers_phone_key unique (phone);
alter table public.customers add column wilaya_code smallint references public.wilayas (code);

-- ---------------------------------------------------------------------------
-- Orders: COD + wilaya/commune address
-- ---------------------------------------------------------------------------
alter table public.orders
  drop column city,
  drop column region,
  drop column postal_code,
  alter column customer_email drop not null,
  alter column address_line1 drop not null,
  alter column country set default 'Algeria',
  add column payment_method public.payment_method not null default 'cod',
  add column delivery_type public.delivery_type not null default 'home',
  add column wilaya_code smallint not null references public.wilayas (code),
  add column wilaya_name text not null,
  add column commune_id integer not null,
  add column commune_name text not null;
create index orders_wilaya_idx on public.orders (wilaya_code);

-- ---------------------------------------------------------------------------
-- place_order v2
-- p_customer: { name, phone, email?, wilaya_code, commune_id, commune_name,
--               delivery_type: "home"|"desk", address_line1?, address_line2?, notes? }
-- The server checks that commune_id belongs to wilaya_code before calling.
-- ---------------------------------------------------------------------------
create or replace function public.place_order(p_customer jsonb, p_items jsonb)
returns table (new_order_id uuid, new_reference text, new_total_cents integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_currency char(3);
  v_wilaya public.wilayas;
  v_rate public.shipping_rates;
  v_delivery public.delivery_type := (p_customer->>'delivery_type')::public.delivery_type;
  v_shipping integer;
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

  select currency into v_currency from public.store_settings where id = 1;

  select * into v_wilaya from public.wilayas where code = (p_customer->>'wilaya_code')::smallint;
  if not found then raise exception 'INVALID_WILAYA'; end if;

  select * into v_rate from public.shipping_rates where wilaya_code = v_wilaya.code and is_active;
  v_shipping := case v_delivery when 'home' then v_rate.home_cents else v_rate.desk_cents end;
  if v_shipping is null then raise exception 'DELIVERY_UNAVAILABLE'; end if;

  if v_delivery = 'home' and coalesce(trim(p_customer->>'address_line1'), '') = '' then
    raise exception 'ADDRESS_REQUIRED';
  end if;

  insert into public.customers (phone, full_name, email, wilaya_code)
  values (p_customer->>'phone', p_customer->>'name', lower(nullif(p_customer->>'email', '')), v_wilaya.code)
  on conflict (phone) do update
    set full_name = excluded.full_name,
        email = coalesce(excluded.email, public.customers.email),
        wilaya_code = excluded.wilaya_code
  returning id into v_customer_id;

  insert into public.orders (
    customer_id, customer_name, customer_email, customer_phone,
    payment_method, delivery_type, wilaya_code, wilaya_name, commune_id, commune_name,
    address_line1, address_line2, notes,
    currency, subtotal_cents, shipping_cents, total_cents
  ) values (
    v_customer_id, p_customer->>'name', lower(nullif(p_customer->>'email', '')), p_customer->>'phone',
    'cod', v_delivery, v_wilaya.code, v_wilaya.name_fr,
    (p_customer->>'commune_id')::integer, p_customer->>'commune_name',
    nullif(p_customer->>'address_line1', ''), nullif(p_customer->>'address_line2', ''), nullif(p_customer->>'notes', ''),
    v_currency, 0, v_shipping, 0
  )
  returning id, reference into v_order_id, v_reference;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 20 then
      raise exception 'INVALID_QUANTITY';
    end if;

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
         total_cents = v_subtotal + v_shipping
   where id = v_order_id;

  return query select v_order_id, v_reference, v_subtotal + v_shipping;
end $$;

revoke all on function public.place_order(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.place_order(jsonb, jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- Grants + RLS for the new tables: everyone reads, admins edit rates.
-- ---------------------------------------------------------------------------
grant select on public.wilayas, public.shipping_rates to anon, authenticated;
grant insert, update, delete on public.shipping_rates to authenticated;
grant all on public.wilayas, public.shipping_rates to service_role;

alter table public.wilayas enable row level security;
alter table public.shipping_rates enable row level security;

create policy "wilayas: public read" on public.wilayas
  for select to anon, authenticated using (true);
create policy "shipping_rates: public read" on public.shipping_rates
  for select to anon, authenticated using (true);
create policy "shipping_rates: admin write" on public.shipping_rates
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
