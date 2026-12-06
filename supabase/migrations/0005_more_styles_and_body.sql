-- More styles, plus height and wingspan (cm) on the profile.
insert into public.styles (slug, label) values
  ('crimps', 'Crimps'), ('pinches', 'Pinches'), ('slopers', 'Slopers'),
  ('pockets', 'Pockets'), ('jugs', 'Jugs'), ('heel-hooks', 'Heel hooks'),
  ('toe-hooks', 'Toe hooks'), ('mantles', 'Mantles'), ('liebacks', 'Liebacks'),
  ('arete', 'Arêtes'), ('tension', 'Tension'), ('balance', 'Balance'),
  ('coordination', 'Coordination'), ('morpho', 'Morpho'), ('traverse', 'Traverses')
on conflict (slug) do nothing;

alter table public.profiles
  add column height_cm smallint check (height_cm between 100 and 250),
  add column wingspan_cm smallint check (wingspan_cm between 100 and 260);
