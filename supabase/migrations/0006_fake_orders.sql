-- HOVEST: fake-order protection. Run after 0005_returned_status.sql.
-- Call log per order, automatic risk flags at checkout, blocked phone numbers,
-- and "returned" orders treated like cancelled ones (stock back, no revenue).

-- ---------------------------------------------------------------------------
-- Call log
-- ---------------------------------------------------------------------------
create type public.call_outcome as enum ('answered', 'no_answer', 'refused', 'wrong_number');

create table public.order_calls (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  outcome public.call_outcome not null,
  note text check (char_length(note) <= 500),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index order_calls_order_idx on public.order_calls (order_id, created_at desc);

alter table public.orders
  add column risk_flags text[] not null default '{}',
  add column last_call_outcome public.call_outcome,
  add column call_count integer not null default 0;
create index orders_phone_idx on public.orders (customer_phone);

-- Keep the latest outcome and the number of calls on the order, for the orders list.
create or replace function public.order_calls_touch_order()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.orders
     set last_call_outcome = new.outcome,
         call_count = call_count + 1
   where id = new.order_id;
  return new;
end $$;

create trigger order_calls_touch_order after insert on public.order_calls
  for each row execute function public.order_calls_touch_order();

-- ---------------------------------------------------------------------------
-- Blocked phone numbers (local "0XXXXXXXXX" form, as the checkout stores them)
-- ---------------------------------------------------------------------------
create table public.blocked_phones (
  phone text primary key check (phone ~ '^0([567][0-9]{8}|[2-4][0-9]{7})$'),
  reason text check (char_length(reason) <= 300),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Grants + RLS: team only. place_order reads blocked_phones as its owner.
-- ---------------------------------------------------------------------------
grant select, insert on public.order_calls to authenticated;
grant select, insert, delete on public.blocked_phones to authenticated;
grant all on public.order_calls, public.blocked_phones to service_role;

alter table public.order_calls enable row level security;
alter table public.blocked_phones enable row level security;

create policy "order_calls: team read" on public.order_calls
  for select to authenticated using ((select private.is_admin()));
create policy "order_calls: team insert" on public.order_calls
  for insert to authenticated with check ((select private.is_admin()));

create policy "blocked_phones: team read" on public.blocked_phones
  for select to authenticated using ((select private.is_admin()));
create policy "blocked_phones: team insert" on public.blocked_phones
  for insert to authenticated with check ((select private.is_admin()));
create policy "blocked_phones: team delete" on public.blocked_phones
  for delete to authenticated using ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- place_order v3: refuses blocked numbers, stores risk flags.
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
  v_phone text := p_customer->>'phone';
  v_flags text[];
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

  -- Fake-order protection: blocked numbers can't order; risky ones are flagged for the team.
  if exists (select 1 from public.blocked_phones b where b.phone = v_phone) then
    raise exception 'PHONE_BLOCKED';
  end if;

  v_flags := array_remove(array[
    case when exists (select 1 from public.orders o
                       where o.customer_phone = v_phone
                         and o.status not in ('cancelled', 'returned')
                         and o.created_at > now() - interval '24 hours')
         then 'duplicate' end,
    case when exists (select 1 from public.orders o
                       where o.customer_phone = v_phone and o.status = 'returned')
           or exists (select 1 from public.order_calls c
                        join public.orders o on o.id = c.order_id
                       where o.customer_phone = v_phone and c.outcome = 'refused')
         then 'previous_refusal' end,
    case when exists (select 1 from public.orders o
                       where o.customer_phone = v_phone and o.status = 'cancelled')
         then 'previous_cancel' end
  ], null);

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
    currency, subtotal_cents, shipping_cents, total_cents, risk_flags
  ) values (
    v_customer_id, p_customer->>'name', lower(nullif(p_customer->>'email', '')), p_customer->>'phone',
    'cod', v_delivery, v_wilaya.code, v_wilaya.name_fr,
    (p_customer->>'commune_id')::integer, p_customer->>'commune_name',
    nullif(p_customer->>'address_line1', ''), nullif(p_customer->>'address_line2', ''), nullif(p_customer->>'notes', ''),
    v_currency, 0, v_shipping, 0, v_flags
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
-- Returned orders: stock goes back, they're closed, and they don't count as revenue.
-- ---------------------------------------------------------------------------
create or replace function public.set_order_status(p_order_id uuid, p_status public.order_status)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_current public.order_status;
begin
  if not private.is_admin() then raise exception 'NOT_AUTHORIZED'; end if;

  select status into v_current from public.orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_current = p_status then return; end if;
  -- Cancelled and returned orders are closed: their stock is already back.
  if v_current in ('cancelled', 'returned') then raise exception 'ORDER_CANCELLED'; end if;

  if p_status in ('cancelled', 'returned') then
    update public.product_variants v
       set stock = v.stock + i.quantity
      from public.order_items i
     where i.order_id = p_order_id
       and i.variant_id = v.id;
  end if;

  update public.orders set status = p_status where id = p_order_id;
end $$;

create or replace function public.admin_dashboard(p_days integer default 30)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_since timestamptz := date_trunc('day', now()) - make_interval(days => p_days - 1);
  v_result jsonb;
begin
  if not private.is_admin() then raise exception 'NOT_AUTHORIZED'; end if;

  select jsonb_build_object(
    'revenue_cents', coalesce((select sum(total_cents) from public.orders
                               where created_at >= v_since and status not in ('cancelled', 'returned')), 0),
    'orders', (select count(*) from public.orders where created_at >= v_since),
    'pending', (select count(*) from public.orders where status = 'pending'),
    'to_ship', (select count(*) from public.orders where status in ('confirmed', 'processing')),
    'failed_emails', (select count(*) from public.orders where notification_status = 'failed'),
    'low_stock', (select count(*) from public.product_variants v
                  join public.products p on p.id = v.product_id
                  where v.is_active and p.status = 'active' and v.stock <= 3),
    'active_products', (select count(*) from public.products where status = 'active'),
    'daily', (
      select coalesce(jsonb_agg(jsonb_build_object('day', d.day::date, 'revenue_cents', d.revenue, 'orders', d.orders) order by d.day), '[]'::jsonb)
      from (
        select gs.day,
               coalesce(sum(o.total_cents) filter (where o.status not in ('cancelled', 'returned')), 0) as revenue,
               count(o.id) as orders
          from generate_series(v_since, date_trunc('day', now()), interval '1 day') as gs(day)
          left join public.orders o
            on o.created_at >= gs.day and o.created_at < gs.day + interval '1 day'
         group by gs.day
      ) d
    ),
    'top_wilayas', (
      select coalesce(jsonb_agg(t), '[]'::jsonb) from (
        select wilaya_code, wilaya_name, count(*) as orders
          from public.orders
         where created_at >= v_since and status not in ('cancelled', 'returned')
         group by wilaya_code, wilaya_name
         order by count(*) desc
         limit 5
      ) t
    )
  ) into v_result;

  return v_result;
end $$;

create or replace view public.customer_stats
with (security_invoker = true) as
select c.id, c.full_name, c.phone, c.email, c.wilaya_code, w.name_fr as wilaya_name, c.created_at,
       count(o.id) filter (where o.status not in ('cancelled', 'returned')) as orders_count,
       coalesce(sum(o.total_cents) filter (where o.status not in ('cancelled', 'returned')), 0) as total_spent_cents,
       max(o.created_at) as last_order_at
  from public.customers c
  left join public.wilayas w on w.code = c.wilaya_code
  left join public.orders o on o.customer_id = c.id
 group by c.id, w.name_fr;
