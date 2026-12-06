-- Keep people you've requested in your recommendations until the request is
-- answered. Pending outgoing requests are no longer hidden; recommendations()
-- gains a `requested` flag so the app shows "Requested" instead of "Match".
-- Accepted (mutual), rejected and withdrawn requests still disappear, as do
-- incoming requests (those live in Notifications).

create or replace function public.compute_recommendations(p_user uuid)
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

-- Read ------------------------------------------------------------------------
-- Same return type as 0007, so the app is unchanged. Profile fields are read
-- live (edits show at once); eligibility is re-checked at read time.
drop function if exists public.recommendations();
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
  requested boolean
)
language sql stable security definer set search_path = public as $$
  select p.id, p.display_name, p.bio, p.home_region, p.grade_min, p.grade_max,
         p.height_cm, p.wingspan_cm, c.score, c.shared_wishlist, c.shared_sends,
         c.shared_styles, c.shared_crags, c.style_similarity, c.grade_overlap,
         exists (select 1 from match_requests q
                 where q.requester_id = auth.uid() and q.recipient_id = p.id
                   and q.status = 'pending') as requested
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

revoke all on function public.compute_recommendations(uuid) from public, anon, authenticated;
grant execute on function public.recommendations() to authenticated;

select public.refresh_all_recommendations();
