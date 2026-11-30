create or replace function public.get_active_sessions()
returns table (
  id uuid,
  created_at timestamptz,
  user_agent text,
  ip inet,
  session_id uuid
)
language sql
security definer
set search_path = public
as $$
  select s.id, s.created_at,
    case
      when la.user_agent = 'Savely Android · session ' || s.id::text then la.user_agent
      when btrim(s.user_agent) ~* '^(okhttp|dalvik)(/|$)'
        then coalesce(nullif(btrim(la.user_agent), ''), s.user_agent)
      else coalesce(nullif(btrim(s.user_agent), ''), nullif(btrim(la.user_agent), ''))
    end,
    coalesce(s.ip, la.ip), s.id
  from auth.sessions s
  left join lateral (
    select a.user_agent, a.ip
    from public.login_activity a
    where a.user_id = s.user_id and a.session_id = s.id
      and a.event_type = 'sign_in'
    order by a.created_at desc, a.id
    limit 1
  ) la on true
  where s.user_id = auth.uid()
    and (s.not_after is null or s.not_after > now())
  order by s.created_at desc, s.id;
$$;
