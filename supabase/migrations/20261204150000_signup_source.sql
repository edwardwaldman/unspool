-- Where each account came from, for the owner panel: the first visit we have from the browser it signed up in (the
-- site that sent it, the page it landed on, and the app whose in-app browser it was). Kept with the account, because
-- the visit log itself is deleted after 90 days. Only the referrer's origin and the landing path (plus a utm_source tag)
-- are ever stored, as in the visit log.
alter table public.profiles add column if not exists signup_referrer text;
alter table public.profiles add column if not exists signup_landing text;
alter table public.profiles add column if not exists signup_app text;
alter table public.profiles add column if not exists signup_first_seen timestamptz;

/** The app whose in-app browser a user-agent belongs to (TikTok and Instagram send no referrer), or null. */
create or replace function public.in_app_browser(ua text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when ua is null then null
    when ua ~* '(musical_ly|bytedance|tiktok|trill_)' then 'tiktok'
    when ua ~* 'instagram' then 'instagram'
    when ua ~* '(FBAN|FBAV|FB_IAB|FBIOS)' then 'facebook'
    when ua ~* 'snapchat' then 'snapchat'
    when ua ~* 'linkedinapp' then 'linkedin'
    when ua ~* 'pinterest' then 'pinterest'
    when ua ~* 'twitter' then 'x'
    when ua ~* 'reddit' then 'reddit'
    when ua ~* 'discord' then 'discord'
    when ua ~* 'GSA/' then 'google_app'
    else null
  end
$$;
revoke execute on function public.in_app_browser(text) from public, anon, authenticated;
grant execute on function public.in_app_browser(text) to service_role;

/**
 * As before, plus: the first batch a newly created account sends (within 2 days of sign-up) records where it came
 * from, once: the earliest visit of this browser that started before the account existed (10 minutes' slack).
 */
create or replace function public.track_visit(
  p_id uuid,
  p_visitor text,
  p_user_id uuid,
  p_email text,
  p_ip text,
  p_country text,
  p_user_agent text,
  p_referrer text,
  p_landing text,
  p_events jsonb,
  p_duration_ms bigint,
  p_max integer
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.visits (id, visitor_id, user_id, email, ip, country, user_agent, referrer, landing)
  values (p_id, p_visitor, p_user_id, p_email, p_ip, p_country, p_user_agent, p_referrer, p_landing)
  on conflict (id) do nothing;

  update public.visits v
  set
    events = v.events || coalesce(
      (
        select jsonb_agg(x.e order by x.n)
        from jsonb_array_elements(p_events) with ordinality as x(e, n)
        where x.n <= greatest(0, p_max - jsonb_array_length(v.events))
      ),
      '[]'::jsonb
    ),
    last_seen_at = now(),
    duration_ms = greatest(v.duration_ms, p_duration_ms),
    user_id = coalesce(p_user_id, v.user_id),
    email = coalesce(p_email, v.email),
    signed_up = v.signed_up or p_events @> '[{"name":"signup_done"}]'::jsonb,
    checkout = v.checkout or p_events @> '[{"name":"checkout_clicked"}]'::jsonb
  where v.id = p_id and v.visitor_id = p_visitor;

  if p_user_id is not null then
    update public.profiles p
    set
      signup_referrer = f.referrer,
      signup_landing = f.landing,
      signup_app = public.in_app_browser(f.user_agent),
      signup_first_seen = f.started_at
    from auth.users u
    cross join lateral (
      select w.referrer, w.landing, w.user_agent, w.started_at
      from public.visits w
      where w.visitor_id = p_visitor and w.started_at <= u.created_at + interval '10 minutes'
      order by w.started_at
      limit 1
    ) f
    where p.id = p_user_id
      and u.id = p_user_id
      and p.signup_first_seen is null
      and u.created_at > now() - interval '2 days';
  end if;
end;
$$;

revoke execute on function public.track_visit(uuid, text, uuid, text, text, text, text, text, text, jsonb, bigint, integer) from public, anon, authenticated;
grant execute on function public.track_visit(uuid, text, uuid, text, text, text, text, text, text, jsonb, bigint, integer) to service_role;

-- Existing accounts, from the visit log still kept: the earliest visit of any browser the account was ever signed in
-- on, as long as it started before the account existed. Accounts made before the log began, or whose browser's first
-- visits have been deleted, stay unknown.
update public.profiles p
set
  signup_referrer = f.referrer,
  signup_landing = f.landing,
  signup_app = public.in_app_browser(f.user_agent),
  signup_first_seen = f.started_at
from auth.users u
cross join lateral (
  select w.referrer, w.landing, w.user_agent, w.started_at
  from public.visits w
  where w.visitor_id in (select s.visitor_id from public.visits s where s.user_id = u.id)
    and w.started_at <= u.created_at + interval '10 minutes'
  order by w.started_at
  limit 1
) f
where p.id = u.id and p.signup_first_seen is null;
