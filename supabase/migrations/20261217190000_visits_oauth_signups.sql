-- Google and Apple sign-ups mark their visit as a sign-up too.
--
-- visits.signed_up was only set by a batch carrying "signup_done", which only the email sign-up form sends. Google and
-- Apple sign-ups leave for the provider's page and come back signed in through /auth/callback, so their visits never
-- said so (Dec 2026: 27 of 29 new accounts in three days were Google or Apple, and none of their visits was marked).
--
-- From now on track_visit also marks the visit when a signed-in batch comes from an account made during it: made
-- after the visit started (or up to 2 minutes before, for the tab a provider sends people back to), and within the
-- last hour, so a later login to that account never counts. At most one visit per account is marked this way.
--
-- The owner panel works the same thing out when it reads the log (src/lib/visits.ts with
-- src/components/analytics/visit-credit.ts), so it is right with or without this migration; this keeps the stored
-- flag right for anything else that reads it. The update at the end fixes the visits still kept (90 days).
--
-- Everything else in track_visit is unchanged from 20261204150000_signup_source.sql.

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
    signed_up = v.signed_up
      or p_events @> '[{"name":"signup_done"}]'::jsonb
      or (
        p_user_id is not null
        and exists (
          select 1
          from auth.users u
          where u.id = p_user_id
            and u.created_at >= v.started_at - interval '2 minutes'
            and u.created_at > now() - interval '1 hour'
        )
        and not exists (
          select 1
          from public.visits w
          where w.user_id = p_user_id and w.signed_up and w.id <> v.id
        )
      ),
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

-- The visits still kept: for each account with no visit marked yet, the visit it was made in (the same rule the owner
-- panel uses): one of its own visits that had started by then (2 minutes' slack) and whose last event came after, or at
-- most 10 minutes before, the account was made; the one already going wins over one that started just after.
update public.visits v
set signed_up = true
from (
  select distinct on (u.id) w.id
  from auth.users u
  join public.visits w on w.user_id = u.id
  where w.started_at <= u.created_at + interval '2 minutes'
    and w.last_seen_at >= u.created_at - interval '10 minutes'
    and not exists (select 1 from public.visits s where s.user_id = u.id and s.signed_up)
  order by u.id, (w.started_at > u.created_at), abs(extract(epoch from (w.started_at - u.created_at)))
) f
where v.id = f.id;
