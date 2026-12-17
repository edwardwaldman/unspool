-- The owner panel's "Agents" page (/owner/ops): a live snapshot of the work Claude runs for the owner (workflows,
-- agents, pull requests, report emails, the agents' machine), pushed about once a minute by that machine and read by
-- the owner. One row (id = true). No customer data is stored here.
-- token_hash: sha256 (hex) of the ingest token the agents' machine holds. The token itself is never stored.
create table if not exists public.ops_board (
  id boolean primary key default true check (id),
  payload jsonb not null default '{}'::jsonb,
  token_hash text check (token_hash is null or token_hash ~ '^[0-9a-f]{64}$'),
  updated_at timestamptz not null default now()
);
insert into public.ops_board (id) values (true) on conflict (id) do nothing;

-- Server-only, like the other tables.
alter table public.ops_board enable row level security;
revoke all on table public.ops_board from anon, authenticated;
grant select, insert, update on table public.ops_board to service_role;
