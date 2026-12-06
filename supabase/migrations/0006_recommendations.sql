-- Matching v1: recommendations and the sendmates (match) list.
--
-- Other climbers' wishlists, histories and styles are owner-only under RLS, so
-- these functions are SECURITY DEFINER and expose only the fields that the
-- consent screen promises. Every function works for auth.uid() only.

-- Recommendations -------------------------------------------------------------
-- A climber is recommended when ANY of these holds:
--   1. at least 1 shared wishlist problem
--   2. at least 2 shared notable sends
--   3. style overlap (Jaccard index >= 0.4, with >= 2 styles in common) AND the
--      grade ranges overlap
--
-- Score (higher = better). Wishlist > history > styles/grades, by construction:
--   wishlist  0, or 50 + 10 per extra shared problem (max 80)
--   history   6 per shared send (max 30)
--   styles    10 * Jaccard
--   grades    10 * (overlap / union of the two grade ranges)
-- Without a shared wishlist problem the score can't exceed 50, so any shared
-- wishlist problem outranks everything else.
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
  style_similarity numeric,
  grade_overlap numeric
)
language sql stable security definer set search_path = public as $$
  with me as (
    select p.id, p.grade_min, p.grade_max
    from profiles p
    where p.id = auth.uid() and has_consented(p.id)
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
                            and mine.user_id = auth.uid()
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
                          and mine.user_id = auth.uid()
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
                                 and mine.profile_id = auth.uid()
    group by c.id
  ),
  my_styles as (
    select count(*) as n from profile_styles where profile_id = auth.uid()
  ),
  scored as (
    select c.*,
      coalesce(w.n, 0) as wish_n,
      coalesce(w.items, '[]'::jsonb) as wish_items,
      coalesce(s.n, 0) as sent_n,
      coalesce(s.items, '[]'::jsonb) as sent_items,
      coalesce(st.inter, 0) as sty_inter,
      coalesce(st.shared, '{}') as sty_shared,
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
  )
  select
    sc.id, sc.display_name, sc.bio, sc.home_region,
    sc.grade_min, sc.grade_max, sc.height_cm, sc.wingspan_cm,
    round(
      case when sc.wish_n > 0 then 50 + 10 * least(sc.wish_n - 1, 3) else 0 end
      + 6 * least(sc.sent_n, 5)
      + 10 * sc.jaccard
      + 10 * sc.grade_iou, 1) as score,
    sc.wish_items, sc.sent_items, sc.sty_shared,
    round(sc.jaccard, 2), round(sc.grade_iou, 2)
  from scored sc
  where sc.wish_n >= 1
     or sc.sent_n >= 2
     or (sc.jaccard >= 0.4 and sc.sty_inter >= 2 and sc.grade_iou > 0)
  order by 9 desc, sc.display_name
  limit 50;
$$;

-- Sendmates: matches, incoming requests, and requests I sent ------------------
-- Rejected and withdrawn requests are never returned, so a rejection stays
-- invisible to the requester. Contact info is returned only for accepted
-- matches (same rule as the contacts RLS policy).
create function public.sendmates()
returns table (
  request_id bigint,
  kind text,
  profile_id uuid,
  display_name text,
  home_region text,
  grade_min numeric,
  grade_max numeric,
  instagram_handle text,
  phone text,
  created_at timestamptz
)
language sql stable security definer set search_path = public as $$
  select
    r.id,
    case when r.status = 'accepted' then 'match'
         when r.recipient_id = auth.uid() then 'incoming'
         else 'outgoing' end,
    p.id, p.display_name, p.home_region, p.grade_min, p.grade_max,
    case when r.status = 'accepted' then c.instagram_handle end,
    case when r.status = 'accepted' then c.phone end,
    coalesce(r.responded_at, r.created_at)
  from match_requests r
  join profiles p
    on p.id = case when r.requester_id = auth.uid() then r.recipient_id
                   else r.requester_id end
  left join contacts c on c.user_id = p.id
  where auth.uid() is not null
    and (r.requester_id = auth.uid() or r.recipient_id = auth.uid())
    and r.status in ('pending', 'accepted')
    and not exists (
      select 1 from blocks b
      where (b.blocker_id = p.id and b.blocked_id = auth.uid())
         or (b.blocker_id = auth.uid() and b.blocked_id = p.id))
  order by 10 desc;
$$;

revoke all on function public.recommendations() from public, anon;
revoke all on function public.sendmates() from public, anon;
grant execute on function public.recommendations() to authenticated;
grant execute on function public.sendmates() to authenticated;
