-- "Ask a parent to pay" (src/lib/parent-pay.ts): a student without a card sends a link; whoever opens it pays for the
-- student's Plus at Stripe. Nothing uses this until the owner turns the switch on, after applying this file:
--   update public.app_settings set parent_pay_enabled = true where id;
-- and off again (links stop working at once, nothing is deleted):
--   update public.app_settings set parent_pay_enabled = false where id;
alter table public.app_settings add column if not exists parent_pay_enabled boolean not null default false;

create table if not exists public.parent_pay_links (
  id uuid primary key default gen_random_uuid(),
  -- SHA-256 of the link's random code: the code itself (the only way in) is never stored.
  code_hash text not null unique,
  user_id uuid not null references auth.users (id) on delete cascade,
  -- What the payer sees: the student's first name from their sign-in provider, or a masked email.
  shown_name text not null,
  -- The checkout the student backed out of: 'trial' (the free trial, if still open) or 'subscription' (Plus outright).
  kind text not null default 'subscription' check (kind in ('trial', 'subscription')),
  -- The student's price_week arm when the link was made (their account's stored arm wins when there is one).
  price_week text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  opened_at timestamptz,
  -- The last Stripe Checkout opened from it (an older one still open is expired first).
  checkout_session_id text,
  paid_at timestamptz,
  subscription_id text
);
create index if not exists parent_pay_links_user on public.parent_pay_links (user_id, created_at desc);

alter table public.parent_pay_links enable row level security;
-- No policies and no grants to the browser roles: only the service role (the app's server code) reads or writes it.
revoke all on table public.parent_pay_links from anon, authenticated;
grant select, insert, update, delete on table public.parent_pay_links to service_role;
