-- Profile setup: predefined styles, plus the catalog/wishlist/send-history
-- tables the profile form writes to. The problems catalog is filled by the
-- OpenBeta import (README milestone 3); until then it is empty.

create table public.styles (
  id smallint generated always as identity primary key,
  slug text not null unique,
  label text not null
);

insert into public.styles (slug, label) values
  ('slab', 'Slab'), ('overhang', 'Overhang'), ('roof', 'Roof'),
  ('crack', 'Crack'), ('compression', 'Compression'), ('dyno', 'Dyno'),
  ('highball', 'Highball'), ('technical', 'Technical'), ('powerful', 'Powerful');

create table public.profile_styles (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  style_id smallint not null references public.styles (id) on delete cascade,
  primary key (profile_id, style_id)
);

create table public.problems (
  id bigint generated always as identity primary key,
  mp_id text not null unique,
  mp_url text not null,
  name text not null,
  grade_label text not null,
  grade_value numeric(3,1) not null,
  area_name text,
  source text not null default 'openbeta',
  synced_at timestamptz not null default now()
);
create index problems_name_idx on public.problems (lower(name));

create table public.wishlist_items (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  problem_id bigint not null references public.problems (id) on delete cascade,
  note text,
  added_at timestamptz not null default now(),
  unique (user_id, problem_id)
);

create table public.send_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  problem_id bigint not null references public.problems (id) on delete cascade,
  sent_at date,
  source text not null default 'onboarding'
    check (source in ('onboarding', 'wishlist_tick', 'manual')),
  unique (user_id, problem_id)
);

alter table public.styles enable row level security;
alter table public.profile_styles enable row level security;
alter table public.problems enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.send_history enable row level security;

create policy styles_read on public.styles for select to authenticated using (true);
create policy problems_read on public.problems for select to authenticated using (true);

create policy profile_styles_owner on public.profile_styles
  for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy wishlist_owner on public.wishlist_items
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy send_history_owner on public.send_history
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
-- Reads by other climbers (published profiles, shared history) come with the
-- Review & publish step, through views/RPCs.
