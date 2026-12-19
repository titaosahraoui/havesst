-- Provider-scoped pickup agencies. Live rows must be verified and explicitly
-- activated by the owner. A desk is eligible within the destination wilaya when
-- the carrier offers pickup coverage for the selected commune.
create table public.courier_desks (
  courier text not null check (courier in ('yalidine', 'zr', 'noest', 'test')),
  desk_id text not null check (length(trim(desk_id)) between 1 and 100),
  wilaya_code smallint not null references public.wilayas(code) on delete cascade,
  commune_id integer not null check (commune_id > 0),
  commune_name text not null check (length(trim(commune_name)) between 1 and 200),
  name text not null check (length(trim(name)) between 1 and 300),
  address text not null check (length(trim(address)) between 1 and 1000),
  is_active boolean not null default false,
  verified_at timestamptz,
  primary key (courier, desk_id),
  check (not is_active or courier = 'test' or verified_at is not null)
);

create index courier_desks_destination_idx on public.courier_desks(wilaya_code, courier) where is_active;

alter table public.courier_desks enable row level security;
grant all on public.courier_desks to service_role;
grant select, insert, update, delete on public.courier_desks to authenticated;
create policy "courier_desks: owner manage" on public.courier_desks
  for all to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));

-- A snapshot, deliberately independent of the mutable directory. Existing
-- orders without a desk remain readable.
alter table public.orders add column requested_desk jsonb
  check (requested_desk is null or (
    delivery_type = 'desk' and requested_courier = requested_desk->>'courier'
  ));

-- A stop-desk quote is available only when there is at least one eligible agency.
-- Both the storefront and place_order consume this same directory and quote.
drop function public.delivery_offers(smallint, integer, text[]);
create function public.delivery_offers(p_wilaya_code smallint, p_commune_id integer, p_couriers text[])
returns table (courier text, home_cents integer, desk_cents integer, desks jsonb)
language sql stable security invoker set search_path = ''
as $$
  select c.courier,
         case when c.home_available and r.home_cents is not null then coalesce(c.home_cents, r.home_cents) end,
         case when c.desk_available and r.desk_cents is not null and jsonb_array_length(d.desks) > 0
              then coalesce(c.desk_cents, r.desk_cents) end,
         case when c.desk_available and r.desk_cents is not null then d.desks else '[]'::jsonb end
  from public.courier_coverage c
  join public.shipping_rates r on r.wilaya_code = c.wilaya_code and r.is_active
  cross join lateral (
    select coalesce(jsonb_agg(jsonb_build_object(
      'courier', agency.courier, 'id', agency.desk_id,
      'name', agency.name, 'address', agency.address,
      'communeId', agency.commune_id, 'communeName', agency.commune_name
    ) order by (agency.commune_id = p_commune_id) desc, agency.name, agency.desk_id), '[]'::jsonb) as desks
    from public.courier_desks agency
    where agency.courier = c.courier and agency.wilaya_code = c.wilaya_code
      and agency.is_active and (agency.courier = 'test' or agency.verified_at is not null)
  ) d
  where c.wilaya_code = p_wilaya_code and c.commune_id = p_commune_id
    and c.is_active and c.courier = any(p_couriers)
    and ((c.home_available and r.home_cents is not null)
      or (c.desk_available and r.desk_cents is not null and jsonb_array_length(d.desks) > 0))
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
  v_desks jsonb;
  v_desk jsonb;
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

  select case v_delivery when 'home' then offer.home_cents else offer.desk_cents end,
         offer.desks into v_shipping, v_desks
    from public.delivery_offers(v_wilaya.code, (p_customer->>'commune_id')::integer, array[v_courier]) offer;
  if v_delivery = 'desk' then
    if coalesce(p_customer->'requested_desk'->>'id', '') = '' then
      raise exception 'DESK_REQUIRED';
    end if;
    select desk into v_desk
      from jsonb_array_elements(coalesce(v_desks, '[]'::jsonb)) desk
      where desk->>'id' = p_customer->'requested_desk'->>'id';
    if v_desk is null or v_desk is distinct from p_customer->'requested_desk' then
      raise exception 'DESK_UNAVAILABLE';
    end if;
  end if;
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
    currency, subtotal_cents, shipping_cents, total_cents, risk_flags, requested_courier, requested_desk
  ) values (
    v_customer_id, p_customer->>'name', lower(nullif(p_customer->>'email', '')), p_customer->>'phone',
    'cod', v_delivery, v_wilaya.code, v_wilaya.name_fr,
    (p_customer->>'commune_id')::integer, p_customer->>'commune_name',
    nullif(p_customer->>'address_line1', ''), nullif(p_customer->>'address_line2', ''), nullif(p_customer->>'notes', ''),
    v_currency, 0, v_shipping, 0, v_flags, v_courier, v_desk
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
