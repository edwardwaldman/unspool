-- NOT APPLIED. Written 2026-12-17 on branch qa/engagement; apply it on purpose, when the owner wants to try these
-- features. Additive only: the app runs the same before and after it. Until it is applied, every switch below reads as
-- off (src/lib/streak-switches.ts treats the missing column as "all off") and the account streak stays hidden (the API
-- answers { on: false } and the chip draws nothing).

-- 1. Switches for the learning and habit features, flipped here without a deploy (read at most every 60 s). Missing
--    keys mean off. Keys:
--      quiz_why (bool)     after a quiz answer: a tick or cross with the word, and a one-line "Why" taken from the reel
--                          itself (its own explanation, or the line the right answer came from)
--      quiz_review (bool)  quiz questions missed in a document come back at the end of its last reel
--      share_card (bool)   "Share what you learned" at the end of a document's reels: an image card with reel 1's
--                          title and the quiz score, linking to that reel's public page (/r/<slug>/card)
--      streak (bool)       an account study streak with one forgiven day a week (needs table 2 below)
--    e.g.  update public.app_settings set engagement_flags = engagement_flags || '{"quiz_why": true}' where id;
--          update public.app_settings set engagement_flags = engagement_flags - 'quiz_why' where id;
alter table public.app_settings add column if not exists engagement_flags jsonb not null default '{}'::jsonb;

-- 2. The days each account studied (watched a reel to its end or answered a quiz), as the calendar day in that
--    person's own time zone. Dates only: no reel, document, time of day or network address. Deleted with the account
--    (auth.users cascade). Read and written only by the server (service role).
-- No created_at column on purpose: an insert time would record the time of day of the first study each day.
create table if not exists public.study_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  primary key (user_id, day)
);
alter table public.study_days enable row level security;
revoke all on table public.study_days from public, anon, authenticated;
grant select, insert, delete on table public.study_days to service_role;
