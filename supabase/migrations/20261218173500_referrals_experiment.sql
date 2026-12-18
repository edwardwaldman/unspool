-- Dec 18 2026: card 14 of the owner's design PDF (invite a friend, PR #26) as an A/B test, added off. Control: no invite
-- card (the site as before); test: the Studio's invite card. Both this row and app_settings.referrals (the master
-- switch, PR #26's migration 20261217200700) must be on for new invites; a friend already recorded as invited is still
-- paid while the master switch is on. Called at 50 accounts per arm (lib/experiments-shared.ts MIN_EXPOSED_FOR).
-- The owner switches it on at /owner/experiments after the deploy (or: update public.experiments set enabled = true,
-- started_at = coalesce(started_at, now()), updated_at = now() where key = 'referrals').
insert into public.experiments (key, name, variants, enabled, note) values
  ('referrals', 'Invite a friend', '{control,test}', false, 'card 14. control: no invite card; test: the Studio invite card ("you both get N free reels"). Needs app_settings.referrals enabled too. Decided at 50 accounts per arm on accounts that brought a friend who signed up, with trials and payments per account as guardrails.')
on conflict (key) do nothing;
