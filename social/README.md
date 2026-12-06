# Social autoposter

Posts Unspool's own ads to TikTok, Instagram, YouTube Shorts, the Facebook Page and X through Ayrshare,
tests one thing per post, scores each post 48 h later against that account's own average, and answers comments.

| File | What it is |
|---|---|
| `scripts/social/autoposter.mjs` | The script (commands listed at the top of the file). |
| `social/ads.json` | The 65 ads: file, title, base captions with all hashtags removed, and whether each is usable (3 aren't: two silent, one landscape). |
| `social/tag-bank.json` | Hashtags seen on several popular study videos in the last 30 days, each with its sources. Only tags with `use_in_posts: true` are ever posted. Refresh weekly. |
| `social/log.json` | Every post (video, caption, tags, the variable tested, 48 h stats, score), the current winners per platform, dropped variants, comments handled, escalations and daily follower snapshots. |

## A daily run

```bash
node scripts/social/autoposter.mjs status     # accounts, X credits, tag-bank age (re-enables X when it works)
node scripts/social/autoposter.mjs sync       # live status + URLs of posts that went out
node scripts/social/autoposter.mjs collect    # 48 h analytics, scores, winner updates
node scripts/social/autoposter.mjs snapshot   # follower totals for the weekly report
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

## Notes

- Media is served from raw.githubusercontent.com, pinned to the pushed commit that has each file. Every URL is checked before posting.
- The Ayrshare key is added by the environment's network proxy. X also needs `AYRSHARE_X_API_KEY` / `AYRSHARE_X_API_SECRET`.
- The weekly report goes through Resend (key added by the proxy for api.resend.com). The recipient address is passed
  with `--to` and is deliberately not stored in the repo.
