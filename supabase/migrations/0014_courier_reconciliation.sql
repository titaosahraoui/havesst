alter table public.orders
  add column courier_reconciliation text check (courier_reconciliation in ('creating', 'create_uncertain', 'cancelling', 'cancel_uncertain')),
  add column courier_operation_at timestamptz,
  add column courier_reconciliation_note text check (char_length(courier_reconciliation_note) <= 500);

-- Old interrupted sends also require reconciliation.
update public.orders set courier_reconciliation = 'create_uncertain'
where courier is not null and courier_tracking is null;
