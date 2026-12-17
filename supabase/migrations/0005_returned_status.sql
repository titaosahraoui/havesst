-- HOVEST: "returned" order status (refused at the door / sent back by the courier).
-- On its own because a new enum value can't be used in the transaction that adds it.
alter type public.order_status add value if not exists 'returned' after 'delivered';
