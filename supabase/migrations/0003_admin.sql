-- HOVEST: admin helpers. Run after 0002_algeria_cod.sql.
-- These run as the signed-in admin (security invoker) so Row Level Security still applies,
-- and each one double-checks is_admin().

-- ---------------------------------------------------------------------------
-- Order status changes. Cancelling puts the items back in stock, in the same
-- transaction. A cancelled order is final (place a new order instead).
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
  if not public.is_admin() then raise exception 'NOT_AUTHORIZED'; end if;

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
  if not public.is_admin() then raise exception 'NOT_AUTHORIZED'; end if;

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
-- Customers with order history totals (respects RLS of the caller).
-- ---------------------------------------------------------------------------
create or replace view public.customer_stats
with (security_invoker = true) as
select c.id, c.full_name, c.phone, c.email, c.wilaya_code, w.name_fr as wilaya_name, c.created_at,
       count(o.id) filter (where o.status <> 'cancelled') as orders_count,
       coalesce(sum(o.total_cents) filter (where o.status <> 'cancelled'), 0) as total_spent_cents,
       max(o.created_at) as last_order_at
  from public.customers c
  left join public.wilayas w on w.code = c.wilaya_code
  left join public.orders o on o.customer_id = c.id
 group by c.id, w.name_fr;

grant select on public.customer_stats to authenticated;

revoke all on function public.set_order_status(uuid, public.order_status) from public, anon;
grant execute on function public.set_order_status(uuid, public.order_status) to authenticated;
revoke all on function public.admin_dashboard(integer) from public, anon;
grant execute on function public.admin_dashboard(integer) to authenticated;

-- Private note for the team ("called twice, no answer", courier tracking number...)
alter table public.orders add column admin_note text;
