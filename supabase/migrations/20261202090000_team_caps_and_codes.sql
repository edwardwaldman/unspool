-- Teams hardening (additive only).
-- 1. Join codes are 10 characters from an unambiguous alphabet (the old 6-digit codes could be guessed with a few
--    hundred free accounts). There were no teams when this was applied, so no stored code needed replacing.
-- 2. The 500-member and 5-team caps are enforced here, under a lock, so parallel requests can't each read
--    "499 members" and all get in.
alter table public.teams add constraint teams_join_code_format check (join_code ~ '^[A-HJ-NP-Z2-9]{10}$');

create or replace function public.team_members_cap() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('team_members:' || new.team_id::text, 0));
  -- Already in (a repeat join is an insert that does nothing): never refuse it.
  if exists (select 1 from public.team_members m where m.team_id = new.team_id and m.user_id = new.user_id) then
    return new;
  end if;
  if (select count(*) from public.team_members m where m.team_id = new.team_id) >= 500 then
    raise exception 'team_full' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.team_members_cap() from public, anon, authenticated;
create or replace trigger team_members_cap before insert on public.team_members for each row execute function public.team_members_cap();

create or replace function public.teams_owner_cap() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('teams_owner:' || new.owner_id::text, 0));
  if (select count(*) from public.teams t where t.owner_id = new.owner_id) >= 5 then
    raise exception 'team_limit' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.teams_owner_cap() from public, anon, authenticated;
create or replace trigger teams_owner_cap before insert on public.teams for each row execute function public.teams_owner_cap();
