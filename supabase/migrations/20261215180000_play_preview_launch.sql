-- Dec 15 2026: the signed-out 5-second preview shipped to every signed-out visitor (no A/B split). Its launch moment
-- (the deploy that shipped it) is kept here; the owner's /owner/experiments page compares the same length of time
-- before and after it (lib/preview-results.ts). Set once the deploy is live:
--   update app_settings set play_preview_launched_at = '<deploy time>' where id;
alter table public.app_settings add column if not exists play_preview_launched_at timestamptz;
