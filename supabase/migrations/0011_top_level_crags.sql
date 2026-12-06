-- Favorite crags are now just the three regions. Move existing picks from
-- sub-crags to their region's crag, then drop the sub-crags.
insert into public.crags (region, name) values
  ('Leavenworth', 'Leavenworth'),
  ('Moe''s Valley', 'Moe''s Valley'),
  ('Red Rock', 'Red Rock')
on conflict (region, name) do nothing;

insert into public.profile_crags (profile_id, crag_id)
select distinct pc.profile_id, top.id
from public.profile_crags pc
join public.crags sub on sub.id = pc.crag_id
join public.crags top on top.region = sub.region and top.name = top.region
where sub.name <> sub.region
on conflict do nothing;

delete from public.crags where name <> region;
