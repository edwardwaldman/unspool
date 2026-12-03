-- Trial notices: the confirmation sent when a free trial starts, and the reminder scheduled (with Resend) a few hours
-- before the first charge. reminder_email_id holds Resend's email id while the reminder is scheduled, so it can be
-- cancelled if the trial is cancelled; 'pending' while it is being scheduled, 'cancelled' or 'none' otherwise.
alter table public.trial_users add column if not exists confirmation_sent_at timestamptz;
alter table public.trial_users add column if not exists reminder_email_id text;
