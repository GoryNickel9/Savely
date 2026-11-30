alter table public.login_activity
  add column device_manufacturer text,
  add column device_model text,
  add constraint login_activity_android_device_check
    check (
      (device_manufacturer is null and device_model is null)
      or (
        event_type is not distinct from 'sign_in'
        and session_id is not null
        and user_agent is not distinct from ('Savely Android · session ' || session_id::text)
        and (device_manufacturer is null or (
          device_manufacturer = btrim(device_manufacturer)
          and char_length(device_manufacturer) between 1 and 80
          and device_manufacturer !~ '[[:cntrl:]]'
          and lower(device_manufacturer) <> 'unknown'
        ))
        and (device_model is null or (
          device_model = btrim(device_model)
          and char_length(device_model) between 1 and 80
          and device_model !~ '[[:cntrl:]]'
          and lower(device_model) <> 'unknown'
        ))
      )
    );

drop function public.get_active_sessions();
create function public.get_active_sessions()
returns table (
  id uuid,
  created_at timestamptz,
  user_agent text,
  ip inet,
  session_id uuid,
  browser_brand text,
  device_manufacturer text,
  device_model text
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
    ),
    device.device_manufacturer, device.device_model
  from auth.sessions s
  left join lateral (
    select a.user_agent, a.ip
    from public.login_activity a
    where a.user_id = s.user_id and a.session_id = s.id
      and a.event_type = 'sign_in'
    order by a.created_at desc, a.id
    limit 1
  ) la on true
  left join lateral (
    select a.device_manufacturer, a.device_model
    from public.login_activity a
    where a.user_id = s.user_id and a.session_id = s.id
      and (a.device_manufacturer is not null or a.device_model is not null)
    order by a.created_at desc, a.id
    limit 1
  ) device on true
  where s.user_id = auth.uid()
    and (s.not_after is null or s.not_after > now())
  order by s.created_at desc, s.id;
$$;

revoke execute on function public.get_active_sessions() from anon, public;
grant execute on function public.get_active_sessions() to authenticated;
