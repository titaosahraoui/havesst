-- Local-only directory sample from https://www.yalidine.com/nos-agences/.
-- Public directory entries require merchant verification before activation.
insert into public.courier_desks (courier, desk_id, wilaya_code, commune_id, commune_name, name, address)
values
  ('yalidine', '164401', 16, 483, 'Ain Benian', 'Agence de Aïn Benian [Guepex]', '19 Route Al-Jamilah, Division Kargon, Aïn Benian, Alger'),
  ('yalidine', '160101', 16, 485, 'Alger Centre', 'Agence Sacré-Cœur [Guepex]', '116 Didouche Mourad, Sacré Cœur, Alger'),
  ('yalidine', '162102', 16, 487, 'Bab Ezzouar', 'Agence Bab Ezzouar [Yalidine]', 'EPLF - Bab Ezzouar, Alger')
on conflict do nothing;

-- Simulate these public agencies through the fake courier, with fixture IDs
-- scoped to 'test'. Include an inactive agency and an out-of-wilaya fixture.
insert into public.courier_desks (courier, desk_id, wilaya_code, commune_id, commune_name, name, address, is_active)
select 'test', fixture.id, d.wilaya_code, d.commune_id, d.commune_name, d.name, d.address, fixture.active
from (values ('164401', '16A', true), ('160101', '16B', true), ('162102', '16C', false)) fixture(provider_id, id, active)
join public.courier_desks d on d.courier = 'yalidine' and d.desk_id = fixture.provider_id
on conflict do nothing;

insert into public.courier_desks (courier, desk_id, wilaya_code, commune_id, commune_name, name, address, is_active)
values ('test', '1A', 1, 1, 'Adrar', 'Test desk 1A', 'Test Adrar street', true)
on conflict do nothing;
