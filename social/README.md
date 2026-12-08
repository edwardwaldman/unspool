# Social autoposter

Posts Unspool's own ads to TikTok, Instagram, YouTube Shorts and the Facebook Page through Ayrshare (LinkedIn switches on
by itself once it is linked; X is switched off by the owner: no API credits), tests one thing per post, pulls analytics
at 6 h, 24 h, 48 h and 7 days, scores every post against that account's own rolling average, makes new versions of our
best ads, and answers comments.

| File | What it is |
|---|---|
| `scripts/social/autoposter.mjs` | The script (commands listed at the top of the file). |
| `scripts/social/variants.mjs` | Makes variants of our ads (hook card, cold open, first frame, tighter cut, caption), hosts them on Ayrshare and checks each one plays through. |
| `scripts/social/tag-research.mjs` | Hashtag research (YouTube API), trend research (`trends`, `trends --set animated`) and `classify` (animated or live-action). |
| `scripts/social/trend-sheets.py` | Thumbnail contact sheets of a trends file's source videos, to check by eye whether a trend is animated. |
| `social/ads.json` | Every ad: file, title, captions with hashtags removed, `format`, `series` and `poll`, `voice`, and whether it is usable. |
| `social/variants.json` | Every variant: parent ad, what changed, hook text and style, hosted URL, check result, posts. |
| `social/hooks.json` | Hook options per ad, each tied to the moment in the ad that pays it off; `winning` holds promoted hooks. |
| `social/trend-ads.json` | New ads made from trends, with their trend, sources, checklist and approval. |
| `social/trends/<date>.json` | Daily trend research (real organic videos, views, dates); `<date>-animated.json` is the animated-only search. |
| `social/ideas/<date>.md` | The 5 weekly ideas for the owner to film. |
| `social/daily/<date>.md` and `.html`, `social/reports/<date>.html` | Daily report (emailed every morning) and Monday report. |
| `social/tag-bank.json` | Hashtags seen on several popular organic study videos in the last 30 days, each with its sources. |
| `social/ad-ranking.json` | Every usable ad ranked against each account's own average, plus results by format, variants and throttle checks. |
| `social/log.json` | Every post, its checkpoints and score, the winners per platform, breakouts, decisions and their reasons, comments handled, follower snapshots. The owner panel reads this file from this branch. |

## The daily cycle

The owner, 2026-12-07: "do this plan, post, analysis, change plan, post, check trends cycle every day; report to me what
worked, what didn't, how many you posted every day". Three runs a day (America/New_York), each ending with a commit and
push of `social/` so the next run and the owner panel see what happened:

| When | Steps |
|---|---|
| 05:05 morning: analysis, plan, report | `status`, `sync`, `collect`, `snapshot`, `backfill`, `rank`, `plan` (today's posts), variants if the story or experiment slots run short, `daily --send --to <owner>` |
| 13:10 midday: analysis, change plan | `sync`, `collect`, `rank`, `replan` (below), `comments` |
| 20:10 evening: check trends | `sync`, `collect`, trends (`tag-research.mjs trends` and `trends --set animated`, classified by eye), new trend ads from animated trends, `comments` |

```bash
node scripts/social/autoposter.mjs status     # accounts, how Instagram is linked, LinkedIn auto-on, plan usage
node scripts/social/autoposter.mjs sync       # live status + URLs; tags live YouTube descriptions with the post code
node scripts/social/autoposter.mjs collect    # analytics at 6 h / 24 h / 48 h / 7 d, scores, breakouts
node scripts/social/autoposter.mjs snapshot   # follower and view totals
node scripts/social/autoposter.mjs rank       # ranking, by-format results, variant results, volume decisions
node scripts/social/autoposter.mjs plan       # schedule today's posts (originals, queued ads and variants)
node scripts/social/autoposter.mjs replan     # midday: swap later posts in formats doing badly today; push breakouts
node scripts/social/autoposter.mjs comments   # comments that still need an answer
node scripts/social/autoposter.mjs daily --send --to <owner address>   # the daily report, emailed
```

`daily` writes `social/daily/<date>.md` and `.html` and, with `--send --to`, emails it through Resend (the address is
passed on the command line, never stored in the repo). It has: posts per day for the last 7 days on each platform
(live, failed, by hand; today = planned), how many went out yesterday, what worked and what didn't (posts from the last
3 days at their latest checkpoint against the account's average; TikTok and YouTube 6 h readings that look stuck are
left out as "too early to tell"), results by format on each platform, every change of plan in the last 24 h, the
trends check (new and dropped trends), breakouts, the spam guard, today's posts, followers and what needs the owner.

