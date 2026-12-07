-- Nearby projects: two climbers with different wishlist problems in the same
-- sub-area (the last level of problems.area_name, often a single boulder).
-- A minor signal: enough to recommend someone, worth few points, listed last.
--
--   points   4 per shared sub-area with 10 or fewer problems, 2 per larger one,
--            8 at most (less than styles, grades or two shared sends)
-- A climber with no shared wishlist problem is capped at 49, so any shared
-- wishlist problem (50+) still ranks above them.

-- Sub-areas where both have a wishlist problem, smallest first. Sub-areas that
-- already hold a shared problem are left out, as are catch-all entries that are
-- not real places. Internal: only the SECURITY DEFINER functions call it.
create function public.shared_sub_areas(p_a uuid, p_b uuid)
returns table (area_name text, problem_count bigint)
language sql stable security definer set search_path = public as $$
  with a as (
    select pr.id, pr.area_name from wishlist_items w
    join problems pr on pr.id = w.problem_id
    where w.user_id = p_a
  ),
  b as (
    select pr.id, pr.area_name from wishlist_items w
    join problems pr on pr.id = w.problem_id
    where w.user_id = p_b
  ),
  both_in as (
    select area_name from a
    intersect
    select area_name from b
  )
  select x.area_name,
         (select count(*) from problems pr where pr.area_name = x.area_name)
  from both_in x
  where x.area_name is not null
    and x.area_name !~* '(other routes|holding spot)$'
    and not exists (
      select 1 from a join b on b.id = a.id where a.area_name = x.area_name)
  order by 2, 1;
$$;
revoke all on function public.shared_sub_areas(uuid, uuid) from public, anon, authenticated;

alter table public.recommendation_cache
  add column shared_areas text[] not null default '{}';

-- Scoring ---------------------------------------------------------------------
drop function public.compute_recommendations(uuid);
create function public.compute_recommendations(p_user uuid)
returns table (
  profile_id uuid,
  score numeric,
  shared_wishlist jsonb,
  shared_sends jsonb,
  shared_styles text[],
  shared_crags text[],
  style_similarity numeric,
  grade_overlap numeric,
  shared_areas text[]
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
        where (r.requester_id = me.id and r.recipient_id = p.id
               and r.status <> 'pending')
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
  near as (
    select c.id as uid,
           array_agg(a.area_name order by a.problem_count, a.area_name) as areas,
           least(sum(case when a.problem_count <= 10 then 4 else 2 end), 8) as points
    from cand c
    cross join lateral shared_sub_areas(p_user, c.id) a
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
      coalesce(n.areas, '{}') as area_shared,
      coalesce(n.points, 0) as area_points,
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
    left join near n on n.uid = c.id
  )
  select
    sc.id,
    round(
      least(
        case when sc.wish_n > 0 then 50 + 10 * least(sc.wish_n - 1, 3) else 0 end
        + 6 * least(sc.sent_n, 5)
        + 10 * sc.jaccard
        + 10 * sc.grade_iou
        + sc.area_points,
        case when sc.wish_n > 0 then 1000 else 49 end), 1) as score,
    sc.wish_items, sc.sent_items, sc.sty_shared, sc.crag_shared,
    round(sc.jaccard, 2), round(sc.grade_iou, 2),
    sc.area_shared
  from scored sc
  where sc.wish_n >= 1
     or sc.sent_n >= 2
     or cardinality(sc.area_shared) > 0
     or (sc.jaccard >= 0.4 and sc.sty_inter >= 2 and sc.grade_iou > 0)
  order by 2 desc, sc.display_name
  limit 50;
$$;

-- Cache write -----------------------------------------------------------------
create or replace function public.refresh_recommendations(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  -- serialise concurrent refreshes of the same user (cron vs. page view)
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
  delete from recommendation_cache where user_id = p_user;
  insert into recommendation_cache
    (user_id, candidate_id, score, shared_wishlist, shared_sends, shared_styles,
     shared_crags, style_similarity, grade_overlap, shared_areas)
    select p_user, r.profile_id, r.score, r.shared_wishlist, r.shared_sends,
           r.shared_styles, r.shared_crags, r.style_similarity, r.grade_overlap,
           r.shared_areas
    from compute_recommendations(p_user) r;
  insert into recommendation_state (user_id, refreshed_at) values (p_user, now())
  on conflict (user_id) do update set refreshed_at = excluded.refreshed_at;
end $$;

-- Reads -----------------------------------------------------------------------
drop function public.recommendations();
create function public.recommendations()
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
  grade_overlap numeric,
  requested boolean,
  shared_areas text[]
)
language sql stable security definer set search_path = public as $$
  select p.id, p.display_name, p.bio, p.home_region, p.grade_min, p.grade_max,
         p.height_cm, p.wingspan_cm, c.score, c.shared_wishlist, c.shared_sends,
         c.shared_styles, c.shared_crags, c.style_similarity, c.grade_overlap,
         exists (select 1 from match_requests q
                 where q.requester_id = auth.uid() and q.recipient_id = p.id
                   and q.status = 'pending') as requested,
         c.shared_areas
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
      where (r.requester_id = auth.uid() and r.recipient_id = p.id
             and r.status <> 'pending')
         or (r.requester_id = p.id and r.recipient_id = auth.uid()))
  order by c.score desc, p.display_name
  limit 50;
