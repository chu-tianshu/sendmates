-- Recommendation cache, refreshed periodically.
--
-- Until now recommendations() recomputed every list on each page view. Now:
--   compute_recommendations(user)  the scoring query (same rules as 0006/0007),
--                                  parametrised by user, internal only
--   recommendation_cache           each user's computed list (top 50)
--   recommendation_state           when each user's list was last computed
--   refresh_all_recommendations()  pg_cron, every 5 min: rebuilds every list, so new
--                                  users appear in others' lists, and drops the
--                                  lists of users who are no longer eligible
--   refresh_my_recommendations()   called by the page; rebuilds the caller's own
--                                  list if it is missing or older than 10 min
--   recommendations()              reads the cache (same return type as 0007)
--
-- Deleted users: both cache columns cascade from profiles, so a deleted account
-- vanishes from every list immediately, not at the next refresh. Reads also
-- re-check publish/consent/block/request state, so an unpublished, blocked or
-- already-requested climber disappears at once too. Only brand-new users and
-- changed scores wait for a refresh.

create table public.recommendation_cache (
  user_id uuid not null references public.profiles (id) on delete cascade,
  candidate_id uuid not null references public.profiles (id) on delete cascade,
  score numeric not null,
  shared_wishlist jsonb not null,
  shared_sends jsonb not null,
  shared_styles text[] not null,
  shared_crags text[] not null,
  style_similarity numeric not null,
  grade_overlap numeric not null,
  primary key (user_id, candidate_id)
);
create index recommendation_cache_rank on public.recommendation_cache (user_id, score desc);

create table public.recommendation_state (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  refreshed_at timestamptz not null
);

-- Only the SECURITY DEFINER functions below touch these tables.
alter table public.recommendation_cache enable row level security;
alter table public.recommendation_state enable row level security;
revoke all on public.recommendation_cache, public.recommendation_state from anon, authenticated;

-- Scoring ---------------------------------------------------------------------
create function public.compute_recommendations(p_user uuid)
returns table (
  profile_id uuid,
  score numeric,
  shared_wishlist jsonb,
  shared_sends jsonb,
  shared_styles text[],
  shared_crags text[],
  style_similarity numeric,
  grade_overlap numeric
)
language sql stable security definer set search_path = public as $$
  with me as (
    select p.id, p.grade_min, p.grade_max
    from profiles p
    where p.id = p_user and has_consented(p.id)
  ),
  cand as (
    select p.*
    from profiles p, me
    where p.id <> me.id
      and p.published_at is not null
      and has_consented(p.id)
      -- hide blocked users, and anyone we already have a request with, in
      -- either direction (pending ones live in the Sendmates tab; rejected
      -- ones must never resurface)
      and not exists (
        select 1 from blocks b
        where (b.blocker_id = p.id and b.blocked_id = me.id)
           or (b.blocker_id = me.id and b.blocked_id = p.id))
      and not exists (
        select 1 from match_requests r
        where (r.requester_id = me.id and r.recipient_id = p.id)
           or (r.requester_id = p.id and r.recipient_id = me.id))
  ),
  wish as (
    select c.id as uid,
           jsonb_agg(jsonb_build_object(
             'id', pr.id, 'name', pr.name,
             'grade', pr.grade_label, 'area', pr.area_name
           ) order by pr.name) as items,
           count(*) as n
    from cand c
    join wishlist_items theirs on theirs.user_id = c.id
    join wishlist_items mine on mine.problem_id = theirs.problem_id
                            and mine.user_id = p_user
    join problems pr on pr.id = theirs.problem_id
    group by c.id
  ),
  sent as (
    select c.id as uid,
           jsonb_agg(jsonb_build_object(
             'id', pr.id, 'name', pr.name,
             'grade', pr.grade_label, 'area', pr.area_name
           ) order by pr.name) as items,
           count(*) as n
    from cand c
    join send_history theirs on theirs.user_id = c.id
    join send_history mine on mine.problem_id = theirs.problem_id
                          and mine.user_id = p_user
    join problems pr on pr.id = theirs.problem_id
    group by c.id
  ),
  sty as (
    select c.id as uid,
           count(*) filter (where mine.profile_id is not null) as inter,
           count(*) as theirs_n,
           array_agg(s.label order by s.label)
             filter (where mine.profile_id is not null) as shared
    from cand c
    join profile_styles theirs on theirs.profile_id = c.id
    join styles s on s.id = theirs.style_id
    left join profile_styles mine on mine.style_id = theirs.style_id
                                 and mine.profile_id = p_user
    group by c.id
  ),
  crg as (
    select c.id as uid,
           array_agg(cr.name order by cr.name) as shared
    from cand c
    join profile_crags theirs on theirs.profile_id = c.id
    join profile_crags mine on mine.crag_id = theirs.crag_id
                           and mine.profile_id = p_user
    join crags cr on cr.id = theirs.crag_id
    group by c.id
  ),
  my_styles as (
    select count(*) as n from profile_styles where profile_id = p_user
  ),
  scored as (
    select c.*,
      coalesce(w.n, 0) as wish_n,
      coalesce(w.items, '[]'::jsonb) as wish_items,
      coalesce(s.n, 0) as sent_n,
      coalesce(s.items, '[]'::jsonb) as sent_items,
      coalesce(st.inter, 0) as sty_inter,
      coalesce(st.shared, '{}') as sty_shared,
      coalesce(cg.shared, '{}') as crag_shared,
      -- Jaccard = |A ∩ B| / (|A| + |B| - |A ∩ B|)
      case when coalesce(st.inter, 0) = 0 then 0
           else st.inter::numeric / (ms.n + st.theirs_n - st.inter) end as jaccard,
      -- grade ranges as inclusive intervals of whole grades
      case when me.grade_min is null or me.grade_max is null
                or c.grade_min is null or c.grade_max is null then 0
           when least(me.grade_max, c.grade_max) < greatest(me.grade_min, c.grade_min) then 0
           else (least(me.grade_max, c.grade_max) - greatest(me.grade_min, c.grade_min) + 1)
              / (greatest(me.grade_max, c.grade_max) - least(me.grade_min, c.grade_min) + 1)
      end as grade_iou
    from cand c
    cross join me
    cross join my_styles ms
    left join wish w on w.uid = c.id
    left join sent s on s.uid = c.id
    left join sty st on st.uid = c.id
    left join crg cg on cg.uid = c.id
  )
  select
    sc.id,
    round(
      case when sc.wish_n > 0 then 50 + 10 * least(sc.wish_n - 1, 3) else 0 end
      + 6 * least(sc.sent_n, 5)
      + 10 * sc.jaccard
      + 10 * sc.grade_iou, 1) as score,
    sc.wish_items, sc.sent_items, sc.sty_shared, sc.crag_shared,
    round(sc.jaccard, 2), round(sc.grade_iou, 2)
  from scored sc
  where sc.wish_n >= 1
     or sc.sent_n >= 2
     or (sc.jaccard >= 0.4 and sc.sty_inter >= 2 and sc.grade_iou > 0)
  order by 2 desc, sc.display_name
  limit 50;
