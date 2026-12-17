# Social log, Thu 17 Dec 2026 (QA run, posting area)

Nothing was posted, scheduled, queued, retried or deleted by this run. The posting branch
(`claude/modest-ptolemy-wumgm8`) was only read, never written.

## Today's posts (plan_date 2026-12-17)

As reported by the posting session at about 17:22 UTC, with no retries:

| Platform | Posted | Scheduled |
|---|---|---|
| Instagram | 1 | 15 |
| YouTube | 3 | 9 |
| TikTok | 1 | 3 |
| Facebook | 1 | 2 |

A read-only check of `social/log.json` on the posting branch (fetched about 17:31 UTC, head `a006c59a`) shows the same
numbers. Instagram also has 5 entries marked `deleted` for today; they are not counted above.

## What was made

8 new "stop the bar on green" study-panic reels, all made by a new generator, `scripts/social/stop-bar.mjs`
(ffmpeg only: no paid APIs, no ElevenLabs, no vidIQ, no AI voice).

Every reel has a big hook at the top, a timing bar (red zone in coral, a small green zone in lime) with a marker
sliding back and forth and a 10-second countdown ("EXAM STARTS IN 0:10"). The first STOP is a near miss
("SO CLOSE", 16 px short of or past the green). The second, faster try lands in the middle of the green
("NAILED IT", "0:02 TO SPARE"). It ends on the payoff "Turn your notes into reels: unspool.cc". The look is flat
brand colours (`#0f1d18`, `#152820`, `#d3f05a`, `#ff8b6c`, `#e9f0e4`), square corners and brand fonts (Unbounded 700,
Instrument Sans 600, Syne 800 for the wordmark). All visuals and wording are our own. The audio is synthesized
from lavfi sources: ticks while the marker moves, a low pulse, a thump on each STOP, a buzz on the miss, a
two-note ding on the hit, pink-noise whooshes on the transitions and a soft chime under the payoff.

| File | On-screen hook |
|---|---|
| `social/stop-bar/stop-bar-exam-starts.mp4` | Stop the bar on green before the exam starts |
| `social/stop-bar/stop-bar-essay-collected.mp4` | Stop the bar on green before the teacher collects the essay |
| `social/stop-bar/stop-bar-group-project.mp4` | Stop the bar on green before the group project is due |
| `social/stop-bar/stop-bar-quiz-bell.mp4` | Stop the bar on green before the quiz bell rings |
| `social/stop-bar/stop-bar-200-page-reading.mp4` | Stop the bar on green before you open the 200-page reading |
| `social/stop-bar/stop-bar-mom-checks-grades.mp4` | Stop the bar on green before mom checks your grades |
| `social/stop-bar/stop-bar-finals-week.mp4` | Stop the bar on green before finals week hits |
| `social/stop-bar/stop-bar-all-nighter.mp4` | Stop the bar on green before the all-nighter starts |

Each has a `stop-bar-<slug>.json` next to it with the title, captions (short form and Instagram), the ready-built
text for TikTok, Instagram, YouTube (with title) and Facebook (with title), the hashtags and the platforms. They are
built the way `scripts/social/autoposter.mjs` builds a champion post (hook from the caption, YouTube hook from the
title, standard length, CTA line). The hashtags are the top 4 `use_in_posts` tags per platform from
`social/tag-bank.json`; Facebook uses the Instagram list. The tag bank is the same on this branch and the posting
branch:

- TikTok: #studytok #studytips #study #studying
- Instagram and Facebook: #studytips #study #college #collegehacks
- YouTube: #studytips #study #studymotivation #studentlife

Every file is marked `"status": "not_queued"` and `"family": "stop-bar"`.

## QA results

Command: `node scripts/social/stop-bar.mjs --frames <dir>`. The full results are in `social/stop-bar/qa.json`.

| Reel | Bytes | Video | Audio | Text box over all 450 frames (x / y) | Frames without text | Blank frames | Audio mean / peak |
|---|---|---|---|---|---|---|---|
| exam-starts | 575,799 | 1080x1920, 30 fps, H.264 High, yuv420p, 15.0 s | AAC 44.1 kHz stereo | 118–959 / 261–1459 | 0 | 0 | -25.7 / -4.8 dB |
| essay-collected | 609,008 | same | same | 105–977 / 262–1459 | 0 | 0 | -25.7 / -4.8 dB |
| group-project | 601,396 | same | same | 103–977 / 261–1459 | 0 | 0 | -25.7 / -4.8 dB |
| quiz-bell | 571,432 | same | same | 118–959 / 261–1459 | 0 | 0 | -25.7 / -4.8 dB |
| 200-page-reading | 600,548 | same | same | 102–978 / 261–1459 | 0 | 0 | -25.7 / -4.8 dB |
| mom-checks-grades | 576,501 | same | same | 104–977 / 261–1459 | 0 | 0 | -25.7 / -4.8 dB |
| finals-week | 570,865 | same | same | 118–959 / 261–1459 | 0 | 0 | -25.7 / -4.8 dB |
| all-nighter | 583,432 | same | same | 94–985 / 261–1459 | 0 | 0 | -25.7 / -4.8 dB |

