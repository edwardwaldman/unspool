-- A small sliding-window rate limiter (demo requests, the visit log, share pages, checkout, edits and refunds a day).
-- In-memory limits only covered one serverless instance; this one is shared and atomic.
create table if not exists public.rate_hits (
  key text not null,
  at timestamptz not null default now()
);
create index if not exists rate_hits_key_at_idx on public.rate_hits (key, at desc);
create index if not exists rate_hits_at_idx on public.rate_hits (at);
alter table public.rate_hits enable row level security;
revoke all on public.rate_hits from public, anon, authenticated;

-- Record one hit for p_key if fewer than p_limit happened in the last p_window_seconds. True when allowed.
create or replace function public.claim_rate(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  used integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('unspool.claim_rate:' || p_key, 0));
  select count(*) into used from public.rate_hits r
  where r.key = p_key and r.at > now() - make_interval(secs => p_window_seconds);
  if used >= p_limit then
    return false;
  end if;
  insert into public.rate_hits (key) values (p_key);
  return true;
end;
$$;
revoke all on function public.claim_rate(text, integer, integer) from public, anon, authenticated;

-- Nobody can call free_day_start from the browser (it was left executable by anon and authenticated).
do $$ begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'free_day_start') then
    execute (select string_agg(format('revoke all on function public.free_day_start(%s) from public, anon, authenticated', pg_get_function_identity_arguments(p.oid)), '; ')
             from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'free_day_start');
  end if;
end $$;
