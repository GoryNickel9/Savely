alter table public.login_activity
  add column browser_brand text,
  add constraint login_activity_browser_brand_check
    check (browser_brand is null or (
      event_type = 'sign_in'
      and browser_brand = btrim(browser_brand)
      and char_length(browser_brand) between 1 and 80
      and browser_brand !~ '[[:cntrl:]]'
    ));

drop function public.get_active_sessions();
create function public.get_active_sessions()
returns table (
  id uuid,
  created_at timestamptz,
  user_agent text,
  ip inet,
  session_id uuid,
  browser_brand text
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
    coalesce(s.ip, la.ip), s.id,
    (
      select a.browser_brand
      from public.login_activity a
      where a.user_id = s.user_id and a.session_id = s.id
        and a.event_type = 'sign_in' and a.browser_brand is not null
      order by a.created_at desc, a.id
      limit 1
    )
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

revoke execute on function public.get_active_sessions() from anon, public;
grant execute on function public.get_active_sessions() to authenticated;
