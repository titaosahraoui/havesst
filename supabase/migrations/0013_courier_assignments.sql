-- The merchant's estimated costs are independent of the customer's quote.
alter table public.courier_coverage
  add column home_provider_cost_cents integer check (home_provider_cost_cents >= 0),
  add column desk_provider_cost_cents integer check (desk_provider_cost_cents >= 0);

alter table public.orders
  add column assigned_courier text check (assigned_courier in ('yalidine', 'zr', 'noest', 'test')),
  add column assigned_desk jsonb,
  add column assigned_provider_cost_cents integer check (assigned_provider_cost_cents >= 0),
  add column assignment_version integer not null default 0;

create table public.courier_assignment_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  previous_courier text,
  previous_desk jsonb,
  assigned_courier text not null,
  assigned_desk jsonb,
  provider_cost_cents integer,
  customer_agreement text,
  actor_email text not null,
  created_at timestamptz not null default now()
);
alter table public.courier_assignment_history enable row level security;
grant select on public.courier_assignment_history to authenticated;
grant all on public.courier_assignment_history to service_role;
create policy "assignment_history: team read" on public.courier_assignment_history
  for select to authenticated using ((select private.is_admin()));

-- Prevent session clients from bypassing the validated assignment action.
create function private.protect_courier_assignment() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if current_user = 'authenticated' and (
    new.assigned_courier is distinct from old.assigned_courier or
    new.assigned_desk is distinct from old.assigned_desk or
    new.assigned_provider_cost_cents is distinct from old.assigned_provider_cost_cents or
    new.assignment_version is distinct from old.assignment_version or
    new.requested_courier is distinct from old.requested_courier or
    new.requested_desk is distinct from old.requested_desk or
    new.delivery_type is distinct from old.delivery_type or
    new.wilaya_code is distinct from old.wilaya_code or
    new.commune_id is distinct from old.commune_id or
    new.commune_name is distinct from old.commune_name or
    new.address_line1 is distinct from old.address_line1 or
    new.address_line2 is distinct from old.address_line2 or
    new.shipping_cents is distinct from old.shipping_cents or
    new.total_cents is distinct from old.total_cents
  ) then raise exception 'ASSIGNMENT_PROTECTED'; end if;
  return new;
end $$;
create trigger protect_courier_assignment before update on public.orders
  for each row execute function private.protect_courier_assignment();

-- Lock the order while validating the current offer and recording the actor.
create function public.assign_order_courier(p_order_id uuid, p_courier text, p_desk_id text,
  p_agreement text, p_actor uuid, p_version integer)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  o public.orders;
  offer record;
  new_desk jsonb;
  previous_desk jsonb;
  cost integer;
  actor_email text;
begin
  select email into actor_email from public.profiles where id = p_actor and role in ('admin', 'staff');
  if actor_email is null then raise exception 'NOT_AUTHORIZED'; end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if o.courier is not null or o.status not in ('pending', 'confirmed', 'processing') then raise exception 'ASSIGNMENT_LOCKED'; end if;
  if o.assignment_version <> p_version then raise exception 'ASSIGNMENT_CHANGED'; end if;
  select * into offer from public.delivery_offers(o.wilaya_code, o.commune_id, array[p_courier]);
  if not found or (o.delivery_type = 'home' and offer.home_cents is null) or
     (o.delivery_type = 'desk' and offer.desk_cents is null) then raise exception 'DELIVERY_UNAVAILABLE'; end if;
  previous_desk := coalesce(o.assigned_desk, o.requested_desk);
  if o.delivery_type = 'desk' then
    select desk into new_desk from jsonb_array_elements(offer.desks) desk where desk->>'id' = p_desk_id;
    if new_desk is null then raise exception 'DESK_UNAVAILABLE'; end if;
    if new_desk is distinct from previous_desk and coalesce(length(trim(p_agreement)), 0) = 0 then
      raise exception 'CUSTOMER_AGREEMENT_REQUIRED';
    end if;
  end if;
  select case o.delivery_type when 'home' then c.home_provider_cost_cents else c.desk_provider_cost_cents end into cost
    from public.courier_coverage c where c.courier = p_courier and c.wilaya_code = o.wilaya_code and c.commune_id = o.commune_id;
  update public.orders set assigned_courier = p_courier, assigned_desk = new_desk,
    assigned_provider_cost_cents = cost, assignment_version = assignment_version + 1 where id = o.id;
  insert into public.courier_assignment_history(order_id, previous_courier, previous_desk,
    assigned_courier, assigned_desk, provider_cost_cents, customer_agreement, actor_email)
    values (o.id, coalesce(o.assigned_courier, o.requested_courier), previous_desk,
      p_courier, new_desk, cost, nullif(trim(p_agreement), ''), actor_email);
end $$;
revoke all on function public.assign_order_courier(uuid, text, text, text, uuid, integer) from public, anon, authenticated;
grant execute on function public.assign_order_courier(uuid, text, text, text, uuid, integer) to service_role;
