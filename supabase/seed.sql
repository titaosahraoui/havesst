-- HOVEST demo catalogue, built from the FW26/27 campaign assets.
-- PRICES AND STOCK ARE PLACEHOLDERS: edit them in the admin dashboard before launch.
-- Prices are in DZD centimes: 550000 = 5 500 DA.
-- Image paths starting with "/" point at files in /public/brand (see src/lib/images.ts);
-- real product photos uploaded from the admin go to the product-images bucket instead.

insert into public.categories (name, slug, sort_order) values
  ('Hoodies', 'hoodies', 1),
  ('T-Shirts', 't-shirts', 2),
  ('Caps', 'caps', 3)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- Products
-- ---------------------------------------------------------------------------
insert into public.products (category_id, name, slug, collection, description, details, price_cents, status, is_featured)
select c.id, v.name, v.slug, v.collection, v.description, v.details, v.price_cents, 'active', v.featured
from (values
  ('hoodies', 'Urban Legacy Hoodie', 'urban-legacy-hoodie', 'FW26/27',
   'The signature HOVEST hoodie. Heavyweight cotton, boxy oversized fit, "Urban Legacy" back print. Fifteen colourways.',
   array['100% Premium Cotton', '340 GSM', 'Boxy Oversized Fit', 'Unisex Design'], 550000, true),
  ('hoodies', 'Brand New Person Hoodie', 'brand-new-person-hoodie', 'FW26/27',
   'Pastel purple oversized hoodie with the "Feel like a brand new person" chest and back graphics.',
   array['100% Premium Cotton', 'Oversized Fit', 'Unisex Design'], 550000, true),
  ('t-shirts', 'Courage Tee', 'courage-tee', 'HovestCollection',
   'Premium heavyweight cotton tee with a relaxed oversized fit. "Courage is a Signature."',
   array['Premium Heavyweight Cotton', 'Relaxed Oversized Fit'], 280000, true),
  ('t-shirts', 'Energy Tee', 'energy-tee', 'HovestCollection',
   'Lime oversized tee with the "Energy: speaks first, words follow" graphic.',
   array['Premium Heavyweight Cotton', 'Relaxed Oversized Fit'], 280000, false),
  ('caps', 'Horizon Chaser Cap', 'horizon-chaser-cap', 'NewCapCollection',
   'Washed, distressed six-panel cap with embroidered "Horizon Chaser" script.',
   array['Washed Cotton Twill', 'Distressed Details', 'Adjustable Strap'], 220000, true),
  ('caps', 'Keep Climbing Cap', 'keep-climbing-cap', 'NewCapCollection',
   'Soft-structure cap with "Keep Climbing" embroidery. Designed for comfort with balanced colours.',
   array['Cotton Twill', 'Embroidered Logo', 'Adjustable Strap'], 200000, false)
) as v(category_slug, name, slug, collection, description, details, price_cents, featured)
join public.categories c on c.slug = v.category_slug
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- Urban Legacy colourways: one image each + S/M/L/XL variants
-- ---------------------------------------------------------------------------
with colourways(color_name, color_hex, photo, sort_order) as (values
  ('Forest Green',   '#0f5a46', 'z1i759tdvq5h', 1),
  ('Black',          '#151515', 'jrx25n6jvztf', 2),
  ('Off-White',      '#efe8da', 'a4lubpju691b', 3),
  ('Choco Brown',    '#5a3a2a', 'a9lurbuaddhf', 4),
  ('Dark Blue',      '#1b2540', 'fv4z1h1p4yu7', 5),
  ('Royal Blue',     '#1f3fa8', 'zg8a664tmqey', 6),
  ('Sky Blue',       '#8cc3ea', '9wegsjk9wgey', 7),
  ('Turquoise Blue', '#0f6f73', 'ty7x07mzsaow', 8),
  ('Laurel Green',   '#7f8f62', '79s7j2b1nlrw', 9),
  ('Cherry Red',     '#c4162a', 'nlifv0hm8vnd', 10),
  ('Orange',         '#e2662a', 'wzkivg0wdtw2', 11),
  ('Pastel Purple',  '#b7a3e6', 'v7wespm2upla', 12),
  ('Beige',          '#e3d6bf', 'te9r3l5xu6r7', 13),
  ('White',          '#f6f6f4', 'uzcjqnpbea2g', 14),
  ('Dark Gray',      '#3a3b3d', 'wyxkhnb6tgah', 15)
),
p as (select id from public.products where slug = 'urban-legacy-hoodie'),
imgs as (
  insert into public.product_images (product_id, color_name, storage_path, alt, sort_order)
  select p.id, cw.color_name, '/brand/photos/' || cw.photo || '.webp',
         'Urban Legacy hoodie in ' || cw.color_name, cw.sort_order
  from p, colourways cw
  returning 1
)
insert into public.product_variants (product_id, sku, color_name, color_hex, size, stock, sort_order)
select p.id,
       'HV-UL-' || upper(replace(cw.color_name, ' ', '')) || '-' || s.size,
       cw.color_name, cw.color_hex, s.size, 10, cw.sort_order * 10 + s.ord
