-- HOVEST: order tracking + WhatsApp contact. Run after 0006_fake_orders.sql.

-- ---------------------------------------------------------------------------
-- Store WhatsApp number (local "0XXXXXXXXX" form), shown on the storefront.
-- ---------------------------------------------------------------------------
alter table public.store_settings
  add column whatsapp_phone text check (whatsapp_phone ~ '^0([567][0-9]{8}|[2-4][0-9]{7})$');

-- ---------------------------------------------------------------------------
-- Fixed-window rate limiting for public lookups (order tracking).
-- Keys are hashed by the app (no raw IP addresses stored). Server only.
-- ---------------------------------------------------------------------------
create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits integer not null default 1
);
create index rate_limits_window_idx on public.rate_limits (window_start);
alter table public.rate_limits enable row level security; -- no policies: secret key only

-- Counts one hit for p_key. Returns true while the key is within p_max hits per p_window.
create or replace function public.hit_rate_limit(p_key text, p_max integer, p_window interval)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_hits integer;
begin
  -- Housekeeping: forget windows older than a day.
  delete from public.rate_limits where window_start < now() - interval '1 day';

  insert into public.rate_limits as r (key, window_start, hits)
  values (p_key, now(), 1)
  on conflict (key) do update
    set hits = case when r.window_start < now() - p_window then 1 else r.hits + 1 end,
        window_start = case when r.window_start < now() - p_window then now() else r.window_start end
  returning r.hits into v_hits;

  return v_hits <= p_max;
end $$;

revoke all on table public.rate_limits from public, anon, authenticated;
grant all on table public.rate_limits to service_role;
revoke all on function public.hit_rate_limit(text, integer, interval) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, integer, interval) to service_role;
