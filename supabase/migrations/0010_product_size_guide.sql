-- Only merchant-supplied, verified sizing information should be published.
alter table public.products
  add column size_guide text check (char_length(size_guide) <= 4000);
