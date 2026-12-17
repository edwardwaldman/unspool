-- One "No charge was made" email per account after an unfinished trial checkout expires (lib/checkout-nudge.ts).
alter table public.profiles add column if not exists checkout_nudge_sent_at timestamptz;