$$;

-- Refresh ---------------------------------------------------------------------
create function public.refresh_recommendations(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  -- serialise concurrent refreshes of the same user (cron vs. page view)
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
  delete from recommendation_cache where user_id = p_user;
  insert into recommendation_cache
    select p_user, r.profile_id, r.score, r.shared_wishlist, r.shared_sends,
           r.shared_styles, r.shared_crags, r.style_similarity, r.grade_overlap
    from compute_recommendations(p_user) r;
  insert into recommendation_state (user_id, refreshed_at) values (p_user, now())
  on conflict (user_id) do update set refreshed_at = excluded.refreshed_at;
end $$;

create function public.refresh_all_recommendations() returns integer
language plpgsql security definer set search_path = public as $$
declare
  u uuid;
  n integer := 0;
begin
  -- lists of users who are no longer eligible (unpublished, consent gone)
  delete from recommendation_cache c
  where not exists (
    select 1 from profiles p
    where p.id = c.user_id and p.published_at is not null and has_consented(p.id));
  delete from recommendation_state s
  where not exists (
    select 1 from profiles p
    where p.id = s.user_id and p.published_at is not null and has_consented(p.id));

  for u in
    select p.id from profiles p
    where p.published_at is not null and has_consented(p.id)
  loop
    begin
      perform refresh_recommendations(u);
      n := n + 1;
    exception when others then
      -- one bad user must not stop the run
      raise warning 'recommendation refresh failed for %: %', u, sqlerrm;
    end;
  end loop;
  return n;
end $$;

create function public.refresh_my_recommendations() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not has_consented(auth.uid()) then return; end if;
  if exists (select 1 from recommendation_state
             where user_id = auth.uid()
               and refreshed_at > now() - interval '10 minutes') then
    return;
  end if;
  perform refresh_recommendations(auth.uid());
end $$;

-- Read ------------------------------------------------------------------------
-- Same return type as 0007, so the app is unchanged. Profile fields are read
-- live (edits show at once); eligibility is re-checked at read time.
create or replace function public.recommendations()
returns table (
  profile_id uuid,
  display_name text,
  bio text,
  home_region text,
  grade_min numeric,
  grade_max numeric,
  height_cm smallint,
  wingspan_cm smallint,
  score numeric,
  shared_wishlist jsonb,
  shared_sends jsonb,
  shared_styles text[],
  shared_crags text[],
  style_similarity numeric,
  grade_overlap numeric
)
language sql stable security definer set search_path = public as $$
  select p.id, p.display_name, p.bio, p.home_region, p.grade_min, p.grade_max,
         p.height_cm, p.wingspan_cm, c.score, c.shared_wishlist, c.shared_sends,
         c.shared_styles, c.shared_crags, c.style_similarity, c.grade_overlap
  from recommendation_cache c
  join profiles p on p.id = c.candidate_id
  where c.user_id = auth.uid()
    and has_consented(auth.uid())
    and p.published_at is not null
    and has_consented(p.id)
    and not exists (
      select 1 from blocks b
      where (b.blocker_id = p.id and b.blocked_id = auth.uid())
         or (b.blocker_id = auth.uid() and b.blocked_id = p.id))
    and not exists (
      select 1 from match_requests r
      where (r.requester_id = auth.uid() and r.recipient_id = p.id)
         or (r.requester_id = p.id and r.recipient_id = auth.uid()))
  order by c.score desc, p.display_name
  limit 50;
$$;

revoke all on function public.compute_recommendations(uuid) from public, anon, authenticated;
revoke all on function public.refresh_recommendations(uuid) from public, anon, authenticated;
revoke all on function public.refresh_all_recommendations() from public, anon, authenticated;
revoke all on function public.refresh_my_recommendations() from public, anon;
grant execute on function public.refresh_my_recommendations() to authenticated;
grant execute on function public.recommendations() to authenticated;

-- Schedule --------------------------------------------------------------------
-- pg_cron ships with Supabase (enable it under Database > Extensions if this
-- statement is refused). Every 5 minutes.
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule(
  'refresh-recommendations', '*/5 * * * *',
  $cron$ select public.refresh_all_recommendations() $cron$);

-- Fill the cache once now so nobody starts with an empty list.
select public.refresh_all_recommendations();
