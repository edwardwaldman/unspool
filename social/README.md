# Social autoposter

Posts Unspool's own ads to TikTok, Instagram, YouTube Shorts and the Facebook Page through Ayrshare (X is switched off by the owner: no API credits),
tests one thing per post, scores each post 48 h later against that account's own average, and answers comments.

| File | What it is |
|---|---|
| `scripts/social/autoposter.mjs` | The script (commands listed at the top of the file). |
| `social/ads.json` | The 65 ads: file, title, base captions with all hashtags removed, and whether each is usable (3 aren't: two silent, one landscape). |
| `social/tag-bank.json` | Hashtags seen on several popular study videos in the last 30 days, each with its sources. Only tags with `use_in_posts: true` are ever posted. Refresh weekly. |
| `social/ad-ranking.json` | Every usable ad ranked against each account's own average (written by `rank`). Ads with no data are listed as untested, never guessed. |
| `social/tag-research/` | Raw samples: `youtube-organic-<date>.json` (YouTube Data API, organic Shorts with 50K+ views, every excluded sponsored/app-ad video with its reason, quota used), `tiktok-organic-<date>.json` (organic TikTok sample), `tiktok-volume-<date>.json` (TikTok tag totals from Ayrshare). |
| `social/log.json` | Every post (video, caption, tags, the variable tested, 48 h stats, score), the current winners per platform, dropped variants, comments handled, escalations and daily follower snapshots. |

## A daily run

```bash
node scripts/social/autoposter.mjs status     # accounts, tag-bank age (X is off: owner_off in social/log.json; status never re-enables it)
node scripts/social/autoposter.mjs sync       # live status + URLs of posts that went out
node scripts/social/autoposter.mjs collect    # 48 h analytics, scores, winner updates
node scripts/social/autoposter.mjs snapshot   # follower totals for the weekly report
node scripts/social/autoposter.mjs backfill   # analytics for every post on each account, hand posts included, matched to an ad
node scripts/social/autoposter.mjs rank       # rank all usable ads against each account's average -> social/ad-ranking.json
node scripts/social/autoposter.mjs plan       # schedule today's posts (1-2 per platform, different times)
node scripts/social/autoposter.mjs comments   # comments that still need an answer
```

Then answer each comment with `reply`, or mark it with `ignore` (spam, abuse, nothing to say) or `escalate`
(billing, refunds, press, schools or companies, safety, legal). Commit `social/` after every run.

## How testing works

Each post uses the platform's current winner ("champion") settings, and an experiment changes exactly one of:
hook, length, tag count, tag set, description (call to action) or posting time. Until a platform has 10 scored posts,
every other post is an experiment; after that about 1 in 4. A variant with 3+ scored posts that beats the champion's
average by 10% becomes the champion; one that scores under 80% of it is dropped. Videos with high scores are picked
again first once their 30-day cooldown on that platform ends.

Score = weighted average of (this post's metric / the account's average for that metric): views 30%, watch time or
retention 20%, likes, comments, shares, saves and follows 10% each, using only the metrics the platform reports
(`not_measured` lists the rest). Until a platform has 5 scored posts the average comes from its recent post history.

## Which ad gets posted

`rank` scores every past post of an ad (ours and the hand posts `backfill` could match to an ad by caption and length)
against that platform's average, then splits the tested ads into thirds (top / middle / bottom). An ad is retired only
after 2+ posts on 2+ platforms that all scored under 0.6. With `config.planner_mix.enabled` in `log.json` the planner picks
about 60% from the top third (top ads not yet on a platform first), 25% from untested ads and 15% as experiments from
the rest; while it is off, the older rule applies (untested ads slightly ahead, then by score). The 30-day no-repeat per
platform holds either way (hand posts count, via `manual_history.exclusions`). The mix has been on since 2026-12-06. While
every top ad is sitting out its 30 days, a top slot takes a middle-third ad, then an untested one, never a bottom-third ad.

Owner-requested tests go in `config.platforms.<platform>.queued_experiments` and run first on experiment posts until each
has 3 posts. Queued now: TikTok `tag_set=swap:studymotivation` (the usual tags with the last one replaced by
#studymotivation, which is in the TikTok bank as `experiment_only`).

## Hashtag research

`node scripts/social/tag-research.mjs youtube --write` runs search.list (type=video, videoDuration=short, last 30 days,
order=viewCount, relevanceLanguage=en, regionCode=US) for: study tips, studying, AP exam, finals week, study with me, active
recall, college tips (page 2 only while under 30 hits), then videos.list. It keeps Shorts with 50K+ views and leaves out
posts the creator declared as paid promotion, study-app brand channels, #ad/#partner/promo-code/app-store wording and
study-app hashtags (each listed with its reason). A tag counts when it is on 3+ organic videos from 2+ channels; tags that
label a format we aren't (study with me, vlogs), Indian exam boards, other brands or broad self-help are kept but marked
`use_in_posts: false` with the reason. Hidden YouTube keywords (snippet.tags) with the same support go in `keyword_tags`
and are sent as `youTubeOptions.tags`. A run costs about 707 of the 10,000 free daily units and stops at 2,500; every run
is logged in `log.json` `tag_research_runs`. The key is a network secret for www.googleapis.com (or `YOUTUBE_API_KEY`).

Instagram hashtag search (`/hashtags/search`) fails with code 380 while Instagram is linked with Instagram Login: Ayrshare
only offers it on accounts linked through a Facebook Page. Until that is relinked, the small Instagram list stays as is.
It is also capped at 30 unique hashtags per 7 days per account.
`tiktok-volume` adds TikTok post and view totals per tag from Ayrshare.

## Notes

- Media is served from raw.githubusercontent.com, pinned to the pushed commit that has each file. Every URL is checked before posting.
- The Ayrshare key is added by the environment's network proxy. The X headers (`X-Twitter-OAuth1-Api-Key/Secret`) are not added
  by the proxy: they come from the environment variables `AYRSHARE_X_API_KEY` / `AYRSHARE_X_API_SECRET`.
- The weekly report goes through Resend (key added by the proxy for api.resend.com). The recipient address is passed
  with `--to` and is deliberately not stored in the repo.
