-- Send history is always shown and used for matching, like every other part of
-- the profile, so the per-user toggle goes away.
alter table public.profiles drop column if exists share_history;

-- Favorite crags (pick-list, seeded by supabase/seed/crags.sql).
create table public.crags (
  id smallint generated always as identity primary key,
  region text not null,
  name text not null,
  unique (region, name)
);

create table public.profile_crags (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  crag_id smallint not null references public.crags (id) on delete cascade,
  primary key (profile_id, crag_id)
);

alter table public.crags enable row level security;
alter table public.profile_crags enable row level security;

create policy crags_read on public.crags for select to authenticated using (true);
create policy profile_crags_owner on public.profile_crags
  for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());
