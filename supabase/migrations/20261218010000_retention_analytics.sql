-- Retention and cohort analytics for the owner page /owner/retention (phase 1 of the retention research,
-- research/retention-benchmarks.md sections 5 and 6). Read-only functions over data the site already keeps: no new
-- table, no trigger, no scheduled job. Each returns counts only (never an id, email, IP, user agent or anything
-- uploaded), leaves out the owner and the owner test accounts, and only the service role (the owner page's server
-- code) may call it. Until this file is applied, /owner/retention says so instead of showing numbers.
--
--   retention_visitors(p_weeks)  first-time visitors by first-visit week and traffic source: who came back on day
--                                1, 7 and 30, the day-0 activation funnel, and the returns of the activated group.
--   retention_accounts(p_weeks)  accounts by sign-up week and the source recorded at sign-up: the same returns, a
--                                day-0 funnel, and how many have paid so far.
--   retention_revenue(p_weeks)   payers by the week of their first payment: how many paid again, and how much, in
--                                each week after it.
--
-- Definitions
--   * Day N is the Nth 24-hour period after the first visit (or the sign-up). The site doesn't record a visitor's
--     time zone, so local calendar days aren't possible; 24-hour days are Adjust's method.
--   * Came back on day N: any visit or action on day N. Active on day N: watched a reel that day (reel_viewed; for
--     accounts also public.reel_progress). Classic N-day counts exactly day N; the brackets count any day in 1-7 and
--     any day in 8-30.
--   * Activated (the research's cohort B): on day 0, watched a reel to its end (reel_completed) and answered a quiz
--     (quiz_answered). Both events are new with this change, so activation counts start once they are logged.
--   * A cohort member counts toward day N only once day N is over for them (the e1 / e7 / e30 columns), so a young
--     cohort shows "not yet" rather than a false 0%.
--
-- Limits
--   * The visit log keeps 90 days (api/cron/cleanup), so visitor cohorts go back at most 12 weeks, and someone whose
--     earlier visits were already deleted counts as new. Accounts use the permanent sign-up date; payments are kept.
--   * A return in the same browser tab continues the old visit row (the tracker keeps the visit in sessionStorage),
--     and /api/track caps event times at one day. Such a return is placed at that visit's return_visit event (new in
--     components/analytics/track.ts) or, for older rows, at the visit's last activity (last_seen_at).
--   * Payments: subscription payments come from public.billing_events, which started on 14 Dec 2026 (earlier renewals
--     aren't recorded); one-off packs from public.purchases. Amounts are gross, before refunds and Stripe's fee.
--
-- Cost, measured on a local Postgres 16 copy of these tables with generated visits (about 14 events each): every call
-- reads the visit log once and unpacks the events of the cohort's first 31 days, so the time grows with visit rows
-- x events. See the pull request for the timings at about 25k, 250k and 1M visit rows. JIT is off for these
-- functions: the planner's guess for unpacked JSON arrays is far too high and switched JIT on, which cost more time
-- than it saved. Past about a million visit rows (roughly 100x today's traffic) the page would wait several seconds;
-- the fix then is a summary table with one row per visitor per active day, filled as visits arrive, instead of reading
-- raw events on each load. The page makes one call per view; nothing calls these on a schedule.

-- Signed in as the owner or an owner test account (the same check as lib/experiments.ts: sha256 of
-- "unspool-owner:" + the address, so the address itself is never in the database code).
create or replace function public.retention_owner_email(p_email text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_email is not null and (
    encode(sha256(convert_to('unspool-owner:' || lower(trim(p_email)), 'UTF8')), 'hex') = '54b44c863384b307c580a620303205b8cdb121afcbe05ec2506a7aa4aaf38bed'
    or lower(trim(p_email)) like 'owner-test-%@unspool.cc'
  )
$$;

-- Where a first visit came from, as one short label: the link's utm_source tag, else the app whose in-app browser it
-- was, else the referring site's kind, else direct. 'unknown' when nothing was recorded (accounts older than the log).
create or replace function public.retention_source(p_landing text, p_referrer text, p_app text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_landing is null and p_referrer is null and p_app is null then 'unknown'
    when p_landing ~* '[?&]utm_source=[a-z0-9_-]+' then lower(substring(p_landing from '[?&][uU][tT][mM]_[sS][oO][uU][rR][cC][eE]=([A-Za-z0-9_-]{1,40})'))
    when p_app is not null then p_app
    when p_referrer is null or p_referrer = '' then 'direct'
    when p_referrer ~* '(chatgpt\.com|chat\.openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com)' then 'ai_answer'
    when p_referrer ~* '(^|[/.])google\.' then 'google'
    when p_referrer ~* '(^|[/.])(bing|duckduckgo|yahoo|ecosia|brave|yandex|baidu)\.' then 'search'
    when p_referrer ~* 'tiktok' then 'tiktok'
    when p_referrer ~* 'instagram' then 'instagram'
    when p_referrer ~* '(facebook\.|(^|[/.])fb\.)' then 'facebook'
    when p_referrer ~* '(youtube\.|youtu\.be)' then 'youtube'
    when p_referrer ~* 'reddit\.' then 'reddit'
    when p_referrer ~* '(^|[/.])(t\.co|twitter\.com|x\.com)' then 'x'
    when p_referrer ~* '(^|[/.])unspool\.cc' then 'direct'
    else 'other_site'
  end
$$;

-- First-time visitors (one per visitor cookie) by the week (Monday, UTC) of their first visit and its source.
create or replace function public.retention_visitors(p_weeks integer default 8)
returns table (
  cohort_week date,
  source text,
  visitors integer,
  -- the day-0 funnel (the first 24 hours)
  viewed integer,
  played integer,
  completed integer,
  answered integer,
  activated integer,
  signed_up integer,
  -- members for whom day 1 / day 7 / day 30 is over
  e1 integer,
  e7 integer,
  e30 integer,
  -- came back (any visit or action) on exactly day 1 / 7 / 30, of those eligible; on any day 1-7 / 8-30
  d1 integer,
  d7 integer,
  d30 integer,
  d1_7 integer,
  d8_30 integer,
  -- watched a reel on exactly day 1 / 7 / 30, of those eligible
  a1 integer,
  a7 integer,
  a30 integer,
  -- watched a reel on any day 1-7 (of e7) / any day 8-30 (of e30)
  a1_7 integer,
  a8_30 integer,
  -- the activated group: eligible, and watched a reel on day 1 / 7 / 30
  act_e1 integer,
  act_e7 integer,
  act_e30 integer,
  act_a1 integer,
  act_a7 integer,
  act_a30 integer
)
language sql
stable
security definer
set search_path = ''
set jit = off
set enable_nestloop = off
as $$
  with
  lim as (
    select (date_trunc('week', now() at time zone 'utc') - (least(greatest(coalesce(p_weeks, 8), 1), 12) - 1) * interval '1 week') at time zone 'utc' as since
  ),
  -- The owner's own browsers: signed in as the owner (or a test account), or on a network such a visit used, as the
  -- owner panel's visit filters do (lib/visits.ts).
  owner_visits as (
    select v.visitor_id, v.ip from public.visits v where v.email is not null and public.retention_owner_email(v.email)
  ),
  excluded as (
    select o.visitor_id from owner_visits o
    union
    select v.visitor_id from public.visits v where v.ip in (select o.ip from owner_visits o where o.ip is not null)
  ),
  firsts as (
    select distinct on (v.visitor_id) v.visitor_id, v.started_at as first_at, nullif(v.landing, '') as landing, nullif(v.referrer, '') as referrer, v.user_agent
    from public.visits v
    where not exists (select 1 from excluded x where x.visitor_id = v.visitor_id)
    order by v.visitor_id, v.started_at
  ),
  recent as (
    select f.* from firsts f cross join lim where f.first_at >= lim.since
  ),
  -- The source label is worked out once per distinct browser and link, not once per visitor.
  apps as (
    select d.user_agent, public.in_app_browser(d.user_agent) as app
    from (select distinct r.user_agent from recent r where r.user_agent is not null) d
  ),
  tagged as (
    select r.visitor_id, r.first_at, r.landing, r.referrer, a.app, concat_ws(chr(31), coalesce(r.landing, ''), coalesce(r.referrer, ''), coalesce(a.app, '')) as k
    from recent r
    left join apps a on a.user_agent = r.user_agent
  ),
  labels as (
    select d.k, public.retention_source(d.landing, d.referrer, d.app) as source
    from (select t.k, min(t.landing) as landing, min(t.referrer) as referrer, min(t.app) as app from tagged t group by t.k) d
  ),
  cohort as (
    select t.visitor_id, t.first_at, (date_trunc('week', t.first_at at time zone 'utc'))::date as cohort_week, l.source
    from tagged t
    join labels l on l.k = t.k
  ),
  -- Only the first 31 days after a first visit matter here.
  vis as (
    select v.started_at, v.last_seen_at, v.events, c.visitor_id, c.first_at, v.last_seen_at < c.first_at + interval '1 day' as day0
    from public.visits v
    join cohort c on c.visitor_id = v.visitor_id
    where v.started_at < c.first_at + interval '31 days'
  ),
  -- Most visits end within the first day: they can only feed the day-0 funnel, so a containment test is enough.
  quick as (
    select
      v.visitor_id,
      bool_or(v.events @> '[{"name":"reel_viewed"}]') as viewed,
      bool_or(v.events @> '[{"name":"reel_played"}]') as played,
      bool_or(v.events @> '[{"name":"reel_completed"}]') as completed,
      bool_or(v.events @> '[{"name":"quiz_answered"}]') as answered,
      bool_or(v.events @> '[{"name":"signup_done"}]') as signed_up
    from vis v
    where v.day0
    group by v.visitor_id
  ),
  -- The rest: each visit's start, and each event with its time.
  moments as (
    select v.visitor_id, v.first_at, v.started_at as at, 'visit'::text as name from vis v where not v.day0
    union all
    select v.visitor_id, v.first_at,
      -- When it happened. /api/track caps an event's time (t, ms into the visit) at one day, so: exact when under a
      -- day; for return_visit, the minutes in its detail; else the latest return_visit before it; else the visit's
      -- last activity.
      case
        when x.e ->> 'name' = 'return_visit' and (x.e ->> 'detail') ~ '^[0-9]{1,7}$' then v.started_at + (x.e ->> 'detail')::integer * interval '1 minute'
        when jsonb_typeof(x.e -> 't') = 'number' and (x.e ->> 't')::numeric < 86400000 then v.started_at + (x.e ->> 't')::numeric * interval '1 millisecond'
        else coalesce(
          (select max(v.started_at + (r.e ->> 'detail')::integer * interval '1 minute')
           from jsonb_array_elements(v.events) with ordinality as r(e, rn)
           where r.rn < x.n and r.e ->> 'name' = 'return_visit' and (r.e ->> 'detail') ~ '^[0-9]{1,7}$'),
          v.last_seen_at)
      end,
      x.e ->> 'name'
    from vis v
    cross join lateral jsonb_array_elements(case when jsonb_typeof(v.events) = 'array' then v.events else '[]'::jsonb end) with ordinality as x(e, n)
    where not v.day0 and x.e ->> 'name' not in ('open', 'idle', 'close')
  ),
  -- Day 0 only matters for the funnel's steps; days 1-30 for the returns.
  days as (
    select m.visitor_id, m.name, floor(extract(epoch from (m.at - m.first_at)) / 86400)::integer as day
    from moments m
    where m.at >= m.first_at
  ),
  slow as (
    select
      d.visitor_id,
      bool_or(d.name = 'reel_viewed' and d.day = 0) as viewed,
      bool_or(d.name = 'reel_played' and d.day = 0) as played,
      bool_or(d.name = 'reel_completed' and d.day = 0) as completed,
      bool_or(d.name = 'quiz_answered' and d.day = 0) as answered,
      bool_or(d.name = 'signup_done' and d.day = 0) as signed_up,
      bool_or(d.day = 1) as d1,
      bool_or(d.day = 7) as d7,
      bool_or(d.day = 30) as d30,
      bool_or(d.day between 1 and 7) as d1_7,
      bool_or(d.day between 8 and 30) as d8_30,
      bool_or(d.name = 'reel_viewed' and d.day = 1) as a1,
      bool_or(d.name = 'reel_viewed' and d.day = 7) as a7,
      bool_or(d.name = 'reel_viewed' and d.day = 30) as a30,
      bool_or(d.name = 'reel_viewed' and d.day between 1 and 7) as a1_7,
      bool_or(d.name = 'reel_viewed' and d.day between 8 and 30) as a8_30
    from days d
    where d.day between 1 and 30 or (d.day = 0 and d.name in ('reel_viewed', 'reel_played', 'reel_completed', 'quiz_answered', 'signup_done'))
    group by d.visitor_id
  ),
  per as (
    select
      c.cohort_week,
      c.source,
      c.first_at,
      coalesce(q.viewed, false) or coalesce(s.viewed, false) as viewed,
      coalesce(q.played, false) or coalesce(s.played, false) as played,
      coalesce(q.completed, false) or coalesce(s.completed, false) as completed,
      coalesce(q.answered, false) or coalesce(s.answered, false) as answered,
      coalesce(q.signed_up, false) or coalesce(s.signed_up, false) as signed_up,
      coalesce(s.d1, false) as d1,
      coalesce(s.d7, false) as d7,
      coalesce(s.d30, false) as d30,
      coalesce(s.d1_7, false) as d1_7,
      coalesce(s.d8_30, false) as d8_30,
      coalesce(s.a1, false) as a1,
      coalesce(s.a7, false) as a7,
      coalesce(s.a30, false) as a30,
      coalesce(s.a1_7, false) as a1_7,
      coalesce(s.a8_30, false) as a8_30
    from cohort c
    left join quick q on q.visitor_id = c.visitor_id
    left join slow s on s.visitor_id = c.visitor_id
  ),
  labelled as (
    select
      p.*,
      p.completed and p.answered as act,
      p.first_at + interval '2 days' <= now() as ok1,
      p.first_at + interval '8 days' <= now() as ok7,
      p.first_at + interval '31 days' <= now() as ok30
    from per p
  )
  select
    l.cohort_week,
    l.source,
    count(*)::integer,
    count(*) filter (where l.viewed)::integer,
    count(*) filter (where l.played)::integer,
    count(*) filter (where l.completed)::integer,
    count(*) filter (where l.answered)::integer,
    count(*) filter (where l.act)::integer,
    count(*) filter (where l.signed_up)::integer,
    count(*) filter (where l.ok1)::integer,
    count(*) filter (where l.ok7)::integer,
    count(*) filter (where l.ok30)::integer,
    count(*) filter (where l.ok1 and l.d1)::integer,
    count(*) filter (where l.ok7 and l.d7)::integer,
    count(*) filter (where l.ok30 and l.d30)::integer,
    count(*) filter (where l.ok7 and l.d1_7)::integer,
    count(*) filter (where l.ok30 and l.d8_30)::integer,
    count(*) filter (where l.ok1 and l.a1)::integer,
    count(*) filter (where l.ok7 and l.a7)::integer,
    count(*) filter (where l.ok30 and l.a30)::integer,
    count(*) filter (where l.ok7 and l.a1_7)::integer,
    count(*) filter (where l.ok30 and l.a8_30)::integer,
    count(*) filter (where l.act and l.ok1)::integer,
    count(*) filter (where l.act and l.ok7)::integer,
    count(*) filter (where l.act and l.ok30)::integer,
    count(*) filter (where l.act and l.ok1 and l.a1)::integer,
    count(*) filter (where l.act and l.ok7 and l.a7)::integer,
    count(*) filter (where l.act and l.ok30 and l.a30)::integer
  from labelled l
  group by l.cohort_week, l.source
  order by l.cohort_week, l.source
$$;

-- Accounts by the week of sign-up and the source recorded with the account (profiles.signup_*).
create or replace function public.retention_accounts(p_weeks integer default 8)
returns table (
  cohort_week date,
  source text,
  accounts integer,
  -- the day-0 funnel
  watched integer,
  answered integer,
  -- has paid at least once so far (a subscription payment or a pack)
  paid integer,
  e1 integer,
  e7 integer,
  e30 integer,
  d1 integer,
  d7 integer,
  d30 integer,
  d1_7 integer,
  d8_30 integer,
  a1 integer,
  a7 integer,
  a30 integer,
  a1_7 integer,
  a8_30 integer
)
language sql
stable
security definer
set search_path = ''
set jit = off
as $$
  with
  lim as (
    select (date_trunc('week', now() at time zone 'utc') - (least(greatest(coalesce(p_weeks, 8), 1), 12) - 1) * interval '1 week') at time zone 'utc' as since
  ),
  accts as (
    select
      u.id as user_id,
      u.created_at as first_at,
      (date_trunc('week', u.created_at at time zone 'utc'))::date as cohort_week,
      public.retention_source(p.signup_landing, p.signup_referrer, p.signup_app) as source
    from auth.users u
    left join public.profiles p on p.id = u.id
    cross join lim
    where u.created_at >= lim.since
      and not public.retention_owner_email(u.email)
  ),
  vis as (
    select v.started_at, v.last_seen_at, v.events, a.user_id, a.first_at
    from public.visits v
    join accts a on a.user_id = v.user_id
    where v.started_at < a.first_at + interval '31 days'
  ),
  -- A signed-in reel view is also saved in reel_progress (its first and its latest view), with the quiz answer.
  moments as (
    select v.user_id, v.first_at, v.started_at as at, 'visit'::text as name from vis v
    union all
    select v.user_id, v.first_at,
      -- When it happened: as in retention_visitors.
      case
        when x.e ->> 'name' = 'return_visit' and (x.e ->> 'detail') ~ '^[0-9]{1,7}$' then v.started_at + (x.e ->> 'detail')::integer * interval '1 minute'
        when (x.e ->> 't') ~ '^[0-9]{1,9}$' and (x.e ->> 't')::bigint < 86400000 then v.started_at + (x.e ->> 't')::bigint * interval '1 millisecond'
        else coalesce(
          (select max(v.started_at + (r.e ->> 'detail')::integer * interval '1 minute')
           from jsonb_array_elements(v.events) with ordinality as r(e, rn)
           where r.rn < x.n and r.e ->> 'name' = 'return_visit' and (r.e ->> 'detail') ~ '^[0-9]{1,7}$'),
          v.last_seen_at)
      end,
      x.e ->> 'name'
    from vis v
    cross join lateral jsonb_array_elements(case when jsonb_typeof(v.events) = 'array' then v.events else '[]'::jsonb end) with ordinality as x(e, n)
    where x.e ->> 'name' not in ('open', 'idle', 'close')
    union all
    select a.user_id, a.first_at, r.watched_at, 'reel_viewed' from public.reel_progress r join accts a on a.user_id = r.user_id
    union all
    select a.user_id, a.first_at, r.updated_at, 'reel_viewed' from public.reel_progress r join accts a on a.user_id = r.user_id
    union all
    select a.user_id, a.first_at, r.watched_at, 'quiz_answered' from public.reel_progress r join accts a on a.user_id = r.user_id where r.quiz_answer is not null
  ),
  days as (
    select m.user_id, m.name, floor(extract(epoch from (m.at - m.first_at)) / 86400)::integer as day
    from moments m
    where m.at >= m.first_at
  ),
  per as (
    select
      d.user_id,
      bool_or(d.name = 'reel_viewed' and d.day = 0) as watched,
      bool_or(d.name = 'quiz_answered' and d.day = 0) as answered,
      bool_or(d.day = 1) as d1,
      bool_or(d.day = 7) as d7,
      bool_or(d.day = 30) as d30,
      bool_or(d.day between 1 and 7) as d1_7,
      bool_or(d.day between 8 and 30) as d8_30,
      bool_or(d.name = 'reel_viewed' and d.day = 1) as a1,
      bool_or(d.name = 'reel_viewed' and d.day = 7) as a7,
      bool_or(d.name = 'reel_viewed' and d.day = 30) as a30,
      bool_or(d.name = 'reel_viewed' and d.day between 1 and 7) as a1_7,
      bool_or(d.name = 'reel_viewed' and d.day between 8 and 30) as a8_30
    from days d
    where d.day between 1 and 30 or (d.day = 0 and d.name in ('reel_viewed', 'quiz_answered'))
    group by d.user_id
  ),
  payers as (
    select b.user_id from public.billing_events b where b.event = 'paid' and b.amount > 0 and b.user_id is not null
    union
    select p.user_id from public.purchases p where p.kind in ('topup', 'document') and p.amount > 0 and p.user_id is not null
  ),
  labelled as (
    select
      a.cohort_week,
      a.source,
      a.first_at + interval '2 days' <= now() as ok1,
      a.first_at + interval '8 days' <= now() as ok7,
      a.first_at + interval '31 days' <= now() as ok30,
      coalesce(p.watched, false) as watched,
      coalesce(p.answered, false) as answered,
      exists (select 1 from payers y where y.user_id = a.user_id) as has_paid,
      coalesce(p.d1, false) as d1,
      coalesce(p.d7, false) as d7,
      coalesce(p.d30, false) as d30,
      coalesce(p.d1_7, false) as d1_7,
      coalesce(p.d8_30, false) as d8_30,
      coalesce(p.a1, false) as a1,
      coalesce(p.a7, false) as a7,
      coalesce(p.a30, false) as a30,
      coalesce(p.a1_7, false) as a1_7,
      coalesce(p.a8_30, false) as a8_30
    from accts a
    left join per p on p.user_id = a.user_id
  )
  select
    l.cohort_week,
    l.source,
    count(*)::integer,
    count(*) filter (where l.watched)::integer,
    count(*) filter (where l.answered)::integer,
    count(*) filter (where l.has_paid)::integer,
    count(*) filter (where l.ok1)::integer,
    count(*) filter (where l.ok7)::integer,
    count(*) filter (where l.ok30)::integer,
    count(*) filter (where l.ok1 and l.d1)::integer,
    count(*) filter (where l.ok7 and l.d7)::integer,
    count(*) filter (where l.ok30 and l.d30)::integer,
    count(*) filter (where l.ok7 and l.d1_7)::integer,
    count(*) filter (where l.ok30 and l.d8_30)::integer,
    count(*) filter (where l.ok1 and l.a1)::integer,
    count(*) filter (where l.ok7 and l.a7)::integer,
    count(*) filter (where l.ok30 and l.a30)::integer,
    count(*) filter (where l.ok7 and l.a1_7)::integer,
    count(*) filter (where l.ok30 and l.a8_30)::integer
  from labelled l
  group by l.cohort_week, l.source
  order by l.cohort_week, l.source
$$;

-- Payers by the week (Monday, UTC) of their first payment: for each week since that first payment (week 0 = its first
-- 7 days), how many of them paid in it and how much (cents, per currency).
create or replace function public.retention_revenue(p_weeks integer default 12)
returns table (
  cohort_week date,
  week_index integer,
  currency text,
  payers integer,
  paying integer,
  revenue_cents bigint
)
language sql
stable
security definer
set search_path = ''
set jit = off
as $$
  with
  lim as (
    select (date_trunc('week', now() at time zone 'utc') - (least(greatest(coalesce(p_weeks, 12), 1), 52) - 1) * interval '1 week') at time zone 'utc' as since
  ),
  payments as (
    select b.user_id, b.at, b.amount::bigint as amount, lower(coalesce(b.currency, 'usd')) as currency
    from public.billing_events b
    where b.event = 'paid' and b.amount > 0 and b.user_id is not null
    union all
    select p.user_id, p.created_at, p.amount::bigint, lower(coalesce(p.currency, 'usd'))
    from public.purchases p
    where p.kind in ('topup', 'document') and p.amount > 0 and p.user_id is not null
  ),
  clean as (
    select y.user_id, y.at, y.amount, y.currency from payments y
    where not exists (select 1 from auth.users u where u.id = y.user_id and public.retention_owner_email(u.email))
  ),
  firsts as (
    select c.user_id, min(c.at) as first_at from clean c group by c.user_id
  ),
  cohort as (
    select f.user_id, f.first_at, (date_trunc('week', f.first_at at time zone 'utc'))::date as cohort_week
    from firsts f cross join lim
    where f.first_at >= lim.since
  ),
  sizes as (
    select c.cohort_week, count(*)::integer as payers from cohort c group by c.cohort_week
  )
  select
    c.cohort_week,
    floor(extract(epoch from (y.at - c.first_at)) / 604800)::integer as week_index,
    y.currency,
    s.payers,
    count(distinct y.user_id)::integer as paying,
    sum(y.amount)::bigint as revenue_cents
  from cohort c
  join clean y on y.user_id = c.user_id
  join sizes s on s.cohort_week = c.cohort_week
  group by c.cohort_week, 2, y.currency, s.payers
  order by c.cohort_week, 2, y.currency
$$;

-- Indexes the functions lean on (the rest already exist: visits by visitor and time, by IP, by user; reel_progress's
-- primary key leads with user_id). Only signed-in visits carry an email, so the owner check reads just those, from
-- the index alone.
create index if not exists visits_signed_in_idx on public.visits (email) include (visitor_id, ip) where email is not null;
create index if not exists billing_events_paid_idx on public.billing_events (user_id, at) where event = 'paid';
create index if not exists purchases_user_created_idx on public.purchases (user_id, created_at);

-- Server only, like every other function here.
revoke execute on function public.retention_owner_email(text) from public, anon, authenticated;
revoke execute on function public.retention_source(text, text, text) from public, anon, authenticated;
revoke execute on function public.retention_visitors(integer) from public, anon, authenticated;
revoke execute on function public.retention_accounts(integer) from public, anon, authenticated;
revoke execute on function public.retention_revenue(integer) from public, anon, authenticated;
grant execute on function public.retention_owner_email(text) to service_role;
grant execute on function public.retention_source(text, text, text) to service_role;
grant execute on function public.retention_visitors(integer) to service_role;
grant execute on function public.retention_accounts(integer) to service_role;
grant execute on function public.retention_revenue(integer) to service_role;
