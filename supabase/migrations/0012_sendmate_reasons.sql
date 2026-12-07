-- What each of the caller's sendmates has in common with them, for the
-- "Why" line in the Sendmates tab. Computed live from current profiles, and
-- limited to accepted matches that sendmates() already returns.
create function public.sendmate_reasons()
returns table (
  profile_id uuid,
  shared_wishlist jsonb,
  shared_sends jsonb,
  shared_styles text[],
  shared_crags text[],
  grade_overlap numeric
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
    end, 2)
  from sendmates() m
  join profiles p on p.id = m.profile_id
  join profiles me on me.id = auth.uid()
  where m.kind = 'match';
$$;

revoke all on function public.sendmate_reasons() from public, anon;
grant execute on function public.sendmate_reasons() to authenticated;