`replan` changes the rest of the day from how each format is doing on each platform: a later post (1 h+ away) in a
format scoring under `weak_score` (0.7x) there is swapped for an ad from a format that isn't weak, in the same slot (at
most 2 per platform a run), and a breakout from the last 24 h that hasn't reached a platform takes that platform's next
untested or experiment slot. A format's score is its posts' latest checkpoint in the last 36 h (2+ posts), else its
score on that platform in `ad-ranking.json` (3+ posts). The day's count never changes; queued ads (owner uploads, a
series part people are waiting for), breakouts, story slots and new trend ads are never touched. The new post is
scheduled before the old one is cancelled, and every swap is logged in `decisions` with its numbers. `replan --dry`
shows the swaps without making them.

The scheduled runs fire into the Claude session that set them up (it can push to this branch); a fresh scheduled
session can only push once the owner adds the repository to that scheduled task. `sync` also adds to the log any post on
Ayrshare from the last 3 days that carries our "autoposter" note but isn't in the log (made by a run that couldn't save
its log), marking queued ads and breakouts as done for that platform, so a run that couldn't push never causes a post
to go out twice.

Answer each comment with `reply`, or mark it with `ignore` or `escalate` (billing, refunds, press, schools or companies,
safety, legal). Replies sound like a real person running a teen creator account, not a brand (the owner, 2026-12-06,
about "Counting that as a vote for B... Whichever of A or B gets the most votes decides Part 4": "these aren't right"):
2-10 words, casual, react to what they said ("B gang 📸 part 4 soon", "say less 👀", "😭 ok but A or B?"). Never "vote
noted", "thanks for watching", poll rules or links (unless someone asks where to get the app). On a series part
(`series_poll`), reply to at most 5 votes per post per run and `ignore` the rest as counted. An ad with
`comment_keyword` in ads.json (Every Student's Problem: "comment REELS if you want it") promised the app to whoever
comments that word: those comments carry `keyword_ask` and always get a reply, a few fresh casual words ending in its
`link` ("say less 👉 unspool.cc"; the tagged /go link on YouTube and Facebook). Commit `social/` after every run.

An AI-made video (ads.json `ai_generated: true`, e.g. the owner's "AI kid reel", Every Student's Problem) carries each
platform's own AI label when it is posted, retagged or refiled: YouTube's altered or synthetic content disclosure
(`youTubeOptions.containsSyntheticMedia`), TikTok's "Creator labeled as AI-generated" (`tikTokOptions.isAIGenerated`),
and since 2026-12-07 Instagram's and Facebook's "AI info" label (`instagramOptions.isAIGenerated`,
`faceBookOptions.isAIGenerated`; Ayrshare added them on 2026-08-06 and 2026-12-01, and Instagram's can't be added once
a post is live). All are set when a post is created; on a video already live, the owner sets YouTube's in YouTube
Studio. `relabel` re-creates the Instagram/Facebook posts of AI-made ads that were scheduled before the label was sent
(it cancels the old one first, because Ayrshare refuses an identical post while the old one is still scheduled, and
puts the original back unlabelled if the labelled copy is refused). AI-made posts that went live on Instagram or
Facebook before 2026-12-07 23:20 UTC (every-students-problem, good-better-best, highlight-the-important-parts) have no label.

**AI voices get the same label** (the owner, 2026-12-08, "label voices" via "do all"): an ad narrated by a
text-to-speech voice (ads.json `voice: "narrated"` with `voice_engine` elevenlabs or kokoro) is labelled on every
platform exactly like an AI-made video. Instagram lists "a Reel narrated with a realistic AI voiceover" as needing
the label, and Meta may stop recommending unlabelled realistic AI content. The owner's own voice (`owner_video`)
needs none. `relabel` now covers all four platforms and both reasons; the 13 posts scheduled for 8 Dec were
re-created with the label. AI-voiced posts already live went out unlabelled.

**Every ad says the Unspool line, in the story** (the owner, 2026-12-08: "MUST ALWAYS HAVE THAT ... PUT IT IN
THE STORY"): the planner only plans ads with `says_snap_line: true` in ads.json, set after reading the ad's final
transcript (the voice names Unspool and says to take a picture of your notes and turn it into reels and quizzes,
inside the story; brand/ads/README.md rule 0). Older library ads without it are not planned until they are re-made.

**Pausing a platform** (`config.platforms.<p>.paused`, the owner, 2026-12-08): nothing new is planned there through
`paused.until` (an ET date), or at all while `until` is null (only the owner lifts it); the first day back carries
`first_day_posts` (one test post). Under no reposts each ad has one shot per account, so we don't spend them on an
account the platform is holding back. Now: YouTube through 10 Dec, then 1 test post; TikTok until the owner has read
TikTok's Account check. The daily report lists paused platforms under what's needed.

**Facebook captions carry no link** (the owner, 2026-12-08): they end "turn your notes into study reels at
unspool.cc". The tagged /go link stays in the first comment, so Facebook visits are still counted. Posts scheduled
before this change keep the link in their caption.

Every TikTok post carries TikTok's content disclosure "Your brand" (`tikTokOptions.isBrandOrganic`, shown as
"Promotional content"): all our TikTok posts promote our own app, TikTok requires the disclosure on those and "may remove
or restrict" posts without it, and says it doesn't affect distribution (TikTok Support, "Promoting a brand, product, or
service"). Posts made before 2026-12-07 23:40 UTC went out without it; the owner can turn it on for a live post in the
TikTok app: profile → the post → ⋯ More options → Ad settings → Disclose commercial content → Your brand.

## Volume and timing

Per day: TikTok 7, YouTube Shorts 6, Instagram Reels 5, Facebook Reels 5 (23 a day, max the same; the owner,
2026-12-07: "the similar amount you put out yesterday", 23 on 2026-12-06; before that 5/5/4/4 from "be more aggressive
with posting but don't do it too much that we risk getting shadow banned for spam"), LinkedIn 1 once linked
(`config.platforms`), at least 90 minutes apart, in early morning (06:30-07:30 ET), mid-morning (09:00-09:30),
midday (12:00-12:30), after school (15:30-16:30), evening (19:00-22:30) and late night (23:30). Slot experiments test
the other slots. TikTok stays at 5: that is already above the 1-4 a day TikTok's creator guidance is reported to
suggest, and TikTok has the least fresh content. YouTube's spam policy sets no upload count, only no repetitive
content, and Instagram sets no number. Ayrshare's limits are far above this (Instagram 50 posts a day, TikTok 15,
YouTube 10 recommended; 300 API calls per 5 minutes). `rank` steps a platform back a post a day when its median 48 h
views fall by half week on week or posts get rejected (and flags it for the owner), and steps it up (to `max_per_day`)
when 6+ scored posts average 1.2x or better.

What keeps the volume from reading as spam: no reposts on any platform (see "No reposts" below), no format twice a
day on a platform, posts 90+ minutes apart, real tags only, and the
**spam guard** (`collect` every 3 hours, `plan`, `rank`). It trips when 2 of the last 3 posts on a platform are held
back after 6 h: 10 views or fewer, or 5% of the account's usual views if that's more. It also trips when the last 3 all
have a fifth or less of the account's usual views after 24 h. Until 2026-12-07 "held back" meant exactly 0 views, so
it missed TikTok posts sitting at 8, 0, 1 and 2 views.

A trip drops that platform to `safe_per_day` (TikTok 3, YouTube 3, Instagram 2, Facebook 2) for 72 h and flags it for
the owner. It takes effect at once: `collect` cancels that platform's scheduled posts past the safe count, latest first.
Until the guard ends there are no step-ups, breakout pushes or `--extra` posts (only an owner `--over-max`). Queued ads
wait in the queue, so a new video isn't spent on a feed that isn't showing our posts. An account that usually gets
under 50 views a post (the Facebook Page so far) can't show a drop, so the guard waits.

**No reposts, on every platform** (`config.no_repeats.on`; the owner, 2026-12-07: "no more reposts from now on make
that a rule"). An ad goes up once per account, ever. TikTok and YouTube got this first (`config.platforms.<p>.no_repeats`,
earlier on 2026-12-07); Instagram and Facebook joined the same evening, and it is the default for any platform we add.
Never turn it off without the owner. That rules out a second upload of the same video, a hook variant of a video the account already posted,
and anything else from the same family (the -long or -angry cuts of a story). Older posts matched to an ad
(`history_posts`) count too.
- TikTok doesn't recommend "duplicated content" or "unoriginal or reproduced content that does not have any new or
  creative changes". Accounts that keep posting it can lose recommendations altogether.
- YouTube's Shorts feed has downranked re-uploads since October 2026.
- On 2026-12-07 TikTok stopped showing our posts after weeks of hand-reposted duplicates followed by 7 a day. The
  YouTube Short that got 0 views was a re-upload of a video the channel had posted in October.
- On Instagram, story reels got about 12x our usual views (n=3), but only 3 story ads were still new to Instagram; the
  owner chose new parts over reposting old ones.

When a platform runs out of ads it hasn't had, the planner posts fewer that day rather than repeat one (`runway` shows
how many days of new ads each platform has left). The fix is new ads, not reposts. The older 14-day file and 10-day variant windows
(`config.repost_cooldown_days`, `top_variant_after_days`) only matter if the owner ever turns no-reposts off.

