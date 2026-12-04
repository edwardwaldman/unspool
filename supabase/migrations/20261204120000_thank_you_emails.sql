-- Thank-you emails after a payment (a new paid subscription or a trial's first charge, a charged plan change, a top-up
-- pack). One row per payment, claimed before the email is sent so it goes out once: key is sub:<subscription id>,
-- change:<invoice id> or topup:<checkout session id>. A send that fails deletes its row so the next event retries.
create table if not exists public.thank_you_emails (
  key text primary key,
  kind text not null check (kind in ('subscription', 'change', 'topup')),
  user_id uuid references auth.users (id) on delete cascade,
  email_id text,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists thank_you_emails_user_idx on public.thank_you_emails (user_id);
alter table public.thank_you_emails enable row level security;
revoke all on public.thank_you_emails from public, anon, authenticated;
grant select, insert, update, delete on public.thank_you_emails to service_role;
comment on table public.thank_you_emails is 'Thank-you emails sent after payments, one per payment (see src/lib/thank-you.ts).';
