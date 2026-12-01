-- One free trial per payment card, across accounts (src/lib/stripe.ts, oneTrialPerCard). Stores only Stripe's card
-- fingerprint (a hash Stripe gives for a card number; not the number, not usable to charge anything). Server-only:
-- RLS on, no policies, no grants to anon/authenticated.
create table if not exists public.trial_cards (
  fingerprint text primary key,
  user_id uuid references auth.users (id) on delete set null,
  subscription_id text,
  created_at timestamptz not null default now()
);
alter table public.trial_cards enable row level security;
revoke all on public.trial_cards from anon, authenticated;