## Which ad gets posted

`rank` scores every past post of an ad against that platform's rolling average and splits the tested ads into thirds.
After breakouts, queued ads (`config.queued_ads`: a series part people are waiting for, an owner upload) and approved
trend ads, each platform's day is a lineup (`config.planner_mix.lineup`; the owner asked for every kind of ad each day):

| Posts that day | Lineup |
|---|---|
| 1 | proven |
| 2 | proven, experiment |
| 3 | proven, story, experiment |
| 4+ | proven, story, experiment, experiment, untested, ... (5 on TikTok) |

- proven: a top-third ad (top ads not yet on the platform first; a new variant of it while the original rests).
- story: a story-series part or a trend explainer, our two best formats.
- experiment: a hook variant where the original has already run there, story and curiosity hooks and the
  best-scoring formats first; else an untested ad from our best-scoring format; else a setting test.
- No format twice on a platform in a day where another one is available.

Each platform can set its own lineup in `config.platforms.<platform>.lineup` (`roles` in order, which formats count as
`story_formats`, and a `why` with the numbers behind it); that beats the table above. Set on 2026-12-07 from each
platform's results by format: Instagram and Facebook get two story-series parts a day (story reels did 10x the views of
everything else there); TikTok and YouTube get two story slots where a trend explainer also counts. When a story slot
picks a series, short parts (45 s or less) come first, then the lowest part number not yet on that platform.

