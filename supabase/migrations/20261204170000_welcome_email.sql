-- "Welcome to Unspool" email, sent once to each new account right after it signs up (src/lib/welcome-email.ts).
-- Claimed by setting this before sending, so two sign-in requests at once can't send it twice; a failed send clears
-- it again so the next sign-in retries. Only accounts made in the last day are ever claimed: accounts from before
-- this email existed never get it.
alter table public.profiles add column if not exists welcome_sent_at timestamptz;
comment on column public.profiles.welcome_sent_at is 'When the welcome email was sent (null: not sent). See src/lib/welcome-email.ts.';