from p, colourways cw,
     (values ('S', 1), ('M', 2), ('L', 3), ('XL', 4)) as s(size, ord)
on conflict (sku) do nothing;

-- ---------------------------------------------------------------------------
-- Other products: images + variants
-- ---------------------------------------------------------------------------
insert into public.product_images (product_id, color_name, storage_path, alt, sort_order)
select p.id, v.color_name, '/brand/photos/' || v.photo || '.webp', v.alt, v.sort_order
from (values
  ('brand-new-person-hoodie', 'Pastel Purple', 'r5sith59q6qr', 'Two people wearing the Brand New Person hoodie', 1),
  ('brand-new-person-hoodie', 'Pastel Purple', 'emd34vd0r5mm', 'Brand New Person hoodie graphics', 2),
  ('courage-tee', null, '394344445483', 'Courage tees in five colours', 1),
  ('courage-tee', null, '394344438396', 'Courage tee colour range', 2),
  ('energy-tee', 'Lime', 'b7nw094au0fm', 'Energy tee close-up', 1),
  ('energy-tee', 'Lime', 'dhs5800ar64t', 'Energy tee flat lay', 2),
  ('horizon-chaser-cap', 'Bone', '1nanvlms5x7x', 'Horizon Chaser cap in bone', 1),
  ('horizon-chaser-cap', 'Black', 'fz3fg9g8pqd2', 'Horizon Chaser cap in black', 2),
  ('horizon-chaser-cap', 'Bone', '09y1p6idtj6t', 'Horizon Chaser embroidery detail', 3),
  ('keep-climbing-cap', null, 'k4ddotddgxzh', 'Keep Climbing caps in eight colours', 1),
  ('keep-climbing-cap', null, 'covbfbbsu079', 'Stack of Keep Climbing caps', 2)
) as v(slug, color_name, photo, alt, sort_order)
join public.products p on p.slug = v.slug;

insert into public.product_variants (product_id, sku, color_name, color_hex, size, stock, sort_order)
select p.id, v.sku, v.color_name, v.color_hex, v.size, 10, v.sort_order
from (values
  ('brand-new-person-hoodie', 'HV-BNP-PURPLE-S',  'Pastel Purple', '#b7a3e6', 'S', 1),
  ('brand-new-person-hoodie', 'HV-BNP-PURPLE-M',  'Pastel Purple', '#b7a3e6', 'M', 2),
  ('brand-new-person-hoodie', 'HV-BNP-PURPLE-L',  'Pastel Purple', '#b7a3e6', 'L', 3),
  ('brand-new-person-hoodie', 'HV-BNP-PURPLE-XL', 'Pastel Purple', '#b7a3e6', 'XL', 4),
  ('courage-tee', 'HV-CRG-WHITE-M',   'White',      '#f4f2ec', 'M', 1),
  ('courage-tee', 'HV-CRG-NAVY-M',    'Navy',       '#1b2540', 'M', 2),
  ('courage-tee', 'HV-CRG-MAROON-M',  'Maroon',     '#6b1a2a', 'M', 3),
  ('courage-tee', 'HV-CRG-GREEN-M',   'Green',      '#1f5a3c', 'M', 4),
  ('courage-tee', 'HV-CRG-ROYAL-M',   'Royal Blue', '#1f3fa8', 'M', 5),
  ('energy-tee',  'HV-NRG-LIME-M',    'Lime',       '#c8f59e', 'M', 1),
  ('energy-tee',  'HV-NRG-LIME-L',    'Lime',       '#c8f59e', 'L', 2),
  ('horizon-chaser-cap', 'HV-HC-BONE',  'Bone',  '#e8e0cf', 'One size', 1),
  ('horizon-chaser-cap', 'HV-HC-BLACK', 'Black', '#151515', 'One size', 2),
  ('keep-climbing-cap',  'HV-KC-OLIVE', 'Olive', '#5a6040', 'One size', 1),
  ('keep-climbing-cap',  'HV-KC-PINK',  'Pink',  '#e9b8c4', 'One size', 2),
  ('keep-climbing-cap',  'HV-KC-NAVY',  'Navy',  '#1f3a6b', 'One size', 3)
) as v(slug, sku, color_name, color_hex, size, sort_order)
join public.products p on p.slug = v.slug
on conflict (sku) do nothing;

-- Local courier fixtures. These are only offered when the fake courier is enabled
-- against a local database; the live coverage table starts empty.
insert into public.courier_coverage (courier, wilaya_code, commune_id, home_available, desk_available, is_active)
values ('test', 16, 483, true, true, true),  -- Ain Benian
       ('test', 16, 484, true, false, true), -- Ain Taya (home only)
       ('test', 16, 485, false, true, true), -- Alger Centre (stop-desk only)
       ('test', 16, 486, true, true, false), -- Bab El Oued (inactive)
       ('test', 16, 487, true, true, true)   -- Bab Ezzouar
on conflict do nothing;
