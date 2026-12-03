-- Applied 2026-12-03 (additive). Which Terms/Privacy version each account agreed to, and an evidence log of every
-- acceptance (when, how: sign-up form or the "We've updated our Terms" prompt, hashed network, browser).
alter table public.profiles add column if not exists terms_version text;
alter table public.profiles add column if not exists terms_accepted_at timestamptz;
create table if not exists public.terms_acceptances (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  version text not null,
  accepted_at timestamptz not null default now(),
  method text not null,
  ip_hash text,
  user_agent text
);
create index if not exists terms_acceptances_user_idx on public.terms_acceptances (user_id, accepted_at desc);
alter table public.terms_acceptances enable row level security;
revoke all on public.terms_acceptances from public, anon, authenticated;
