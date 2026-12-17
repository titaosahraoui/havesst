-- HOVEST: two roles with different rights. Run after 0007_tracking_whatsapp.sql.
--
--   admin  the owner: everything.
--   staff  day-to-day work: orders (status, calls, notes, blocking numbers),
--          customers, stock levels. Cannot change products, prices, photos,
--          categories, delivery fees, store settings or the team, cannot
--          unblock numbers and cannot delete orders.
--
-- private.is_admin() keeps meaning "is on the team" (admin or staff).
-- private.is_owner() is new and means role = 'admin'.

create or replace function private.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  );
$$;
revoke all on function private.is_owner() from public;
grant execute on function private.is_owner() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Catalogue: owner writes. Staff may only change stock on variants.
-- ---------------------------------------------------------------------------
alter policy "categories: admin insert" on public.categories with check ((select private.is_owner()));
alter policy "categories: admin update" on public.categories using ((select private.is_owner())) with check ((select private.is_owner()));
alter policy "categories: admin delete" on public.categories using ((select private.is_owner()));

alter policy "products: admin insert" on public.products with check ((select private.is_owner()));
alter policy "products: admin update" on public.products using ((select private.is_owner())) with check ((select private.is_owner()));
alter policy "products: admin delete" on public.products using ((select private.is_owner()));

alter policy "variants: admin insert" on public.product_variants with check ((select private.is_owner()));
alter policy "variants: admin delete" on public.product_variants using ((select private.is_owner()));
-- "variants: admin update" stays team-wide; this trigger limits staff to the stock column.
create or replace function private.variants_staff_stock_only()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null
     and not (select private.is_owner())
     and (to_jsonb(new) - 'stock' - 'updated_at') is distinct from (to_jsonb(old) - 'stock' - 'updated_at') then
    raise exception 'OWNER_ONLY' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger product_variants_staff_stock_only
  before update on public.product_variants
  for each row execute function private.variants_staff_stock_only();

alter policy "images: admin insert" on public.product_images with check ((select private.is_owner()));
alter policy "images: admin update" on public.product_images using ((select private.is_owner())) with check ((select private.is_owner()));
alter policy "images: admin delete" on public.product_images using ((select private.is_owner()));

alter policy "product-images: admin insert" on storage.objects with check (bucket_id = 'product-images' and (select private.is_owner()));
alter policy "product-images: admin update" on storage.objects using (bucket_id = 'product-images' and (select private.is_owner()));
alter policy "product-images: admin delete" on storage.objects using (bucket_id = 'product-images' and (select private.is_owner()));

alter policy "shipping_rates: admin insert" on public.shipping_rates with check ((select private.is_owner()));
alter policy "shipping_rates: admin update" on public.shipping_rates using ((select private.is_owner())) with check ((select private.is_owner()));
alter policy "shipping_rates: admin delete" on public.shipping_rates using ((select private.is_owner()));

-- ---------------------------------------------------------------------------
-- Settings: team reads, owner updates.
-- ---------------------------------------------------------------------------
drop policy "settings: admin" on public.store_settings;
create policy "settings: team read" on public.store_settings
  for select to authenticated using ((select private.is_admin()));
create policy "settings: owner update" on public.store_settings
  for update to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));

-- ---------------------------------------------------------------------------
-- Orders and customers: team reads and updates; only the owner deletes.
-- New orders come from place_order() (secret key), never from a session.
-- ---------------------------------------------------------------------------
drop policy "orders: admin" on public.orders;
create policy "orders: team read" on public.orders
  for select to authenticated using ((select private.is_admin()));
create policy "orders: team update" on public.orders
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "orders: owner delete" on public.orders
  for delete to authenticated using ((select private.is_owner()));

drop policy "order_items: admin" on public.order_items;
create policy "order_items: team read" on public.order_items
  for select to authenticated using ((select private.is_admin()));
create policy "order_items: owner delete" on public.order_items
  for delete to authenticated using ((select private.is_owner()));

drop policy "customers: admin" on public.customers;
create policy "customers: team read" on public.customers
  for select to authenticated using ((select private.is_admin()));
create policy "customers: team update" on public.customers
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "customers: owner delete" on public.customers
  for delete to authenticated using ((select private.is_owner()));

-- Staff can block a number; only the owner can unblock it.
alter policy "blocked_phones: team delete" on public.blocked_phones using ((select private.is_owner()));
alter policy "blocked_phones: team delete" on public.blocked_phones rename to "blocked_phones: owner delete";
