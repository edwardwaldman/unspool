-- A/B tests: the experiments (owner turns them on/off or forces a winner without a deploy), each visitor's sticky
-- assignment, the assignment copied onto the profile, and the billing steps the results need.
create table if not exists public.experiments (
  key text primary key,
  name text not null,
  variants text[] not null default '{control,test}',
  enabled boolean not null default false,
  forced_variant text,
  started_at timestamptz,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint experiments_forced_valid check (forced_variant is null or forced_variant = any (variants))
);
create table if not exists public.experiment_assignments (
  experiment text not null references public.experiments(key) on delete cascade,
  visitor_id text not null,
  user_id uuid references public.profiles(id) on delete set null,
  variant text not null,
  assigned_at timestamptz not null default now(),
  primary key (experiment, visitor_id)
);
create index if not exists experiment_assignments_user on public.experiment_assignments (user_id) where user_id is not null;
alter table public.profiles add column if not exists experiments jsonb not null default '{}'::jsonb;
create table if not exists public.billing_events (
  id bigserial primary key,
  at timestamptz not null default now(),
  user_id uuid references public.profiles(id) on delete set null,
  event text not null,
  amount integer not null default 0,
  currency text,
  ref text unique
);
create index if not exists billing_events_user on public.billing_events (user_id, event);
alter table public.experiments enable row level security;
alter table public.experiment_assignments enable row level security;
alter table public.billing_events enable row level security;
revoke all on public.experiments, public.experiment_assignments, public.billing_events from anon, authenticated;
insert into public.experiments (key, name, note) values
  ('price_week', 'Plus price after the trial', 'control $3.99/week, test $5.99/week'),
  ('card_note', 'Card line under the trial button', 'control: none, test: "Card needed · $0 today, cancel anytime"'),
  ('paywall_once', 'Wait paywall frequency', 'control: reopens on every locked reel, test: each reason at most once a minute')
on conflict (key) do nothing;
-- Dec 15 2026: the loading-card and paywall-headline tests (added off; switched on after the deploy).
insert into public.experiments (key, name, note) values
  ('loading_5s', 'Loading card at 5 seconds', 'control: steps tick for 8 s; test: at 5 s reel N''s real title and hook, else "almost there"'),
  ('paywall_headline', 'Paywall headline', 'control: "N reels locked in this document"; test: "Don''t stop now: N more reels in this document"')
on conflict (key) do nothing;
-- Dec 15 2026: a forced arm (or the whole test) can end on its own; past forced_until everyone gets the site as before.
alter table public.experiments add column if not exists forced_until timestamptz;