`rank` also writes `formats_by_platform` (each format's score, post count and median views on each platform, from our
posts' latest checkpoint plus the owner's hand-posted history). The planner uses a format's score on that platform once
it has 2 posts there, else the score across all platforms.

With `lineup` off, the planner falls back to random draws: about 60% top third, 25% untested, 15% experiments. Rules:

- Only ads with a voiceover are posted (`voice: narrated`); the owner found voiceless ads don't work.
- Only ElevenLabs voices are posted (`voice_engine` in `ads.json`; the owner, 2026-12-06: "make sure to use eleven
  labs"). An ad still voiced with Kokoro is held until it is re-voiced (`brand/ads/tools/take.py` + `build.py`), and
  so are variants cut from an older copy of their ad's file (`parent_sha256` no longer matches).
- No reposts: each ad (and its family, and its hook variants) goes up once per account, ever, on every platform (see
  "No reposts" above). The older 14-day and 10-day variant rules only apply if the owner turns that off.
- A bottom-third ad retires after 3 weak posts (under 0.7x), but only once a story or curiosity hook variant of it has
  been tested (owner, 2026-12-06).
- A hook test only runs where the original ad has already posted, so there is something to compare it with.

## Formats

Every ad in `ads.json` has a `format`: `story-series` (a story with Unspool inside the plot; numbered parts carry
`series` and the A/B `poll`), `trend-explainer` (teach a topic fast, product last), `relatable-rant`, `product-demo`, or
`direct-pitch` (study problem, then the pitch). `rank` and the reports show results by format. New ads lean towards
story-series and trend-explainer, with Unspool as a moment inside the story, never the opening pitch. A series part's
first comment is its poll ("A: ... · B: ... 👇 most votes picks the next part"), with no link: a link in brackets read like
a bot and YouTube swallowed the closing bracket into the URL. Ayrshare can't pin comments, so pin it by hand if wanted.

## Tags

Study-content ads use the tag bank's study tags. Every other ad (story series, non-study explainers) carries `topic_tags`
in `ads.json`: 5 tags that match what the video is about, used on every platform instead of the bank (the owner,
2026-12-06: his #relationship #cheating tags beat our study tags on The Text, 680 views and 7 comments vs 321 and 323;
his hypergamy post with #hypergamy #hypergamytok #realatable #foryoupage #fyp did 2,713). The Text uses his set, hypergamy
his set; the others were each checked with `tag-research.mjs tiktok-volume`. A series reuses its set; a new non-study ad
gets its own. Tag-setting tests skip topic-tagged posts. `retag` re-creates scheduled posts after an ad's tags change
(Ayrshare can't edit TikTok or Instagram text): new post first, then the old one is cancelled.

## Links

Every link in a caption, description or comment is `https://unspool.cc/go?utm_source=<platform>-<code>`, where code is
the first 8 characters of the post's Ayrshare id, lower-cased. The id only exists after the post is created, so posts go
out with `utm_source=<platform>`; `sync` then patches live YouTube descriptions to carry the code (Ayrshare can't edit
other networks' text). TikTok and Instagram captions can't hold a clickable link and keep the plain "unspool.cc". The
owner panel matches visits to posts by the code, else by `posted_at` / `scheduled_for`, so those stay accurate.

## Variants

```bash
node scripts/social/variants.mjs make --ad hypergamy --type hook --text "Is this dating chart actually true?" --host
node scripts/social/variants.mjs build            # every hook in social/hooks.json with status "planned"
node scripts/social/variants.mjs list
```

A variant changes one thing: the on-screen hook for the first 1.5-3 s (burned in with ffmpeg inside the safe zone),
a cold open, the first frame, a tighter cut, or the caption. Every hook must promise only what the ad pays off.
Files are uploaded to Ayrshare (kept about 90 days) and checked: same bytes downloaded, 720x1280 with audio, every
frame decodes. A variant with 2+ posts at 1.1x+ its parent wins and its hook goes into `hooks.json` `winning`.

## Trends and new ads

`tag-research.mjs trends` and `trends --set animated` (daily, in the evening run: about 2,424 of the 10,000 free daily YouTube units together) search organic Shorts from the last 30 days (50K+ views,
sponsored and app posts left out). A format with 3+ videos from 2+ channels is a trend. Each trend is then checked by
eye (`trend-sheets.py`) and recorded with `classify --kind animated|live-action`. Only animated trends (motion-graphic
explainers, kinetic text, 2D/3D cartoon stories, whiteboard, screen recordings) become new ads, copied from an existing
ad folder in `brand/ads/` and following every rule in `brand/ads/README.md`, at most 3 a week. Live-action trends go
into the weekly filming ideas. The owner approved all ads on 2026-12-06 (`all_ads_approved` in `trend-ads.json`): a new
ad posts once it passes the checklist, no approval email. Every voice is ElevenLabs, one take, never rebuilt word by word
(rule 6 in `brand/ads/README.md`); the key is a network secret for api.elevenlabs.io.

## Hashtag research

`node scripts/social/tag-research.mjs youtube --write` runs search.list (type=video, videoDuration=short, last 30 days,
order=viewCount, relevanceLanguage=en, regionCode=US) for study queries, then videos.list. It keeps Shorts with 50K+
views and leaves out paid promotion, study-app channels and promo wording (each listed with its reason). A tag counts
when it is on 3+ organic videos from 2+ channels. A run costs about 707 of the 10,000 free daily units; a trends run
about 1,212. Every run is logged in `log.json` `tag_research_runs`. The key is a network secret for www.googleapis.com.

Instagram hashtag search fails with code 380 while Instagram is linked with Instagram Login: Ayrshare only offers it on
accounts linked through a Facebook Page.

## Notes

- Media is served from raw.githubusercontent.com pinned to a pushed commit, or from Ayrshare's media upload for variants.
  Every URL is checked before posting.
- The Ayrshare key is added by the environment's network proxy. X is off by the owner's choice.
- `plan --platforms <p> --extra N` lets a platform go N posts over its daily count (never past `max_per_day`), e.g. when the
  owner wants approved ads out the same day. `--at HH:MM` (ET) puts the first post planned on each platform at exactly
  that time (still 90 minutes from that platform's other posts), e.g. an owner upload queued to go out next.
  `--over-max` (owner requests only) adds the N posts even when a platform is already at `max_per_day`.
- Ads made with outside 3D assets carry a `credit` in `ads.json` and in their captions; the asset files themselves never go
  into this public repo (e.g. future-girl-recall: character by FERUL on CGTrader, royalty free).
- The weekly report goes through Resend (key added by the proxy for api.resend.com). The recipient address is passed
  with `--to` and is deliberately not stored in the repo.
- TikTok takes an upload first and publishes it later. Until it does, Ayrshare reports the post's id as `pending` with
  no link, so `sync` keeps it `processing` (not counted as live) and notes when it has waited over 2 hours. If one sits
  there for good, check the TikTok app's inbox and drafts.
- `backfill` skips a platform post within 10 minutes of one of ours on that platform, because Facebook lists a reel
  under a page-post id that differs from the reel id Ayrshare gave us.