$$;

drop function public.sendmate_reasons();
create function public.sendmate_reasons()
returns table (
  profile_id uuid,
  shared_wishlist jsonb,
  shared_sends jsonb,
  shared_styles text[],
  shared_crags text[],
  grade_overlap numeric,
  shared_areas text[]
)
language sql stable security definer set search_path = public as $$
  select
    p.id,
    coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', pr.id, 'name', pr.name,
               'grade', pr.grade_label, 'area', pr.area_name) order by pr.name)
      from wishlist_items theirs
      join wishlist_items mine on mine.problem_id = theirs.problem_id
                              and mine.user_id = me.id
      join problems pr on pr.id = theirs.problem_id
      where theirs.user_id = p.id), '[]'::jsonb),
    coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', pr.id, 'name', pr.name,
               'grade', pr.grade_label, 'area', pr.area_name) order by pr.name)
      from (
        select problem_id from send_history where user_id = p.id
        intersect
        select problem_id from send_history where user_id = me.id
      ) both_sent
      join problems pr on pr.id = both_sent.problem_id), '[]'::jsonb),
    array(
      select s.label
      from profile_styles theirs
      join profile_styles mine on mine.style_id = theirs.style_id
                              and mine.profile_id = me.id
      join styles s on s.id = theirs.style_id
      where theirs.profile_id = p.id
      order by s.label),
    array(
      select cr.name
      from profile_crags theirs
      join profile_crags mine on mine.crag_id = theirs.crag_id
                             and mine.profile_id = me.id
      join crags cr on cr.id = theirs.crag_id
      where theirs.profile_id = p.id
      order by cr.name),
    -- same inclusive-interval overlap as compute_recommendations()
    round(case
      when me.grade_min is null or me.grade_max is null
           or p.grade_min is null or p.grade_max is null then 0
      when least(me.grade_max, p.grade_max) < greatest(me.grade_min, p.grade_min) then 0
      else (least(me.grade_max, p.grade_max) - greatest(me.grade_min, p.grade_min) + 1)
         / (greatest(me.grade_max, p.grade_max) - least(me.grade_min, p.grade_min) + 1)
    end, 2),
    array(
      select a.area_name
      from shared_sub_areas(me.id, p.id) a
      order by a.problem_count, a.area_name)
  from sendmates() m
  join profiles p on p.id = m.profile_id
  join profiles me on me.id = auth.uid()
  where m.kind = 'match';
$$;

revoke all on function public.compute_recommendations(uuid) from public, anon, authenticated;
revoke all on function public.recommendations() from public, anon;
revoke all on function public.sendmate_reasons() from public, anon;
grant execute on function public.recommendations() to authenticated;
grant execute on function public.sendmate_reasons() to authenticated;

select public.refresh_all_recommendations();
