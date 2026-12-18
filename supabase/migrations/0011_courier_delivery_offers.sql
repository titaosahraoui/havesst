-- Customer-facing carrier coverage and checkout quotes. Existing shipping_rates
-- remain the merchant's default prices and wilaya-level delivery controls.
create table public.courier_coverage (
  courier text not null check (courier in ('yalidine', 'zr', 'noest', 'test')),
  wilaya_code smallint not null references public.wilayas (code) on delete cascade,
  commune_id integer not null check (commune_id > 0),
  home_available boolean not null default false,
  desk_available boolean not null default false,
  -- Optional customer price overrides for a carrier at this destination.
  home_cents integer check (home_cents >= 0),
  desk_cents integer check (desk_cents >= 0),
  is_active boolean not null default false,
  primary key (courier, wilaya_code, commune_id)
);

alter table public.courier_coverage enable row level security;
grant all on public.courier_coverage to service_role;
grant select, insert, update, delete on public.courier_coverage to authenticated;
create policy "courier_coverage: owner manage" on public.courier_coverage
  for all to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));

alter table public.orders
  add column requested_courier text check (requested_courier in ('yalidine', 'zr', 'noest', 'test'));

-- This single query defines available offers for both quotation and order creation.
-- The caller supplies only server-configured couriers. An inactive merchant wilaya
-- or a blank fee disables that mode even when the courier covers the destination.
create function public.delivery_offers(p_wilaya_code smallint, p_commune_id integer, p_couriers text[])
returns table (courier text, home_cents integer, desk_cents integer)
language sql stable security invoker set search_path = ''
as $$
  select c.courier,
         case when c.home_available and r.home_cents is not null then coalesce(c.home_cents, r.home_cents) end,
         case when c.desk_available and r.desk_cents is not null then coalesce(c.desk_cents, r.desk_cents) end
  from public.courier_coverage c
  join public.shipping_rates r on r.wilaya_code = c.wilaya_code and r.is_active
  where c.wilaya_code = p_wilaya_code and c.commune_id = p_commune_id
    and c.is_active and c.courier = any(p_couriers)
    and ((c.home_available and r.home_cents is not null) or (c.desk_available and r.desk_cents is not null))
  order by c.courier;
$$;
revoke all on function public.delivery_offers(smallint, integer, text[]) from public, anon, authenticated;
grant execute on function public.delivery_offers(smallint, integer, text[]) to service_role;

-- Reprice and validate the checkout quote within the same atomic stock/order write.
create or replace function public.place_order(p_customer jsonb, p_items jsonb)
returns table (new_order_id uuid, new_reference text, new_total_cents integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_currency char(3);
  v_wilaya public.wilayas;
  v_courier text := p_customer->>'requested_courier';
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

  select case v_delivery when 'home' then offer.home_cents else offer.desk_cents end
    into v_shipping
    from public.delivery_offers(v_wilaya.code, (p_customer->>'commune_id')::integer, array[v_courier]) offer;
  if v_shipping is null then raise exception 'DELIVERY_UNAVAILABLE'; end if;
  if v_shipping is distinct from (p_customer->>'quoted_shipping_cents')::integer then
    raise exception 'QUOTE_CHANGED';
  end if;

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
    currency, subtotal_cents, shipping_cents, total_cents, risk_flags, requested_courier
  ) values (
    v_customer_id, p_customer->>'name', lower(nullif(p_customer->>'email', '')), p_customer->>'phone',
    'cod', v_delivery, v_wilaya.code, v_wilaya.name_fr,
    (p_customer->>'commune_id')::integer, p_customer->>'commune_name',
    nullif(p_customer->>'address_line1', ''), nullif(p_customer->>'address_line2', ''), nullif(p_customer->>'notes', ''),
    v_currency, 0, v_shipping, 0, v_flags, v_courier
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

  if v_subtotal + v_shipping is distinct from (p_customer->>'quoted_total_cents')::integer then
    raise exception 'TOTAL_CHANGED';
  end if;

  update public.orders
     set subtotal_cents = v_subtotal,
         total_cents = v_subtotal + v_shipping
   where id = v_order_id;

  return query select v_order_id, v_reference, v_subtotal + v_shipping;
end $$;

revoke all on function public.place_order(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.place_order(jsonb, jsonb) to service_role;
