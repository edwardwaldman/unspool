-- Unspool for Teams is for enterprise accounts: only these (and the owner) can start a team. Everyone else joins
-- with a manager's invite link.
alter table public.profiles add column if not exists teams_enabled boolean not null default false;