How each check works:
- **ffprobe:** size, frame rate, codecs, pixel format, duration and the audio stream. All 8 are 1080x1920, 30/1,
  h264 High yuv420p, AAC, 15.0 s, about 0.57 to 0.61 MB each (4.5 MB for all 8, against the 4 MB per file limit).
- **Text safe area:** the same filter graph is rendered with only the text (white on black). The `bbox` filter
  measures every frame. The union over all 450 frames sits inside x 60..1020 and y 220..1500 for all 8 reels, and
  every frame has text.
- **Blank frames:** `signalstats` reads the brightest pixel of every frame of the encoded file. The background
  alone is about 38. The dimmest frame of any reel still peaks at 159, so no reel has a blank frame.
- **Audio:** `volumedetect` gives a mean of -25.7 dB and a peak of -4.8 dB, so the track is not silent and does
  not clip.
- **Visual check:** frames at 1 s, the near miss (5.2 s), the middle (7.5 s), the hit (10 s) and the end
  (14.9 s) were extracted as PNGs and looked at for every reel. The text is legible, nothing is cut off, the miss
  sits clearly outside the green, the hit sits in the middle of the green, and the payoff and URL are readable.
  The PNGs were kept outside the repo to keep it small.
- **Determinism:** the full batch was rendered twice. All 8 files came out byte-identical; the sha256 values are in
  `qa.json`.
- **Render-once rule:** no reel failed, so none was re-rendered and **none was dropped**.

One change came from the visual check: in the first test render the marker and its outline covered most of the
green zone on the hit frame. The marker was narrowed (24 to 16 px) and the green zones widened by 26 px before the
real batch was rendered.

## Skipped, and why

- **Posting or queueing anything.** The posting session owns today's posts and the queue, and activating these
  needs the owner (or the posting session acting on the owner's own words). `social/stop-bar/QUEUE-PLAN.md`
  proposes slots from 18 Dec that replace existing slots, so each day's total stays the same. Nothing is scheduled.
- **The original "stop before exam" generator.** It is not in the repo: `git grep stop-before-exam` finds nothing
  at `bad4a10`, and there is no such file under `brand/social`. This generator is new and original. It does not
  copy that ad or any other creator.
- **`social/ads.json`, `social/log.json`, `social/ad-ranking.json`.** Not changed. They are out of this run's
  scope and are the posting session's state.
- **Tag research.** The tag bank is stale (`checked_on` 2026-12-06, `refresh_due` 2026-12-13). It was used as it
  is. A refresh needs the YouTube API key and belongs to the posting session.
- **Not tested:**
  - How the reels look under each app's own overlays (caption, buttons, progress bar) on a real phone.
  - Whether each platform's upload accepts the files. That needs a real upload, which this run must not do.
- **All 8 use the same timeline,** so they share the same audio bed and pacing. Only the hook, the countdown
  label, the green-zone position and the speeds change. If the format works, a later batch could vary the timing.

## Review (second pass, about 17:55 UTC)

A second pass re-checked this batch and fixed four small things. Nothing was posted or queued.

- **Re-checked:** a fresh render of all 8 gave the same sha256 for every mp4 as `qa.json`. On the encoded files,
  nothing at all (text or shapes) is drawn outside x 60..1020, y 220..1500: the brightest pixel there is 37 on every
  frame, the background level. Typecheck and lint are clean.
- **Fixed, `QUEUE-PLAN.md`:** every weekday in the table was one day off (18 Dec 2026 is a Friday, not a Thursday).
  The stop rule no longer says 0.8 is the autoposter's own threshold: that is its 3-post rule for variants and
  settings, and its weak-format line is `weak_score` 0.7. The plan also notes the posting branch's timing-challenge
  conventions (own family per ad, owner-set topic tags) and its YouTube spam-guard entry, for the owner to weigh.
- **Fixed, 200-page-reading caption:** the Instagram and Facebook text said "skip the 40-page read" under a
  200-page hook; it now says "skip the 200-page read". The generator was changed and the JSON regenerated; the mp4
  came out byte-identical, so `qa.json` still holds.
- **Fixed, generator QA:** the text and blank-frame checks passed when they had parsed no frames at all (for example
  under an ffmpeg whose log lines look different): no measured frame read as "inside the safe area, no blank frame".
  Each check must now have measured all 450 frames. With a test double that reformats the bbox log lines, the old
  script passed the reel and the new one fails it, re-renders once and drops it. With the real ffmpeg, the reel passes
  as before and its mp4 is unchanged.
