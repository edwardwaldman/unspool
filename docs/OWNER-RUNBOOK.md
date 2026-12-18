# Unspool owner runbook

One place for running Unspool day to day: every switch and how to flip it, the database changes waiting in pull
requests, the settings production needs, the scheduled jobs, how to merge and undo a change, how to read the owner
pages, the Supabase email templates, and a 15-minute weekly check.

- **Checked against:** production commit `e6ab78d` (live on Vercel since about 20:13 UTC on 17 Dec 2026) and the pull
  requests open that evening. Rechecked on 18 Dec, about 01:00 UTC: production is now at `db7359a` (live since about
  20:24 UTC on 17 Dec), which adds only an email-logo guide and image on top of `e6ab78d`, and three more pull requests
  (#24-#26) are open. When the code changes, a section here can go stale. Each section names the file it came from, so
  it can be checked again.
- **The open pull requests**, with their merge order, are in [`docs/PR-INDEX.md`](PR-INDEX.md).
- **Words used here:**
  - A **pull request** (PR) is a proposed change.
  - **Merging** it into `claude/blissful-brown-msfagf` (the production branch) puts it live within a few minutes.
  - A **preview** is a private test copy of the site that Vercel builds for each pull request.
  - A **migration** is a database change, kept as a `.sql` file in `supabase/migrations/`.

## Contents

1. [Switches and flags](#1-switches-and-flags)
2. [Database changes waiting in pull requests](#2-database-changes-waiting-in-pull-requests)
3. [Environment variables](#3-environment-variables)
4. [Scheduled jobs](#4-scheduled-jobs)
5. [Merging a pull request, checking it, rolling back](#5-merging-a-pull-request-checking-it-rolling-back)
6. [Reading the owner panel and the A/B page](#6-reading-the-owner-panel-and-the-ab-page)
7. [Supabase email templates after PR #11](#7-supabase-email-templates-after-pr-11)
8. [Weekly 15-minute check](#8-weekly-15-minute-check)

### Quick answers

| Something's wrong | Go to |
|---|---|
| The site broke right after a merge | [5.4 Rolling back](#54-rolling-back-when-production-breaks): Instant Rollback in Vercel, then ask Claude to look |
| Reels aren't being made | Owner panel → **AI services**: a red line names the service that's out of credit or has a bad key |
| Emails aren't arriving | Owner panel → **Deployment status** → **Send test**, then Resend → **Emails** for the delivery log |
| A price or a test looks wrong | `/owner/experiments` and [1.3](#13-ab-tests-publicexperiments) |
| You want to try a pipeline flag | [1.2](#12-reel-pipeline-flags-pipeline_flags): one flag at a time, check **Reel speed** a day later |

### How to run SQL (used throughout)

1. Open the Supabase dashboard and pick the Unspool project (`ydlfimhjvvxejdpjgxuv`).
2. Click **SQL Editor** in the left bar, then **New query**.
3. Paste the SQL and press **Run**. A change says "Success. No rows returned". A `select` shows a table.

Every switch below has a one-line SQL to see it, turn it on and turn it off. If you're unsure, run the `select` line
first: it only reads.

---

## 1. Switches and flags

| Kind | Where it lives | How you change it | How fast it takes effect |
|---|---|---|---|
| Open access (lift the 1-free-document limit) | `app_settings.open_access` | Owner panel, or SQL | Next page load |
| Reel pipeline flags (speed and quality experiments) | `app_settings.pipeline_flags` | SQL only | Within 30 seconds |
| A/B tests | `experiments` table | `/owner/experiments`, or SQL | Within 30 seconds |
| Lifecycle emails (arrives with PR #15) | `app_settings.lifecycle_emails` | SQL only | Next daily cleanup run (the 04:00 UTC hour) |
| "Ask a parent to pay" (arrives with PR #18) | `app_settings.parent_pay_enabled` | SQL only | Next page load |
| Quiz "Why", missed-question review, share card, study streak (arrive with PR #21) | `app_settings.engagement_flags` | SQL only | Within 60 seconds |
| Referral invites (arrive with PR #26) | `app_settings.referrals` | SQL only | Within 30 seconds (up to 5 minutes just after its migration is applied) |
| Limits and prices | Vercel environment variables | Vercel settings, then a redeploy | After the redeploy ([section 3](#3-environment-variables)) |

### 1.1 The settings row (`public.app_settings`)

There is exactly one row (`id = true`). Its columns (from `supabase/migrations/*app_settings*`, `*owner_networks*`,
`*pipeline_flags_timings*` and `*play_preview_launch*`):

| Column | What it does | Default | How to change it |
|---|---|---|---|
| `open_access` | **Off (normal):** every free account gets 1 document. **On:** anyone signed in can make more documents, and the "used your free document" banner is hidden. Daily upload caps and reel credits still apply. AI costs rise with use. | Off | Owner panel → **Open access** card → **Take the walls down** / **Put the walls back up**. SQL below. |
| `pipeline_flags` | The reel pipeline's switches ([1.2](#12-reel-pipeline-flags-pipeline_flags)). | `{}` (all defaults) | SQL only |
| `owner_ip_hashes` | Networks you've used recently, stored as salted hashes, never raw addresses. Test accounts made on them skip the per-network free limits for 7 days after you were last seen there. At most 5. Written automatically. | Empty | Don't edit. To forget them all (say, after using café wifi), run the SQL below. Your current network is added back on your next visit. |
| `play_preview_launched_at` | When the signed-out 5-second preview went live (15 Dec). `/owner/experiments` compares the same length of time before and after it. If it's empty, that card says "The launch time isn't recorded yet." | Empty | SQL below (the time is filled in for you) |
| `lifecycle_emails` | **Not live yet. Arrives with PR #15 and its migration.** On: the daily cleanup job sends the "Your reels are waiting" and "Pick up where you left off" emails. **Before turning it on**, read PR #15's "Owner decisions": the send window, a backlog in the first runs (up to 50 "pick up" emails a run), and adding these emails to the Privacy Policy (or sending them only to accounts that ticked product updates). | Off | SQL below. Only after PR #15 is merged and its migration is applied. |
| `engagement_flags` | **Not live yet. Arrives with PR #21 and its migration.** Four switches, each `true` or missing: `quiz_why` (a "Why:" line after each quiz answer), `quiz_review` (missed questions asked again at the end of the last reel), `share_card` ("Share what you learned" image card), `streak` (account study streak, one missed day a week forgiven). Anything but a literal `true` means off. | `{}` (all off) | SQL below. Only after PR #21 is merged and its migration is applied. |
| `parent_pay_enabled` | **Not live yet. Arrives with PR #18 and its migration.** On: a student who answers "No card" after leaving checkout can send a parent a pay link. Off: the box is hidden and every link stops working at once; nothing is deleted. | Off | SQL below. Only after PR #18 is merged and its migration is applied. |
| `referrals` | **Not live yet. Arrives with PR #26 and its migration.** On (`"enabled": true`): each account gets an invite link (`/i/<code>`) on a card in the Studio. A friend who makes a new account through it, and the person who invited them, each get `reward` free reels (default 3) once one of the friend's reels has been made, never at sign-up. At most `monthly_cap` rewards (default 10) per inviter per calendar month, Eastern time. Off: no card, no invite cookie, no reward, and `/i/<code>` goes to the home page. Anything but a literal `true` for `enabled` means off. **Before turning it on:** the Terms say arriving through a link earns no rewards, so they and the Privacy Policy need a referral section first (PR #26 explains). | `{}` (off) | SQL below. Only after PR #26 is merged, its migration is applied and the Terms are updated. |
| `updated_at` | When the row last changed. | | Automatic |

```sql
-- See everything (reads only)
select open_access, jsonb_pretty(pipeline_flags) as flags, play_preview_launched_at, updated_at from public.app_settings where id;

-- Open access on / off. Prefer the owner panel: it asks for a fresh Face ID or sign-in and logs the change. SQL doesn't.
update public.app_settings set open_access = true,  updated_at = now() where id;
update public.app_settings set open_access = false, updated_at = now() where id;

-- Forget your trusted networks
update public.app_settings set owner_ip_hashes = '{}', updated_at = now() where id;

-- Record the signed-out preview's launch. Only if /owner/experiments says "The launch time isn't recorded yet."
-- The time is when the production deployment of commit 8e3a74b (the preview) became Ready, per Vercel.
update public.app_settings set play_preview_launched_at = '2026-12-15 19:28:10+00' where id;

-- Lifecycle emails (only after PR #15 is merged AND its migration is applied)
update public.app_settings set lifecycle_emails = true  where id;
update public.app_settings set lifecycle_emails = false where id;

-- "Ask a parent to pay" (only after PR #18 is merged AND its migration is applied)
update public.app_settings set parent_pay_enabled = true  where id;
update public.app_settings set parent_pay_enabled = false where id;

-- Engagement switches (only after PR #21 is merged AND its migration is applied). One at a time:
update public.app_settings set engagement_flags = engagement_flags || '{"quiz_why": true}'::jsonb where id;
update public.app_settings set engagement_flags = engagement_flags - 'quiz_why' where id;

-- Referral invites (only after PR #26 is merged AND its migration is applied AND the Terms say so).
-- On, with 3 free reels each and at most 10 rewards per inviter a month; then off again, keeping the numbers:
update public.app_settings set referrals = '{"enabled": true, "reward": 3, "monthly_cap": 10}'::jsonb where id;
update public.app_settings set referrals = referrals || '{"enabled": false}'::jsonb where id;
```

### 1.2 Reel pipeline flags (`pipeline_flags`)

These switches change how reels are made: speed, cost and wording. The code reads them at most every 30 seconds on
each server (`pipelineFlags()` in `src/lib/settings.ts`). A missing flag means its default. If the read fails, every
flag is at its default too. Most defaults are "off", which means the behaviour from before the flag existed.

```sql
-- See which flags are set now (reads only)
select jsonb_pretty(pipeline_flags) from public.app_settings where id;

-- Turn a flag on (true), or give it a value. Change only the part in quotes.
update public.app_settings set pipeline_flags = pipeline_flags || '{"quiz_repair": true}'::jsonb where id;
update public.app_settings set pipeline_flags = pipeline_flags || '{"jit_ahead": 4}'::jsonb where id;
update public.app_settings set pipeline_flags = pipeline_flags || '{"voice_split_take": "half"}'::jsonb where id;

-- Back to the default: remove the flag
update public.app_settings set pipeline_flags = pipeline_flags - 'quiz_repair' where id;
```

The two flags that are **on by default** (`jit_reels`, `durable_timings`) are turned off with `false`
(`|| '{"jit_reels": false}'`) and back on by removing them (`- 'jit_reels'`).

Before you flip one, check the **Reel speed** card on the owner panel. Flip one flag at a time, then compare the card
a day later. Flags marked "A/B first" change what students see or hear. Their notes say to compare first (the reel lab
in `scripts/reel-lab/`).

**Model names.** Flags that pick a model take only `"opus"` (strongest, the default), `"sonnet"` or `"haiku"`
(fastest). Anything else is ignored and the default is used (`modelFor` in `src/lib/claude.ts`).

| Flag | What it does | Default | Values |
|---|---|---|---|
| `jit_reels` | Paid reels after the first few are made just ahead of the viewer instead of all at once, so reels nobody reaches aren't made yet. | **On** | `false` turns it off |
| `jit_first` | With `jit_reels`: reels made straight away, before anything is watched. | 3 | a whole number, 1-20 |
| `jit_ahead` | With `jit_reels`: reels kept ready beyond the furthest one reached. | 3 | a whole number, 1-20 |
| `durable_timings` | Saves each step's timing and token use to `pipeline_timings`. The **Reel speed** card is built from these. | **On** | `false` turns it off (the speed card then stops updating) |
| `lean_writer` | The writer skips the picture prompt and 3D scene when reels are flat and no video is made. | Off | `true` |
| `writer_no_thinking` | The writer answers without thinking first (only with the fastest writer model). | Off | `true` |
| `writer_structured_json` | The writer tries a request type the AI service currently refuses, which wastes one request per reel. Leave off. | Off | `true` |
| `writer_rules_first` | The writer's fixed rules (about 14,600 tokens) go first and are cached, so new uploads read them from the cache. `"1h"` keeps the cache an hour, which costs more to write. | Off | `true` or `"1h"` |
| `compact_json` | The writer and planner reply on one line: fewer tokens on reel 1's wait. A/B first. | Off | `true` |
| `reel_length_reminder` | Reminds the writer of the beat count and word limit at the very end. It was writing about 90 words where 42 were asked. | Off | `true` |
| `clean_trim` | Over-long reel lines are cut only where a sentence or clause ends, never mid-phrase. | Off | `true` |
| `reel_one_lean_fields` | Reel 1's writer isn't asked for a title or summary. The caption under reel 1 is built from its spoken lines instead, so the caption text changes. | Off | `true` |
| `reel_one_three_beats` | **Only once PR #8 is merged.** Reel 1 has 3 beats instead of 4. Lab tests showed no speed gain, so leave it off. | Off | `true` |
| `quiz_plausible_distractors` | Wrong quiz answers must be mistakes a real student would make. A quiz with a throwaway option ("none of the above") is sent back once. | Off | `true` |
| `quiz_repair` | A reel that fails only the quiz rules gets just its quiz rewritten, not the whole reel. Seen live: two full rewrites for a quiz made one reel 1 take 76 s instead of about 37 s. | Off | `true` |
| `content_check_low_effort` | The content check and the topic title run at low effort. `"no_thinking"` also turns thinking off. | Off | `true` or `"no_thinking"` |
| `content_check_alongside` | The content check runs at the same time as planning and writing. Nothing is shown, saved, charged or voiced until it passes. About 0.5 s sooner. | Off | `true` |
| `ocr_model` | Which model reads photos and scanned PDFs. | Opus | `"sonnet"`, `"haiku"`, `"opus"` |
| `ocr_no_thinking` | Photos and scans are read with thinking off: dense photos come about 4-6 s sooner. Compare first (`scripts/reel-lab/ocr-compare.ts`). | Off | `true` |
| `scan_first_pages` | A scanned PDF longer than this many pages has its first pages read first, and reel 1 is made from them while the rest is read. | Off | `true` (3 pages) or 1-10 |
| `scan_chunk_pages` | With `scan_first_pages`: pages per read for the rest of the scan. | 8 | 2-30 |
| `text_first_words` | A long text file has reel 1 written from its opening words only. The plan and later reels read everything. | Off | `true` (1,500 words) or 500-5000 |
| `research_model` | Which model researches typed topics (the quick pass too). | Opus | `"sonnet"`, `"haiku"`, `"opus"` |
| `quick_research_model` | Model for a free typed topic's quick research pass only. Untested with the lean search settings, so try a few topics first. | Same as `research_model` | `"sonnet"`, `"haiku"`, `"opus"` |
| `quick_research_lean` | A free typed topic's quick research asks for shorter notes (200-300 words), one web search and no thinking before it. `"no_thinking"` turns thinking off entirely. | Off | `true` or `"no_thinking"` |
| `quick_notes_from_knowledge` | A free typed topic's reel 1 notes come from what the model already knows, with no web search. Recent, niche, local or named-product topics still search. About 5 s sooner, but reel 1's facts then rest on the model's memory. A/B first. | Off | `true`, `"sonnet"` or `"opus"` |
| `known_notes_cap` | A lower length cap on those notes (they ran long, and reel 1 only uses the first idea). | Off (1,500 tokens) | `true` (480) or 250-1200 |
| `known_notes_lenient` | Those notes treat everyday science, how-things-work, history, life skills and general advice as known, which skips the web search (5-7 s sooner). Anything recent, priced, ranked, local or named still searches. | Off | `true` |
| `quick_draft_loose_fit` | Keeps a typed topic's quick reel 1 even when the full plan judged the topic's type or sensitivity differently, which saves about a 30 s rewrite. | Off | `true` |
| `early_reel_one` | A free typed topic's reel 1 is saved and paid for as soon as the plan's first reels stream in. `"quick"` saves it from the quick plan itself without waiting for the full research (about 25-35 s sooner). | Off | `true` or `"quick"` |
| `early_reel_one_files` | The same for files and pastes: the free reel 1 is saved and made as soon as its script is written. Free reel and owner test mode only. | Off | `true` |
| `early_reel_one_paid` | The same for paid accounts' reel 1 (one PDF waited 47 s for its plan with reel 1 already voiced). | Off | `true` |
| `one_shot_reel_one` | Reel 1 is written straight from the text, before the plan. The writer picks reels 1 and 2 itself. About 2 s sooner. For files, only together with `early_reel_one_files`. A/B first. | Off | `true` |
| `short_header` | With `one_shot_reel_one`: the two section notes are at most 12 words each. | Off | `true` |
| `reel_two_sees_reel_one` | Reel 2's writer sees what reel 1 said and doesn't teach it again. A/B first. | Off | `true` |
| `planner_no_thinking` | The planner answers without thinking (fastest planner model only), so its first reels arrive sooner. | Off | `true` |
| `plan_retry_keeps_reel_one` | A plan sent back only for its reel count keeps reels 1 and 2 word for word, so reel 1 isn't redone (seen live: +15 s). | Off | `true` |
| `plan_no_escalate` | A plan with too many reels stays on its own model for the third try and is cut to 15, instead of moving to the strongest (and slowest) model (12-52 s). | Off | `true` |
| `inline_process_start` | A document is processed in the request that started it, not a separate background job, which skips the job's start-up time. | Off | `true` |
| `prevoice_reel_one` | Reel 1's voice starts as soon as its script is written, while research and planning carry on. A draft that is dropped wastes one voice take. | Off | `true` |
| `voice_split_take` | Reel 1's voice is made in two halves at once: about 6 s instead of 10. `"half"` splits in the middle; it's slightly faster, but the second half reads 8-16% slower. | Off | `true` or `"half"` |
| `voice_while_writing` | Reel 1's main lines are voiced while the writer is still writing the quiz. Needs `prevoice_reel_one` and `voice_split_take` set to `true`. ElevenLabs only. | Off | `true` |
| `stream_reel_one` | Reel 1 starts playing once its first lines are voiced, not after the whole take. Not while reels are rendered as video. | Off | `true` or a number of lines |
| `voice_model` | The ElevenLabs model for every reel, for example `"eleven_v4_turbo"`: faster, half the characters billed, but a different read, so let your ear decide. Only ids that start with `eleven_`. | The `ELEVENLABS_MODEL` variable, else `eleven_v4` | an ElevenLabs model id |

Source: the `PipelineFlags` type in `src/lib/settings.ts`. All 43 flags in production's copy are read somewhere in
`src/`. `reel_one_three_beats` exists only on PR #8's branch.

### 1.3 A/B tests (`public.experiments`)

Five tests exist, one row each (from `supabase/migrations/20261214120000_experiments.sql` and
`src/lib/experiments-shared.ts`). Everyone outside a test, and everyone while it's paused, sees **control**: the
site as it was. Visitors are split 50/50 by a hash of their browser's visitor cookie, and keep the same side on every
device once signed in. You and your owner-test accounts are never counted.

| Key | What it tests | Control | Test | Decided by |
|---|---|---|---|---|
| `price_week` | Plus price after the trial | $3.99/week | $5.99/week | Revenue per exposed visitor |
| `card_note` | A line under the trial button | No line | "Card needed · $0 today, cancel anytime" | Trials started per paywall visitor |
| `paywall_once` | How often the wait paywall reopens | On every locked reel | Each reason at most once a minute | Trials started per exposed visitor |
| `loading_5s` | The loading card at 5 seconds | Steps tick for 8 s | At 5 s: reel 1's real title and hook, else "almost there" | Loading screens that turn into a watched reel |
| `paywall_headline` | Paywall headline | "N reels locked in this document" | "Don't stop now: N more reels in this document" | Trials started per paywall visitor |

**Live state on 17 Dec (from today's QA brief, not re-read from the database):** `price_week` is forced to **test**
($5.99/week for new customers) until `2026-12-23 04:59:59 UTC` (22 Dec, 11:59 PM ET). After that moment the test
switches itself off and new customers pay $3.99 again. Subscribers who signed up earlier stay at $3.99. The other four
rows' on/off state wasn't read in this run. Open `/owner/experiments` to see them.

**How to change a test.** On `https://www.unspool.cc/owner/experiments`, every button that changes the site for
everyone asks you to confirm first. The preview buttons only change your own browser, so they don't ask:

| You want | Press | What happens |
|---|---|---|
| Stop a test, everyone back to control | **Pause** | `enabled = false`. Results so far are kept. If a side was forced, the page still shows it as forced even though the site no longer uses it. Press **Unforce** too. |
| Start or restart a 50/50 split | **Resume** | `enabled = true`. The start date is set the first time. |
| Show one side to everyone | **Winner: control** or **Winner: test** | `forced_variant` is set. The panel always clears any end date: the choice lasts until you change it. |
| Stop forcing | **Unforce …** | Back to a 50/50 split if the test is on, or control for everyone if it's paused. |
| See a side yourself | **Preview on this browser: control / test** | Only your browser sees it, for 7 days. Never counted. |

> **Watch out with `price_week` before 23 Dec.** It's forced with an end date. Pressing **Unforce test** doesn't
> bring back $3.99 for everyone: if the test is on, visitors go back to a 50/50 split. Pressing **Winner: test**
> removes the end date, so $5.99 then lasts until you change it.
> - **To end $5.99 early:** press **Pause** first, then **Unforce test**. Everyone gets $3.99 from the Pause, and the
>   page says "Paused" once the forced side is cleared.
> - **To keep it past 23 Dec:** use the SQL below with a new date.

```sql
-- See every test (reads only)
select key, enabled, forced_variant, forced_until, started_at, updated_at from public.experiments order by key;

-- Pause / resume
update public.experiments set enabled = false, updated_at = now() where key = 'card_note';
update public.experiments set enabled = true, started_at = coalesce(started_at, now()), updated_at = now() where key = 'card_note';

-- Force a side until a date (the owner page can't set a date; after it, the whole test is off for everyone)
update public.experiments set forced_variant = 'test', forced_until = '2026-12-23 04:59:59+00', updated_at = now() where key = 'price_week';

-- Stop forcing and clear the end date
update public.experiments set forced_variant = null, forced_until = null, updated_at = now() where key = 'price_week';
```

Rules the code follows (`src/lib/experiments.ts`, `src/lib/experiment-results.ts`):

- `forced_until` works as an end date for the whole test. After it, the test is off for everyone, even if `enabled`
  is still true, and the A/B page says "Ended".
- Changes reach every server within 30 seconds.
- The owner page's queue suggests at most 3 tests at once, each on a different step of the funnel. Nothing enforces
  that.
- Next in the queue (`NEXT_EXPERIMENTS`): a trial with no card, a 1-day vs 3-day trial, and paywall timing. None of
  these exist as rows yet.

---

## 2. Database changes waiting in pull requests

**Rule of thumb:** a migration is applied by hand in the Supabase SQL Editor ([How to run SQL](#how-to-run-sql-used-throughout))
after its pull request is merged and the production deployment shows **Ready**. Merging never applies it.

All six pull-request migrations below are safe to apply after the merge. The code behind each one works or stays
switched off until the migration is in. None has been run on production (rechecked 18 Dec: none of their tables
exists there yet). The agents that wrote #10's, #15's and #26's files tried them on a throwaway local database, and
#6's, #15's, #18's, #21's and #26's files were applied together to one more throwaway database on 18 Dec without an
error.

Already done: production commit `e6ab78d` (the owner panel's **Agents** board) came with
`20261217200000_ops_board.sql`. It's already applied: Supabase's history lists `ops_board`.

| Item | File | Pull request | What it does | Notes |
|---|---|---|---|---|
| 1 | `supabase/migrations/20261217183000_perf_reels_status_updated_at.sql` | #6 (`qa/perf`) | Adds an index so status lookups on reels stop reading the whole table (about 140 ms a call). | Run this file **on its own**, never pasted together with another file: `create index concurrently` can't run inside a transaction. If the run is interrupted, the file explains how to check for an invalid index and redo it. |
| 2 | `supabase/migrations/20261217190000_visits_oauth_signups.sql` | #10 (`qa/growth`) | Google and Apple sign-ups also mark their visit as a sign-up (before, only email sign-ups did). Fixes the visits kept so far (90 days). | The owner panel works the same with or without it. This keeps the stored flag right for anything else that reads it. **Before applying it**, ask Claude to compare the live `track_visit` function with the repo's copy in `20261204150000_signup_source.sql` (a read-only check): this file replaces the whole function, so anything changed on the live one since then would be lost (PR #10's own note). |
| 3 | `supabase/migrations/20261217213700_lifecycle_emails.sql` | #15 (`qa/lifecycle`) | Adds the `lifecycle_emails` switch (off), a `profiles.time_zone` column, the `lifecycle_emails` log table and the function that claims each email before it's sent. | **Applying it sends nothing.** Emails start only when you turn the switch on ([1.1](#11-the-settings-row-publicapp_settings)). |
| 4 | `supabase/migrations/20261217201000_parent_pay_links.sql` | #18 (`qa/parent-pay`) | Adds the `parent_pay_enabled` switch (off) and the `parent_pay_links` table: server only, nothing granted to signed-in or signed-out users. | Applying it shows nobody anything until you turn the switch on. |
| 5 | `supabase/migrations/20261217200000_engagement_switches_study_days.sql` | #21 (`qa/engagement`) | Adds the `engagement_flags` switches (all off) and the server-only `study_days` table for the streak. | Applying it changes nothing anyone sees until you turn a switch on. **Its number is the same as production's `ops_board` file** (see below). |
| 6 | `supabase/migrations/20261217200000_referrals.sql` | #26 (`qa/referrals`) | Adds the `referrals` switch (off), the server-only `referral_codes` and `referrals` tables, and two server-only functions: one claims a friend's referral, one pays the reward. | Applying it shows nobody anything until you turn the switch on. **Its number is also the same as `ops_board`'s** (see below). |

Apply each one after its own pull request merges, in whatever order they merge: the six are independent of each
other. In the merge order in [`docs/PR-INDEX.md`](PR-INDEX.md), that's #10's file first, then #6's, #18's, #15's,
#21's and #26's.

**#21's and #26's files have the same number as production's `ops_board` file** (`20261217200000`). That doesn't
matter in the SQL Editor. The Supabase command-line tool keys migrations by that number, though, so rename both on
their branches before they merge, each to its own new number: for example #21's to `20261217200500_…` and #26's to
`20261217202600_…`. #15 had the same problem with #18 and has already renamed its file.

The other open pull requests add no migrations (checked with `git diff` against each branch's merge base: 17 Dec,
about 20:20 UTC, and again for all 26 open pull requests on 18 Dec, about 01:00 UTC). Pull requests opened later may
add more: [`docs/PR-INDEX.md`](PR-INDEX.md) has a "Migration" note for each one.

**How to apply one:**

1. On GitHub, open the file on the production branch (after the merge): **Code** → `supabase/migrations/` → the file →
   **Raw**. Select all and copy.
2. In the Supabase SQL Editor, use a **new query** for each file, paste, then **Run**.
3. Check it:
   - #6: `select indisvalid from pg_index where indexrelid = 'public.reels_status_updated_at_idx'::regclass;` should
     say `true`.
   - #15: `select lifecycle_emails from public.app_settings where id;` should say `false`.
   - #18: `select parent_pay_enabled from public.app_settings where id;` should say `false`.
   - #21: `select engagement_flags from public.app_settings where id;` should say `{}`.
   - #26: `select referrals from public.app_settings where id;` should say `{}`.

> **Don't use `supabase db push` on this project.** The migration history Supabase keeps doesn't match the files in
> the repo:
> - The history numbers were stamped when each change was applied, not taken from the file names. For example, the
>   experiments change is recorded as `20261214183154`; its file is `20261214120000_experiments.sql`.
> - Nine files have no history entry at all, though their changes are visibly there. For example, the rate-limit,
>   owner-audit, trial, unsubscribe and terms-acceptance tables exist.
>
> `db push` would treat every file as new. Paste files in the SQL Editor, as above. (The history was read on 17 Dec,
> and again on 18 Dec, with Supabase's migration list. Changes pasted in the SQL Editor don't show up in it.)

---

## 3. Environment variables

Vercel → project **unspool** → **Settings** → **Environment Variables**. After adding or changing one, redeploy
production (**Deployments** → the latest Production deployment → **⋯** → **Redeploy**). A running deployment keeps the
values it was built with, and so does a deployment you roll back to.

Names only. Values never go in this file or anywhere else in the repo.

### 3.1 What production has now

**Read from Vercel on 17 Dec 2026, and again on 18 Dec with the same result (names only)**:

| Set in Vercel | Production | Previews |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | yes |
| `ELEVENLABS_API_KEY` | yes | yes |
| `NEXT_PUBLIC_SITE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `TTS_PROVIDER`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`, `JOB_SECRET`, `CRON_SECRET`, `IP_HASH_SALT`, `NTFY_TOPIC` | yes | no |

**Previews don't have the database server key.** The code needs it for almost everything server-side
(`adminClient()` in `src/lib/supabase/admin.ts` refuses to start without it). So a preview proves the site builds and
its pages draw. It doesn't prove sign-in, uploads, the owner panel, payments or emails, which are checked on
production after the merge ([section 5](#5-merging-a-pull-request-checking-it-rolling-back)).

Once PR #9 is merged, previews also refuse signed-out visitors' cookies: with no salt or server key, nothing can be
signed, and the code now fails closed. Adding production secrets to previews would let unmerged code touch the live
database, so that's a decision for you, not a default.

### 3.2 Every variable the app reads

The required ones are needed for the site to work at all. "Missing" means not set in production on 17 Dec. These are
all 91 names the code in `src/` reads. The only new one in an open pull request is `ENGAGEMENT_SWITCHES` (#21). It's
for local development only: production ignores it, so don't set it in Vercel (checked 17 Dec, about 20:20 UTC, and
again for all 26 open pull requests on 18 Dec, about 01:00 UTC).

**Required (all set):**

| Variable | What it's for |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | The database and sign-in (public values, safe in the browser) |
| `SUPABASE_SERVICE_ROLE_KEY` | The database, server side. All app data goes through it. |
| `NEXT_PUBLIC_SITE_URL` | The site address used in emails, Stripe return links and push links |
| `ANTHROPIC_API_KEY` | Writing the reels |
| `ELEVENLABS_API_KEY` + `TTS_PROVIDER` | The reel voice. `TTS_PROVIDER` picks it: `elevenlabs`, `inworld`, `openai` or `none`. |
| `OPENAI_API_KEY` | The older voice. The code stops using it after 6 Jan 2027, when OpenAI's speech models shut down (`src/lib/tts.ts`). |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Payments, and Stripe's messages about them |
| `RESEND_API_KEY` | Every email the app itself sends. Supabase sends the account emails through its own SMTP settings. This is a sending-only key, so it can't call off an email already scheduled with Resend (PR #7 found this: a cancelled trial still gets its reminder). A full-access key would allow that, but can do more if it leaks: your call. |
| `JOB_SECRET` | Background jobs (making reels after the first) |
| `CRON_SECRET` | The two daily jobs ([section 4](#4-scheduled-jobs)) refuse to run without it |
| `IP_HASH_SALT` | Salting IP hashes for the abuse limits. With PR #9, a missing salt means a random one per server, never a built-in default. |

**Known missing, and worth setting:**

| Variable | What happens now | What setting it does |
|---|---|---|
| `OWNER_EMAILS` | **Missing.** The code falls back to a built-in owner list in `src/lib/owner.ts`, which is in this public repo. | Set it to your sign-in address(es), comma-separated. Owner access then comes from Vercel, and the built-in list can later be removed (PR #12 lists that as waiting on you). |
| `STRIPE_ACCOUNT_ID` | Missing. Checkout runs only if the Stripe account's name contains "Unspool" (`wrongStripeAccount()` in `src/lib/stripe.ts`). | Pins payments to one Stripe account id (`acct_…`). |

**Optional, and missing (each has a safe fallback):**

| Variable | Fallback when missing |
|---|---|
| `EMAIL_FROM` | Sends as `Unspool <hello@unspool.cc>` |
| `DEMO_REQUEST_TO` | Team demo requests go to the owner address(es) |
| `OWNER_UNLOCK_SECRET` | Face ID unlock cookies are signed with `JOB_SECRET` |
| `RECORD_TOKEN_SECRET` | Recording links are signed with the database server key |
| `RECORDER_URL`, `RENDER_SECRET` | **Download video is off**: it says "Video downloads aren't switched on yet." It needs the render worker in `worker/` running on its own server (see `worker/README.md`). |
| `RENDER_URL`, `FAL_KEY`, `REPLICATE_API_TOKEN`, `IMAGE_PROVIDER`, `FAL_IMAGE_ENDPOINT`, `VIDEO_RENDER`, `MUSIC_URL`, `MUSIC_VOLUME`, `FFMPEG_PATH`, `VIDEO_FONTS_DIR` | Reels play in the animated player. No MP4 files are made. |
| `ALERT_SMS_TO`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | Failure alerts go to the ntfy app only (`NTFY_TOPIC` is set) |
| `INWORLD_API_KEY`, `INWORLD_MODEL`, `INWORLD_VOICE_ID` | The standby voice stays off |
| `ANTHROPIC_WORKSPACE_ID` | Only needed if the reel-writing key wasn't made inside a workspace |
| `ANTHROPIC_MODEL`, `ANTHROPIC_EFFORT`, `ANTHROPIC_SCRIPT_MODEL`, `ANTHROPIC_SCRIPT_EFFORT` | The models and effort set in the code |
| `ELEVENLABS_MODEL`, `ELEVENLABS_VOICE_ID`, `OPENAI_TTS_MODEL`, `OPENAI_TTS_VOICE`, `OPENAI_TTS_SPEED` | The voice and model set in the code |
| `STRIPE_PRICE_PLUS`, `STRIPE_PRICE_PRO`, `STRIPE_PRICE_ULTRA` and the same with `_YEARLY` | Stripe prices are found or made from the amounts in the code |
| `STRIPE_TAX_CODE` | `txcd_10103000` |
| `SOCIAL_LOG_URL` | The owner panel's post stats read `social/log.json` from the autoposter branch on GitHub |
| `NEXT_PUBLIC_OWNER_EMAIL_HASHES` | The owner hash built into `src/lib/owner-client.ts` |
| `JOB_BASE_URL` | Jobs are sent to the production address |
| `VERCEL_AUTOMATION_BYPASS_SECRET` | Only for background jobs on protected preview deployments |
| `NEXT_PUBLIC_REEL_3D`, `REEL_3D` | Reels stay flat 2D |
| `REEL_LAB` | The reel lab page (`/dev/reel-lab`) stays hidden outside development |
| `TTS_SOURCE` | Voice use is logged as `reel` (scripts set `test`) |

**Limits and prices.** A missing value, or one that isn't a valid number, means the default (`src/lib/config.ts`,
`src/lib/plans.ts`):

| Variable | Default |
|---|---|
| `FREE_UPLOADS_PER_DAY` | 3 |
| `FREE_FIRST_DOCS_PER_NETWORK` | 6 (new free accounts' first documents per network per day) |
| `FREE_REELS_PER_NETWORK` | 30 a day |
| `FREE_QUEUED_PER_NETWORK` | 30 a day |
| `FREE_REELS_PER_DAY` | 3 |
| `FREE_REEL_INTERVAL_MIN` | 5 (minutes between free reels) |
| `SUBSCRIBER_UPLOADS_PER_DAY` | 40 |
| `TRIAL_UPLOADS_PER_DAY` | 8 |
| `RETRIES_PER_DOCUMENT_PER_DAY` | 10 |
| `MAX_REEL_ATTEMPTS` | 5 |
| `PRICE_PLUS_CENTS` / `PRICE_PRO_CENTS` / `PRICE_ULTRA_CENTS` | 399 / 599 / 2999 a week |
| `PRICE_PLUS_YEARLY_CENTS` / `PRICE_PRO_YEARLY_CENTS` / `PRICE_ULTRA_YEARLY_CENTS` | 15999 / 24999 / 149999 a year |
| `PRICE_TOPUP_CENTS` / `PRICE_TOPUP_M_CENTS` / `PRICE_TOPUP_L_CENTS` / `PRICE_TOPUP_XL_CENTS` | 249 / 649 / 1399 / 2999 |

The $5.99 Plus price is the `price_week` A/B test ([1.3](#13-ab-tests-publicexperiments)), not a variable.

**Set by Vercel or the build. Never set these yourself:** `NODE_ENV`, `VERCEL_ENV`, `VERCEL_URL`,
`VERCEL_GIT_COMMIT_SHA`, `VERCEL_PROJECT_PRODUCTION_URL` and `UNSPOOL_BUILT_AT` (`next.config.ts` stamps it).

**Not in Vercel:**
- The render worker (`worker/`) reads its own variables on its own server: `RENDER_SECRET`, `APP_ORIGINS`, `PORT`
  and a few limits.
- Scripts in `scripts/` read their own variables when run by hand.

---

## 4. Scheduled jobs

Defined in `vercel.json`. Times are UTC. They run only on the production deployment. Both jobs refuse to run unless
Vercel sends `CRON_SECRET`, which it does automatically.

The project is on Vercel's Hobby plan (its code notes say so). On Hobby, Vercel runs a job once a day at any moment
within its scheduled hour, so "04:17" can be anywhere from 04:00 to 04:59 UTC. Delivery is best effort, so a day's run can occasionally be missed or repeated. A repeated cleanup
does no harm. A repeated push run sends the day's notification again; on the phone it replaces the first (same tag).
The push job doesn't record what it sent.

| Job | When | What it does |
|---|---|---|
| `/api/cron/cleanup` | `17 4 * * *`: in the 04:00 UTC hour every day (about 11 PM ET in winter) | Deletes signed-out uploads never unlocked after 7 days. Trims old logs: the usage log after 3 days (an account's upload rows stay, stripped of IP hash and document link), rate-limit hits after 2 days, content strikes after 31 days, the visit log after 90 days. Refreshes the temp-mail domain block list. Removes stored files whose document is gone. Re-reads subscriptions Stripe never sent an update for. Adds missing voiceover to reels saved without it. |
| `/api/cron/push` | `43 20 * * *`: in the 20:00 UTC hour every day (about 3-4 PM ET in winter) | At most one push per account that turned on notifications: "Your free reel is ready" if a queued upload's turn has come, otherwise the "Daily refresh" nudge for accounts with reels. |

No open pull request changes `vercel.json` (rechecked for all 26 on 18 Dec), so no new job is coming. Pull requests
that change what the cleanup job does (the schedule itself stays the same):
- **#5** (`qa/email`) adds a retry for welcome emails that failed to send.
- **#15** (`qa/lifecycle`) adds the lifecycle emails step, which does nothing while its switch is off.

The two pull requests conflict in this file, so whoever merges second must keep both steps.

**Where to see them:** Vercel → **unspool** → **Observability** → **Schedules** → the **Cron Jobs** tab (Vercel docs,
"Managing Cron Jobs", read 17 Dec 2026). **View Logs** next to a job opens its runs in the logs. Don't run a job by
hand unless you mean it: it does the real work on production. **Disable Cron Jobs** on the same tab stops both jobs
until you turn them on again. Rollbacks keep that setting.

**After a rollback**, the jobs are the ones from the deployment you rolled back to (Vercel restores them with it).

---

## 5. Merging a pull request, checking it, rolling back

### 5.1 Before you merge

1. Open the pull request on GitHub and read its **How to check** and any **Before merging** notes.
2. Check [`docs/PR-INDEX.md`](PR-INDEX.md) for its place in the order and any conflicts.
3. Look at the checks at the bottom of the conversation tab:
   - **Vercel: Deployment has completed.** The preview built. Open **Visit Preview** from Vercel's comment. Previews are
     private: you need to be signed in to Vercel. Remember previews can't test anything that needs the database
     ([3.1](#31-what-production-has-now)).
   - **Typecheck and lint** (from `.github/workflows/ci.yml`, added by #6) and **Tests (Node 24)** / **Tests (Node 22)**
     (from `.github/workflows/tests.yml`, added by #13). Until #6 and #13 are merged, only those two pull requests run
     them. After that, a pull request runs them the next time its branch is updated. A red ✗ means don't merge yet:
     ask for a fix. No checks listed means none have run yet. That isn't a pass. Once both are merged, you can make
     them required: GitHub → **Settings** → **Branches** (or **Rules**). A red pull request then can't be merged by
     mistake.
4. If GitHub says **This branch has conflicts that must be resolved**, don't fix it in GitHub's web editor. Ask Claude to
   merge the production branch into that pull request's branch and resolve it. PR-INDEX says how each known conflict
   should be resolved.

### 5.2 Merge

1. Press **Merge pull request**, then **Confirm merge** (the default "Create a merge commit" is fine).
2. That push to `claude/blissful-brown-msfagf` starts a production deployment straight away. Vercel → **unspool** →
   **Deployments**: the newest **Production** row goes from Building to **Ready**, usually within a few minutes.
3. Merge **one pull request at a time**, and do the checks below before the next. If something breaks, you then know
   which change did it, and the rollback only undoes that one.

### 5.3 Checks after each merge (about 5 minutes)

1. **The site:** open `https://www.unspool.cc` in a private window. The home page loads; open a reel at `/r/demo`.
2. **Owner panel:** open `https://www.unspool.cc/owner` and check:
   - **Deployment status**: every line **ON**, except the optional ones (MP4 videos, text alerts) if you don't use
     them. The Stripe line names the Unspool account.
   - **AI services (reels)**: every service **WORKING**, with no red "Reels can't be made right now" line.
   - **Reel speed**: press **Refresh**. The last upload has a time, not "failed".
   - **Recent documents**: no new red `failed` entries.
3. **A/B page:** `https://www.unspool.cc/owner/experiments` loads, and the verdicts read as they did before.
4. **Runtime errors:** Vercel → **unspool** → **Logs**, filtered to errors (level Error) or 500 status codes, for the
   15 minutes since the deploy. On Hobby these logs only go back about an hour, so look soon after the deploy. A burst
   of new errors on one route means roll back.
5. **Do what the change does.** Each pull request's "How to check" says what to try. For example: upload a document
   (email PRs: use **Send test** under Deployment status), or sign in on a phone (auth PR).
6. **Apply its migration**, if it has one ([section 2](#2-database-changes-waiting-in-pull-requests)).

### 5.4 Rolling back (when production breaks)

Vercel's **Instant Rollback** points the site back at the previous production deployment in seconds, with no rebuild
(Vercel docs, "Performing an Instant Rollback", read 17 Dec 2026):

1. Vercel → project **unspool** → **Overview**. On the **Production Deployment** tile, click **Instant Rollback**.
   - Or: **Deployments** → the previous Production row → **⋮** → **Instant Rollback**.
2. Pick the previous deployment, check the domains listed (`www.unspool.cc`, `unspool.cc`), then **Confirm Rollback**.
3. Check the site and the owner panel again, as in 5.3.

Things to know:

- **On the Hobby plan you can only roll back to the deployment just before the current one.** The project's own notes
  say it's on Hobby. So roll back as soon as you spot the problem, before anything else is merged.
- **After a rollback, merges stop going live.** Vercel turns off automatic production updates until you undo it. To
  undo: **Overview** → **Manage** on the Production Deployment tile → pick the deployment to put live → **Confirm**.
- **Database changes aren't rolled back.** A migration you applied stays. The six in today's pull requests are safe
  with the older code: they only add things the older code doesn't read, and #10's keeps the same function signature.
- **Environment variables aren't re-read.** The rolled-back deployment keeps the values it was built with.
- **To undo a merge for good:** the merged pull request on GitHub has a **Revert** button. It opens a new pull request
  that removes the change. Merge that one and production redeploys without it.

---

## 6. Reading the owner panel and the A/B page

### 6.1 The owner panel (`https://www.unspool.cc/owner`)

Only your account sees it. Anyone else gets "page not found". Signed out, `/owner/unlock` signs you in with Face ID.

Actions that change things ask for a Face ID unlock, or a sign-in in the last 15 minutes, and are logged:

- Open access
- Giving someone a plan
- Deleting an account
- A broadcast
- Taking down a share link

The cards, top to bottom:

| Card | What it tells you | Worry when |
|---|---|---|
| Header: **Agents**, **Ad schedule**, **>_ Terminal** (desktop), **Refresh** | **Agents** (`/owner/ops`, added 17 Dec) is a live board of the work Claude runs for you: workflows, agents, pull requests, report emails and the agents' machine, refreshed every 15 s while open. Then the posting schedule; the whole panel on one screen; reload. | The Agents board not updating while agents are meant to be running |
| Clock | Your local time, plus Eastern time, which the day charts use | |
| **Paywall hits** | People who reached the paywall in the last 24 h and since the last deploy, how many tapped through, and the latest ones (each opens its visit) | The "Last:" time is red: nobody has reached the paywall in 12 hours, which can mean it's broken |
| **Sign-up → paywall → unlock** | The funnel from sign-up to paying. The card only appears once PR #10 is merged. | Under about 20 people, it's a hint, not a result |
| **Premium users** | How many paid, how many are on the free trial, the next payment due, and each subscriber with their status. If they cancelled, why. | **payment failed** (red), or "No payments coming" |
| **Credit purchases (top-ups)** | Top-up packs bought | |
| **Tests & experiments** | How many tests are running. Opens the A/B page. | |
| **Reel speed (upload to reel 1 playing)** | Average, median and slowest 10% against the 7-second goal, over 1, 7 or 30 days, by kind of upload and by step | The average creeping up week on week, or many "failed" |
| **AI services (reels)** | Whether each AI key works, and quota left where the service reports it, with links to top up | Anything but **WORKING**: reels can't be made |
| Counts | Accounts, Paying, Comped, Documents, Reels made | |
| **Test reels, one at a time** | Make reel 1 only, then the next on demand. Nothing is charged. | |
| **Deployment status** | Which parts are switched on (names of settings, never values). **Send test** sends one test email to the address you type; **Send a test alert to my phone** tests failure alerts. | Any required line **OFF**. "WRONG ACCOUNT" on Stripe. |
| **Open access** | The switch from [1.1](#11-the-settings-row-publicapp_settings), plus **Take down a link** for a reported reel | |
| **IP ↔ email lookup** | Who used an address, and where they came from | |
| **Where sign-ups came from**, **How people start**, visitors chart, **Newest, and where they came from**, **What people use** | Sources, first actions, visitors per day or hour (with posts marked), devices | |
| **Videos and their stats**, **Visitors from the posts** | The social posts and the visits they brought | |
| **What people did**, **Before they signed up**, **Accounts by address** | Visit trails, where people stopped before signing up, accounts sharing an address (shared ones in red) | Many accounts on one address can mean abuse. Schools are a normal exception. |
| **Accounts** | Every account: plan buttons (give a plan) and **Delete account** (asks first; can't be undone) | |
| **Recent documents** | Each upload's status and errors, and each reel's tries | Red `failed` entries with the same error |
| **Trial outcomes** | What happened after each trial | |
| **Broadcast** | Email every opted-in account (product news) or every account (service notices only). You must type `SEND`. | It goes to real people. Send yourself a **Send test** first. |
| **How IPs and emails are used** | The privacy explanation | |

### 6.2 The A/B page (`https://www.unspool.cc/owner/experiments`)

- **Top line:** how many tests are running and how many have a result. The page counts each person once, from their
  first exposure. You and owner-test accounts are left out. The range tabs (**1D**, **7D**, **30D**, **Since start**)
  change every number on the page.
- **Signed-out preview: before vs after:** the 5-second preview for signed-out visitors isn't a split test (everyone
  got it on 15 Dec). So this card compares the same length of time before and after the launch, up to 7 days each side,
  step by step from "Uploaded" to "Started a trial". The key row is **Signed up**. It needs
  `play_preview_launched_at` ([1.1](#11-the-settings-row-publicapp_settings)).
- **One card per test**, running tests first:
  - **The header line** gives the key, the status (running, paused or "winner forced"), the start date and the split,
    then "Decides on …": the number that decides the test.
  - **The verdict box** is what to read first:

    | Verdict | Meaning | What to do |
    |---|---|---|
    | **Too early to call** | Not enough people yet | Keep it running |
    | **Too early to call: test is ahead so far** | A lead, but too little data | Don't act on it |
    | **No clear winner yet** | Enough data, but the gap could be chance (or, for the price, the higher price loses significantly more buyers) | Keep it running, or end it |
    | **Winner: test** / **Winner: control** | Enough data, and the gap is unlikely to be chance | Press **Winner: …** to show it to everyone |
    | **Everyone sees test until …** / **Winner: … (set by you)** | You forced a side | |
    | **Paused** / **Ended** | Off, or past its end date. Everyone sees control. | |

  - **A call needs about 100 people and 10 trials on each side.** The loading test needs 100 loading screens on each
    side. "Unlikely to be chance" means p < 0.05.
  - **The price test is special:** it wins on revenue per person exposed, as long as it doesn't lose significantly more
    buyers.
  - **The table** lists each step of the funnel for control and test, with the deciding row highlighted.
  - **The daily chart** shows a bar for people exposed each day, with the darker part for those who started a trial or
    watched a reel.
  - **The small grey line** gives the exact rates and p-values.
  - **For `price_week`,** while the test is on, a Stripe line confirms both prices exist at $3.99 and $5.99 (✓). Opening
    the page creates the $5.99 price if it's missing; nothing is charged. A red ✗ means checkout can't charge that
    price: ask for a fix.
- **A forced test splits nobody.** While a side is forced (as `price_week` is until 23 Dec), nobody new is added to the
  results, so its table stops growing and its verdict shows the forced side. Once PR #23 is merged, its card instead
  compares the forced stretch with the same length of time just before it. That comparison is labelled "not
  randomized": other things change over time too.
- **PR #23 also adds** progress bars toward the call thresholds with an estimated "callable around" date, the chance
  test beats control next to each p-value, and guardrail rows that flag a downstream number getting worse.
- **Up next:** the queued test ideas.
- **`?view=terminal`** (link top right) shows the same page in the terminal look.

---

## 7. Supabase email templates after PR #11

Supabase sends the four account emails (sign-up code, sign-in, password reset, email change) from templates you paste
into its dashboard. The app can't change them itself. PR #11 (`qa/auth`) changes them so their buttons work in
whatever browser opens the email, and the sign-in email carries a 6-digit code. The source is
`scripts/auth-email-templates.mts`, which writes the four files in `brand/email/`.

**Before pasting:**

1. **PR #11 is merged and its production deployment is Ready.** PR #1 (Gmail dark mode) also changes these four files.
   - In the order in [`docs/PR-INDEX.md`](PR-INDEX.md), #1 goes in first. #11's catch-up merge then rebuilds the files
     with both changes, so you paste once, after #11.
   - If #11 goes in without #1, paste after #11. When #1 merges later, its four files are rebuilt; paste all four again
     then.
2. Supabase → **Authentication** → **URL Configuration** → **Site URL** is exactly `https://www.unspool.cc` (no slash at
   the end). The new buttons are built from it.

**Then paste, in this order:** Supabase → **Authentication** → **Emails** → **Templates** (called **Email Templates** in
older dashboards). For each one, open the template, set the **Subject**, switch the body to its **Source** (HTML)
view, paste the whole file and **Save**. To copy a file: on GitHub, open it on the production branch → **Raw** →
select all → copy.

| Order | Template | Subject | Body file | Why this order |
|---|---|---|---|---|
| 1 | **Magic link** | `Your Unspool sign-in code: {{ .Token }}` | `brand/email/magic-link.html` | PR #11's new "Email me a code instead" sends this email. Until it's pasted, people get the old email, which has a link but no code. Paste it together with the deploy. |
| 2 | **Reset password** | `Reset your Unspool password` | `brand/email/reset-password.html` | The reset link then works when opened from Mail after it was asked for inside an app's browser |
| 3 | **Change email address** | `Confirm your new Unspool email address` | `brand/email/change-email.html` | The same fix for email changes |
| 4 | **Confirm signup** | `Your Unspool code: {{ .Token }}` | `brand/email/confirm-signup.html` | Only the layout changed |

Type the subjects exactly, including `{{ .Token }}`: Supabase swaps it for the code.

**Check it:** in a private window, `/login` → **Email me a code instead**, with your own address. The email shows a
6-digit code. Typing it in the same window signs you in. Then ask for a password reset and open the email on another
device. After **Continue** it should land on `/reset`.

PR #11 notes that pasting the templates before its deploy breaks nothing: the live `/auth/confirm` and
`/auth/callback` already accept these links. Only the new "One more step" page for the first email-change link waits
for the deploy.

`docs/supabase-email-templates.md` still describes the templates from before PR #11 (the old Magic link subject).
PR #12 lists updating it as follow-up work on PR #11's branch. Until then, this section is the up-to-date list.

---

## 8. Weekly 15-minute check

Pick a fixed time, for example Monday morning.

| Minutes | Where | Check | If it's wrong |
|---|---|---|---|
| 2 | Owner panel → **AI services**, **Deployment status** | Everything **WORKING** / **ON**. Quota bars not near full. | Top up from the card's links. A bad key: make a new one, set it in Vercel ([3](#3-environment-variables)), redeploy. |
| 2 | Owner panel → **Reel speed** → **7D** | The average against the 7 s goal and against the week before. No pile of "failed". | Open **Recent documents** for the error. Ask Claude to look. |
| 2 | Owner panel → **Premium users** | No "payment failed". Read the cancellation reasons. | Stripe dashboard → the customer |
| 2 | `/owner/experiments` | Verdicts. Any **Winner** to make permanent? Any end date coming up (`price_week` ends 23 Dec 04:59 UTC)? | [1.3](#13-ab-tests-publicexperiments) |
| 2 | Errors for the week: ask Claude to "list the last 7 days of Vercel runtime errors" (Vercel keeps grouped error counts for 7 days, while Hobby's raw **Logs** tab only goes back about an hour) | No new error repeating hundreds of times | Ask Claude to look, with the route name |
| 1 | Vercel → **Observability** → **Schedules** → **Cron Jobs** → **View Logs** | Both jobs ran today | A missing run: check `CRON_SECRET` is still set, and that cron jobs aren't disabled |
| 2 | Supabase → **Advisors** (Security and Performance) | No new red items | Ask Claude to look |
| 1 | Resend → **Emails** / **Domains** | `unspool.cc` still verified. Few bounces or complaints. | A sudden spike in bounces: pause broadcasts and ask Claude |
| 1 | Stripe → **Payments**, **Disputes** | No new disputes. Failed payments look normal. | Answer disputes before their deadline |
| 1 | GitHub → **Pull requests** and [`docs/PR-INDEX.md`](PR-INDEX.md) | Nothing stuck waiting on you | Merge or close (not merging is fine) |

Once a month, also:

- Check that no secret has been pasted into the repo or a pull request.
- Remove Vercel environment variables nobody uses.
- Check Supabase → **Authentication** → **Rate Limits** against your sign-up volume.
