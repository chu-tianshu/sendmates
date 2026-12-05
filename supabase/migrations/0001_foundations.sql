-- Sendmates foundations: core identity tables with RLS on from the start.
-- See README.md sections 4, 6 and 7.

create extension if not exists postgis;

-- Profiles ------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  bio text,
  avatar_url text,
  home_region text,
  grade_min numeric(3,1),
  grade_max numeric(3,1),
  share_history boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  check (grade_min is null or grade_max is null or grade_min <= grade_max)
);

-- Consents (append-only) ----------------------------------------------------
create table public.consents (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  consent_version text not null,
  accepted_at timestamptz not null default now()
);

-- Contact info: Instagram and/or phone, at least one --------------------------
create table public.contacts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  instagram_handle text,
  phone text,
  check (instagram_handle is not null or phone is not null)
);

-- Match requests ------------------------------------------------------------
create table public.match_requests (
  id bigint generated always as identity primary key,
  requester_id uuid not null references auth.users (id) on delete cascade,
  recipient_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'withdrawn')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  unique (requester_id, recipient_id),
  check (requester_id <> recipient_id)
);

-- Blocks --------------------------------------------------------------------
create table public.blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

-- Helpers -------------------------------------------------------------------
create function public.has_consented(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.consents where user_id = uid);
$$;

create function public.is_mutual_match(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.match_requests
    where status = 'accepted'
      and ((requester_id = a and recipient_id = b)
        or (requester_id = b and recipient_id = a))
  );
$$;

-- RLS -----------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.consents enable row level security;
alter table public.contacts enable row level security;
alter table public.match_requests enable row level security;
alter table public.blocks enable row level security;

-- profiles: owner full access; other consented users may read published profiles
create policy profiles_owner on public.profiles
  for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy profiles_read_published on public.profiles
  for select to authenticated
  using (
    published_at is not null
    and public.has_consented(auth.uid())
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = profiles.id and b.blocked_id = auth.uid())
         or (b.blocker_id = auth.uid() and b.blocked_id = profiles.id)
    )
  );

-- consents: insert and read own only; never updated or deleted (except by account deletion cascade)
create policy consents_insert_own on public.consents
  for insert to authenticated with check (user_id = auth.uid());
create policy consents_read_own on public.consents
  for select to authenticated using (user_id = auth.uid());

-- contacts: owner, or a mutually accepted match
create policy contacts_owner on public.contacts
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy contacts_read_mutual on public.contacts
  for select to authenticated
  using (public.is_mutual_match(auth.uid(), user_id));

-- match_requests: parties can read; requester creates; recipient responds; requester withdraws
create policy match_requests_read on public.match_requests
  for select to authenticated
  using (requester_id = auth.uid() or recipient_id = auth.uid());
create policy match_requests_create on public.match_requests
  for insert to authenticated
  with check (
    requester_id = auth.uid()
    and status = 'pending'
    and public.has_consented(auth.uid())
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = recipient_id and b.blocked_id = auth.uid())
         or (b.blocker_id = auth.uid() and b.blocked_id = recipient_id)
    )
  );
create policy match_requests_respond on public.match_requests
  for update to authenticated
  using (recipient_id = auth.uid() and status = 'pending')
  with check (recipient_id = auth.uid() and status in ('accepted', 'rejected'));
create policy match_requests_withdraw on public.match_requests
  for update to authenticated
  using (requester_id = auth.uid() and status = 'pending')
  with check (requester_id = auth.uid() and status = 'withdrawn');

-- blocks: owner only
create policy blocks_owner on public.blocks
  for all to authenticated
  using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());
