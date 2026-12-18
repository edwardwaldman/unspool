# Stop-the-bar reels: proposed slots (NOT queued)

Nothing in this folder is scheduled, queued or posted. These 8 reels sit here until the owner says go.
**Activating any of them needs the owner, or the posting session acting on the owner's own words.**
This plan only proposes where they could go.

## Rule: they replace, they never add

Each stop-bar reel takes one slot the posting session would fill anyway that day and replaces the regular ad in
that slot. Each day's total per platform stays exactly what it would have been.

What "usual" is (read on 17 Dec 2026, about 17:30 UTC):

| Platform | `per_day` in config (posting branch) | Live posts per day, 15 / 16 / 17 Dec (posted + scheduled, deleted left out) |
|---|---|---|
| TikTok | 3 | 3 / 4 / 4 |
| Instagram | 4 | 15 / 14 / 16 |
| YouTube | 3 | 12 / 12 / 12 |
| Facebook | 2 | 2 / 2 / 3 |

Sources: `social/log.json` on `claude/modest-ptolemy-wumgm8` (read-only, `git show FETCH_HEAD:social/log.json`, head
`a006c59a`), counted by `plan_date` and `platform`. The copy of `social/log.json` on this branch is older (config
2 / 2 / 2 / 1 a day, posts from 6 Dec only), so the posting branch is the one to go by. Today's counts (17 Dec) match
the posting session's report: Instagram 1 posted / 15 scheduled, YouTube 3 / 9, TikTok 1 / 3, Facebook 1 / 2.

## Proposed slots (times are America/New_York, the autoposter's timezone)

One stop-bar reel per platform every other day, so each one's 48 h score (`score_after_hours: 48`) comes in at about
the time the next one would go out on that platform. No hook repeats on a platform. Slot times are ones the posting
session already uses (TikTok 19:00, Instagram 19:30, YouTube 19:21, Facebook 16:30 all appear in the 16 to 17 Dec
schedule).

| Date | TikTok 19:00 | Instagram 19:30 | YouTube 19:21 | Facebook 16:30 |
|---|---|---|---|---|
| Fri 18 Dec | finals-week | exam-starts | all-nighter | mom-checks-grades |
| Sun 20 Dec | all-nighter | essay-collected | finals-week | 200-page-reading |
| Tue 22 Dec | mom-checks-grades | 200-page-reading | exam-starts | all-nighter |
| Thu 24 Dec | 200-page-reading | mom-checks-grades | essay-collected | finals-week |
| Sat 26 Dec | exam-starts | all-nighter | 200-page-reading | essay-collected |
| Mon 28 Dec | essay-collected | finals-week | mom-checks-grades | exam-starts |
| Wed 30 Dec | group-project | quiz-bell | group-project | quiz-bell |
| Fri 1 Jan | quiz-bell | group-project | quiz-bell | group-project |

Each cell replaces the regular ad in that slot; the day's total does not change. Files:
`social/stop-bar/stop-bar-<slug>.mp4`, with the caption, title, hashtags and platforms in `stop-bar-<slug>.json`.

Timing notes:
- The finals, exam and all-nighter hooks go first because most US finals end around 18 to 19 Dec. "Mom checks your
  grades" and "the 200-page reading" suit the break (grades post late Dec, reading lists come out). "Group project" and
  "quiz bell" are saved for the days before classes start again.
- Stop rule (proposed here, stricter than the autoposter): if a platform's first stop-bar post scores under 0.8 of that
  account's average at 48 h, stop the rest on that platform and give the slots back to regular ads. For reference, the
  autoposter itself drops a variant or a setting at under 0.8 of its parent or the champion only after 3 posts, and
  treats a format as weak under `weak_score` (0.7 in the posting branch's config).

## Things to decide before activating

1. **Family cooldown.** The autoposter keeps one ad family off a platform for 7 days (`family_cooldown_days: 7` on
   both branches). The JSON files mark all 8 as one family, `stop-bar`, because they are the same format with a
   different hook. Through the autoposter that means at most one stop-bar reel per platform per week (8 weeks for all
   8). The every-other-day table above only works as hand-scheduled, owner-ordered posts, or if the owner gives each
   reel its own family.
2. **Where they're added.** For the autoposter to pick them they need entries in `social/ads.json` (`eligible: true`)
   on the posting branch. This branch does not touch `ads.json`, `log.json` or the posting branch.
3. **Media URL.** The autoposter serves media from raw.githubusercontent.com pinned to a pushed commit. These files are
   on branch `social/stop-bar-batch`; the URL has to be pinned to whichever pushed commit holds them when they are
   activated.
4. **Tags and family for a timing challenge.** On the posting branch, all 62 ads in `social/ads.json` whose format
   notes call them a timing challenge have a family of their own each and the same owner-set `topic_tags`
   (studytok, learnontiktok, highschool, challenge, with pause-game tags on Instagram only), which replace the bank
   tags. The JSON files here use the bank's top 4 tags, which is what the autoposter posts for an ad without topic
   tags. Whether these reels get the timing-challenge topic tags, and one family or eight, is the owner's call.
5. **YouTube spam guard.** The posting branch's `decisions` log has a YouTube spam-guard entry from 17 Dec about
   01:40 UTC (12 to 3 a day for 72 h, flagged for the owner), which would overlap the 18 Dec YouTube slot. 17 Dec
   still shows 12 YouTube posts, so check whether the guard is on before the first YouTube stop-bar post.
