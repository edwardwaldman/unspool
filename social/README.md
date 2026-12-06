# Social autoposter

Posts Unspool's own ads to TikTok, Instagram, YouTube Shorts, the Facebook Page and X through Ayrshare,
tests one thing per post, scores each post 48 h later against that account's own average, and answers comments.

| File | What it is |
|---|---|
| `scripts/social/autoposter.mjs` | The script (commands listed at the top of the file). |
| `social/ads.json` | The 65 ads: file, title, base captions with all hashtags removed, and whether each is usable (3 aren't: two silent, one landscape). |
| `social/tag-bank.json` | Hashtags seen on several popular study videos in the last 30 days, each with its sources. Only tags with `use_in_posts: true` are ever posted. Refresh weekly. |
| `social/ad-ranking.json` | Every usable ad ranked against each account's own average (written by `rank`). Ads with no data are listed as untested, never guessed. |
| `social/tag-research/` | Raw output of `scripts/social/tag-research.mjs` (YouTube Data API Shorts with an organic flag; TikTok tag volumes from Ayrshare). |
| `social/log.json` | Every post (video, caption, tags, the variable tested, 48 h stats, score), the current winners per platform, dropped variants, comments handled, escalations and daily follower snapshots. |

## A daily run

```bash
node scripts/social/autoposter.mjs status     # accounts, X credits, tag-bank age (re-enables X when it works)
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
platform holds either way.

## Hashtag research

`node scripts/social/tag-research.mjs youtube --write` searches recent study Shorts with the YouTube Data API, leaves out
any post the creator declared as paid promotion or that carries ad or promo-code wording, and rebuilds the YouTube tags
from the organic ones (only when there are 30+). It needs `YOUTUBE_API_KEY` or a network secret for www.googleapis.com.
`tiktok-volume` adds TikTok post and view totals per tag from Ayrshare.

## Notes

- Media is served from raw.githubusercontent.com, pinned to the pushed commit that has each file. Every URL is checked before posting.
- The Ayrshare key is added by the environment's network proxy. X also needs `AYRSHARE_X_API_KEY` / `AYRSHARE_X_API_SECRET`.
- The weekly report goes through Resend (key added by the proxy for api.resend.com). The recipient address is passed
  with `--to` and is deliberately not stored in the repo.
