-- Applied on 2026-12-02/03 (additive only).
-- owner_audit: who did what in the owner panel (step-up actions, Face ID unlocks, passkeys added).
create table if not exists public.owner_audit (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  owner_id uuid,
  action text not null,
  target text,
  detail jsonb,
  ip_hash text
);
create index if not exists owner_audit_at_idx on public.owner_audit (at desc);
alter table public.owner_audit enable row level security;
revoke all on public.owner_audit from public, anon, authenticated;

-- One free trial per account (by subscription), checked whenever a trialing subscription syncs.
create table if not exists public.trial_users (
  user_id uuid primary key,
  subscription_id text not null,
  created_at timestamptz not null default now()
);
alter table public.trial_users enable row level security;
revoke all on public.trial_users from public, anon, authenticated;

-- A weekly plan upgraded mid-week: this period's pro-rata allowance (allowance_period = the period it's for).
alter table public.profiles add column if not exists allowance_override integer;
alter table public.profiles add column if not exists allowance_period text;

-- Addresses that used the unsubscribe link in owner broadcasts.
create table if not exists public.email_unsubscribes (
  email text primary key,
  at timestamptz not null default now()
);
alter table public.email_unsubscribes enable row level security;
revoke all on public.email_unsubscribes from public, anon, authenticated;
