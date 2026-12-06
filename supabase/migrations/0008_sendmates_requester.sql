-- sendmates() also says who sent the request, so an accepted request can be
-- shown to the requester as a notification. Return type changed: recreate.
drop function public.sendmates();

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
  created_at timestamptz,
  i_requested boolean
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
    coalesce(r.responded_at, r.created_at),
    r.requester_id = auth.uid()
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

revoke all on function public.sendmates() from public, anon;
grant execute on function public.sendmates() to authenticated;
