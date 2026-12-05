-- Follow-up to 20261205200000_block_disposable_email.sql.
-- 1. The list can shrink: domains the published list drops (its mistakes) and anything under a never-blocked domain are
--    removed by the daily refresh (src/lib/blocked-email.ts), so a wrongly listed domain doesn't stay refused for good.
-- 2. Confirming an account counts too: a sign-up left unconfirmed from before its domain was listed can no longer be
--    confirmed into a working account (email code, resend, magic link or password reset all end in that confirmation).
-- 3. The domain is what follows the last "@" (the same as the server's own check), not the second "@"-separated part.

create or replace function public.email_domain(p_email text)
returns text
language sql
immutable
set search_path = ''
as $$
  select substring(p_email from '@([^@]*)$');
$$;

-- Remove rows: source 'list' rows missing from a complete published list (p_keep, null = don't), rows at or under a
-- never-blocked domain (p_never), and rows that are exactly a public suffix (p_exact, their subdomains stay). Returns
-- how many went.
create or replace function public.prune_blocked_email_domains(p_keep text[], p_never text[], p_exact text[] default '{}')
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  dropped integer := 0;
  exempt integer := 0;
  exact integer := 0;
begin
  -- A full list only (a short one means a cut-short download, not thousands of removals).
  if coalesce(array_length(p_keep, 1), 0) >= 1000 then
    delete from public.blocked_email_domains b
    where b.source = 'list'
      and not exists (select 1 from unnest(p_keep) as k(domain) where k.domain = b.domain);
    get diagnostics dropped = row_count;
  end if;
  if coalesce(array_length(p_never, 1), 0) > 0 then
    delete from public.blocked_email_domains b
    where exists (
      select 1 from unnest(p_never) as v(domain)
      where b.domain = lower(v.domain) or b.domain like '%.' || lower(v.domain)
    );
    get diagnostics exempt = row_count;
  end if;
  if coalesce(array_length(p_exact, 1), 0) > 0 then
    delete from public.blocked_email_domains b where b.domain = any (select lower(e) from unnest(p_exact) as e);
    get diagnostics exact = row_count;
  end if;
  return dropped + exempt + exact;
end;
$$;

revoke execute on function public.prune_blocked_email_domains(text[], text[], text[]) from public, anon, authenticated;
grant execute on function public.prune_blocked_email_domains(text[], text[], text[]) to service_role;

create or replace function public.reject_disposable_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.email is not null and public.domains_blocked(array[public.email_domain(new.email)]) then
      raise exception 'Temporary email addresses can''t be used for an account.' using errcode = 'P0001', hint = 'disposable_email';
    end if;
  elsif (new.email is distinct from old.email and new.email is not null and public.domains_blocked(array[public.email_domain(new.email)]))
     or (new.email_change is distinct from old.email_change and coalesce(new.email_change, '') <> '' and public.domains_blocked(array[public.email_domain(new.email_change)]))
     -- The first confirmation of an address that's on the list now.
     or (old.email_confirmed_at is null and new.email_confirmed_at is not null and new.email is not null and public.domains_blocked(array[public.email_domain(new.email)])) then
    raise exception 'Temporary email addresses can''t be used for an account.' using errcode = 'P0001', hint = 'disposable_email';
  end if;
  return new;
end;
$$;
revoke execute on function public.reject_disposable_email() from public, anon, authenticated;

drop trigger if exists reject_disposable_email on auth.users;
create trigger reject_disposable_email
  before insert or update of email, email_change, email_confirmed_at on auth.users
  for each row execute function public.reject_disposable_email();
