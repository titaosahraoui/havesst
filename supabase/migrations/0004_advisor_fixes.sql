-- HOVEST: fixes from the Supabase security/performance advisors. Run after 0003_admin.sql.

-- ---------------------------------------------------------------------------
-- 1. is_admin() moves out of the API. It is SECURITY DEFINER (it must read
--    profiles past RLS), and in "public" anyone could call it at
--    /rest/v1/rpc/is_admin. RLS policies still need anon/authenticated to be
--    able to EXECUTE it, so it goes to a schema the Data API does not expose.
--    Policies point at the function itself, not its name, so they follow it.
-- ---------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

alter function public.is_admin() set schema private;
revoke all on function private.is_admin() from public;
grant execute on function private.is_admin() to anon, authenticated, service_role;

-- PL/pgSQL bodies look the function up by name, so re-create the two callers.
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
  if v_current = 'cancelled' then raise exception 'ORDER_CANCELLED'; end if;

  if p_status = 'cancelled' then
    update public.product_variants v
       set stock = v.stock + i.quantity
      from public.order_items i
     where i.order_id = p_order_id
       and i.variant_id = v.id;
  end if;

  update public.orders set status = p_status where id = p_order_id;
end $$;

-- ---------------------------------------------------------------------------
-- Dashboard numbers in one round trip. Cancelled orders are excluded from revenue.
-- ---------------------------------------------------------------------------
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
                               where created_at >= v_since and status <> 'cancelled'), 0),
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
               coalesce(sum(o.total_cents) filter (where o.status <> 'cancelled'), 0) as revenue,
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
         where created_at >= v_since and status <> 'cancelled'
         group by wilaya_code, wilaya_name
         order by count(*) desc
         limit 5
      ) t
    )
  ) into v_result;

  return v_result;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Trigger helper: pin search_path.
-- ---------------------------------------------------------------------------
alter function public.set_updated_at() set search_path = '';

-- ---------------------------------------------------------------------------
-- 3. Supabase's own "auto-enable RLS" event trigger function (hosted projects
--    only). It runs as an event trigger and never needs to be called via the API.
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname = 'rls_auto_enable') then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 4. One permissive policy per role and action. The "admin write" policies were
--    FOR ALL, which overlapped the public SELECT policy. The read policies
--    already let admins see everything, so admin write is now insert/update/delete.
-- ---------------------------------------------------------------------------
drop policy "categories: admin write" on public.categories;
create policy "categories: admin insert" on public.categories
  for insert to authenticated with check ((select private.is_admin()));
create policy "categories: admin update" on public.categories
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "categories: admin delete" on public.categories
  for delete to authenticated using ((select private.is_admin()));

drop policy "products: admin write" on public.products;
create policy "products: admin insert" on public.products
  for insert to authenticated with check ((select private.is_admin()));
create policy "products: admin update" on public.products
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "products: admin delete" on public.products
  for delete to authenticated using ((select private.is_admin()));

drop policy "variants: admin write" on public.product_variants;
create policy "variants: admin insert" on public.product_variants
  for insert to authenticated with check ((select private.is_admin()));
create policy "variants: admin update" on public.product_variants
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "variants: admin delete" on public.product_variants
  for delete to authenticated using ((select private.is_admin()));

drop policy "images: admin write" on public.product_images;
create policy "images: admin insert" on public.product_images
  for insert to authenticated with check ((select private.is_admin()));
create policy "images: admin update" on public.product_images
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "images: admin delete" on public.product_images
  for delete to authenticated using ((select private.is_admin()));

drop policy "shipping_rates: admin write" on public.shipping_rates;
create policy "shipping_rates: admin insert" on public.shipping_rates
  for insert to authenticated with check ((select private.is_admin()));
create policy "shipping_rates: admin update" on public.shipping_rates
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "shipping_rates: admin delete" on public.shipping_rates
  for delete to authenticated using ((select private.is_admin()));
