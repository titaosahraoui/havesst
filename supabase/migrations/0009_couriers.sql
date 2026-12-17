-- HOVEST: courier shipments (Yalidine, ZR Express, NOEST). Run after 0008.
-- Courier API keys are NOT stored here: they live in server environment variables.

alter table public.orders
  add column courier text check (courier in ('yalidine', 'zr', 'noest', 'test')),
  add column courier_tracking text check (char_length(courier_tracking) <= 80),
  -- Courier-side id when it differs from the tracking number (ZR's parcel UUID).
  add column courier_shipment_id text check (char_length(courier_shipment_id) <= 80),
  add column courier_label_url text check (char_length(courier_label_url) <= 1000),
  add column courier_status text check (char_length(courier_status) <= 200),
  add column courier_status_at timestamptz,
  add column courier_error text check (char_length(courier_error) <= 500),
  add column courier_sent_at timestamptz;

-- One parcel number belongs to one order.
create unique index orders_courier_tracking_key
  on public.orders (courier, courier_tracking) where courier_tracking is not null;
create index orders_courier_idx on public.orders (courier) where courier is not null;
