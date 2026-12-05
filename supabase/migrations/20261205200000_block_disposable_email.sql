-- Temporary ("disposable") email addresses can't be used for an account.
-- Enforced in the database, where every account is made (email sign-up, the email code, Google, Apple, the admin API),
-- so going round the sign-up page doesn't get past it. The sign-up page asks /api/auth/email-check first, for a clear
-- message and to catch new temp-mail domains by their mail server (src/lib/blocked-email.ts).

create table if not exists public.blocked_email_domains (
  domain text primary key check (domain ~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$'),
  -- 'list': the published temp-mail lists (refreshed daily by the cleanup job); 'mx': spotted at sign-up because its
  -- mail is handled by a temp-mail service's server.
  source text not null default 'list' check (source in ('list', 'mx', 'manual')),
  added_at timestamptz not null default now()
);
-- Only the server (service role) and the functions below read it: no policies.
alter table public.blocked_email_domains enable row level security;
revoke all on public.blocked_email_domains from anon, authenticated;

-- True when any of these domains, or a domain they're under (a.b.mailinator.com → mailinator.com), is blocked.
create or replace function public.domains_blocked(p_domains text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from unnest(p_domains) as d(domain)
    cross join lateral (select string_to_array(lower(trim(trailing '.' from trim(d.domain))), '.') as p) s
    cross join lateral generate_series(1, coalesce(array_length(s.p, 1), 0) - 1) as g(i)
    join public.blocked_email_domains b on b.domain = array_to_string(s.p[g.i:], '.')
  );
$$;

-- Add domains to the block list (the daily list refresh, and domains caught by their mail server). Returns how many
-- were new.
create or replace function public.add_blocked_email_domains(p_domains text[], p_source text default 'list')
returns integer
language sql
security definer
set search_path = ''
as $$
  with ins as (
    insert into public.blocked_email_domains (domain, source)
    select distinct lower(trim(d)), p_source from unnest(p_domains) as d
    where lower(trim(d)) ~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$'
    on conflict (domain) do nothing
    returning 1
  )
  select count(*)::integer from ins;
$$;

revoke execute on function public.domains_blocked(text[]) from public, anon, authenticated;
revoke execute on function public.add_blocked_email_domains(text[], text) from public, anon, authenticated;
grant execute on function public.domains_blocked(text[]) to service_role;
grant execute on function public.add_blocked_email_domains(text[], text) to service_role;

-- New accounts, and changing an account's email, refuse a temp-mail address. Existing accounts are left alone: signing
-- in doesn't touch the email columns, so this never fires for them.
create or replace function public.reject_disposable_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.email is not null and public.domains_blocked(array[split_part(new.email, '@', 2)]) then
      raise exception 'Temporary email addresses can''t be used for an account.' using errcode = 'P0001', hint = 'disposable_email';
    end if;
  elsif (new.email is distinct from old.email and new.email is not null and public.domains_blocked(array[split_part(new.email, '@', 2)]))
     or (new.email_change is distinct from old.email_change and coalesce(new.email_change, '') <> '' and public.domains_blocked(array[split_part(new.email_change, '@', 2)])) then
    raise exception 'Temporary email addresses can''t be used for an account.' using errcode = 'P0001', hint = 'disposable_email';
  end if;
  return new;
end;
$$;
revoke execute on function public.reject_disposable_email() from public, anon, authenticated;

drop trigger if exists reject_disposable_email on auth.users;
create trigger reject_disposable_email
  before insert or update of email, email_change on auth.users
  for each row execute function public.reject_disposable_email();
