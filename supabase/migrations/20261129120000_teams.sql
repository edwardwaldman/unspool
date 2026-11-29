-- Unspool for Teams, version 1: a manager makes a team, invites people with a join link, assigns training spools
-- (their own documents), and sees each member's progress: reels watched and quiz answers.
-- All tables are server only (RLS on, no policies); every read and write goes through /api/teams, which checks
-- membership and roles.
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  owner_id uuid not null references auth.users (id) on delete cascade,
  join_code text not null unique,
  created_at timestamptz not null default now()
);
alter table public.teams enable row level security;

create table if not exists public.team_members (
  team_id uuid not null references public.teams (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('manager', 'member')),
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
create index if not exists team_members_user_idx on public.team_members (user_id);
alter table public.team_members enable row level security;

create table if not exists public.team_spools (
  team_id uuid not null references public.teams (id) on delete cascade,
  document_id uuid not null references public.documents (id) on delete cascade,
  added_by uuid references auth.users (id) on delete set null,
  added_at timestamptz not null default now(),
  primary key (team_id, document_id)
);
alter table public.team_spools enable row level security;

-- One row per person per reel: watched, and their quiz answer if they gave one.
create table if not exists public.reel_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  reel_id uuid not null references public.reels (id) on delete cascade,
  document_id uuid not null references public.documents (id) on delete cascade,
  watched_at timestamptz not null default now(),
  quiz_answer smallint,
  quiz_correct boolean,
  updated_at timestamptz not null default now(),
  primary key (user_id, reel_id)
);
create index if not exists reel_progress_doc_idx on public.reel_progress (document_id);
alter table public.reel_progress enable row level security;
