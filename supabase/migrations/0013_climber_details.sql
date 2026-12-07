-- Public profile details for the expandable cards in Recommendations and
-- Sendmates. The child tables are owner-only under RLS, so this is the one
-- way to read another climber's. Only what the consent screen says other
-- signed-in climbers can see; never contact info.
create function public.climber_details(p_ids uuid[])
returns table (
  profile_id uuid,
  bio text,
  home_region text,
  grade_min numeric,
  grade_max numeric,
  height_cm smallint,
  wingspan_cm smallint,
  styles text[],
  crags text[],
  wishlist jsonb,
  sends jsonb
)
language sql stable security definer set search_path = public as $$
  select
    p.id, p.bio, p.home_region, p.grade_min, p.grade_max,
    p.height_cm, p.wingspan_cm,
    array(
      select s.label from profile_styles ps
      join styles s on s.id = ps.style_id
      where ps.profile_id = p.id order by s.label),
    array(
      select c.name from profile_crags pc
      join crags c on c.id = pc.crag_id
      where pc.profile_id = p.id order by c.name),
    coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', pr.id, 'name', pr.name,
               'grade', pr.grade_label, 'area', pr.area_name) order by pr.name)
      from wishlist_items w
      join problems pr on pr.id = w.problem_id
      where w.user_id = p.id), '[]'::jsonb),
    coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', pr.id, 'name', pr.name,
               'grade', pr.grade_label, 'area', pr.area_name) order by pr.name)
      from problems pr
      where pr.id in (
        select problem_id from send_history where user_id = p.id)), '[]'::jsonb)
  from profiles p
  where p.id = any (p_ids)
    and auth.uid() is not null
    and has_consented(auth.uid())
    and p.published_at is not null
    and has_consented(p.id)
    and not exists (
      select 1 from blocks b
      where (b.blocker_id = p.id and b.blocked_id = auth.uid())
         or (b.blocker_id = auth.uid() and b.blocked_id = p.id));
$$;

revoke all on function public.climber_details(uuid[]) from public, anon;
grant execute on function public.climber_details(uuid[]) to authenticated;
