-- What happens inside Stripe's checkout, from its webhooks: the funnel step the app can't see (Dec 2026 friction audit).
create table if not exists public.checkout_events (
  id bigserial primary key,
  at timestamptz not null default now(),
  event text not null,          -- submitted | declined | expired | completed
  kind text,                    -- trial | subscription | topup (from the session's metadata), when known
  user_id uuid,
  session_id text,
  detail text                   -- e.g. the decline code; never card details
);
create index if not exists checkout_events_at on public.checkout_events (at desc);
alter table public.checkout_events enable row level security;
-- No policies: only the service role (the webhook, the owner panel's server code) reads or writes it.
