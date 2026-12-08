# Connectors check, 8 Dec 2026

Checked on 2026-12-08 (about 04:20 UTC). Read-only: nothing was posted, changed or generated. X was not checked.
Numbers in [brackets] show where they came from. "Estimated" means my own arithmetic on those numbers, not a number a tool reported. "Not checked" means one tool reported it and a second check did not confirm it.

## In short

- **Supermetrics has no data yet.** It is signed in, but none of the 6 sources we need is connected inside it (Instagram, Facebook, TikTok, YouTube, Google Analytics, Search Console). If you connected these somewhere else (Ayrshare, vidIQ, or a different Supermetrics login), they do not show up here. [Supermetrics get_user_and_team + accounts_discovery, 2026-12-08]
- **The Supermetrics trial ends on 22 Dec 2026** (14 days left). After that the daily pulls stop unless you buy a plan. [Supermetrics get_user_and_team, 2026-12-08]
- **vidIQ is signed in, but no YouTube channel or social account is linked**, so it only sees public numbers. It now has 50 credits left until 8 Jan 2027. [vidIQ user_channels, social_account_list, balance, 2026-12-08]
- **The A/B story series is our best format by far.** On Instagram it reaches about 6 to 11 times more people than the study-tip reels, and people watch it about 2 to 3 times longer (estimated). [social/log.json checkpoints, 8 IG posts]
- **Some posts got almost no views.** 3 YouTube Shorts sit at 0 to 2 views, TikTok posts after the morning of 7 Dec got 8 to 13 views, and one TikTok is missing from our public feed. The reason is not proven yet. [vidIQ get_videos_by_ids, tiktok_profile_videos, 2026-12-08]

## What is connected and what still needs your login

**Supermetrics** (trial, valid 2026-12-08 to 2026-12-22)

| Source | Status |
|---|---|
| Instagram Insights | Needs your login |
| Google Analytics 4 | Needs your login |
| Google Search Console | Needs your login |
| YouTube | Needs your login |
| TikTok Organic | Needs your login |
| Facebook Pages | Needs your login |

[Supermetrics data_source_discovery + accounts_discovery, 2026-12-08]

- The login links are private one-time links, so they are **not** written in this file. You get them from me directly in chat. If one has expired, ask and I will fetch a fresh one.
- Subscription page (to keep or cancel after the trial): https://hub.supermetrics.com/subscriptions/2244509?team_id=1471951

**vidIQ** (signed in, limited plan)

- YouTube channel: not linked. [vidIQ user_channels, 2026-12-08]
- TikTok, Instagram, Facebook: not linked. [vidIQ social_account_list, 2026-12-08]
- To link: open vidIQ (https://app.vidiq.com) and connect the Unspool YouTube channel, TikTok @unspoolccads and Instagram @unspoolcc. This unlocks traffic sources, retention and reach.

**Ayrshare** (the autoposter): working. Its own numbers are in social/log.json and are used below.

## What the numbers say

**How many posts we have**

- 38 live posts: Instagram 9, YouTube 10, Facebook 9, TikTok 10. [social/log.json posts[], read 2026-12-08]
- 10 more are scheduled (Instagram 5, Facebook 5). 54 rows are deleted re-tries, replans or holds, so the file has 102 rows in total. [same]

**Instagram**

- Story series (The Text, The Essay) is far ahead. [social/log.json checkpoints, posts 2026-12-06 to 2026-12-07]
  - The Text Part 3: 1,950 views, reach 1,507, avg watch 17.1s (24h check).
  - The Essay Part 3: 1,807 views at 24h; at the 6h check: reach 1,295, avg watch 11.9s.
  - The Text Part 1: 1,410 views, reach 1,106, avg watch 11.9s (6h check).
- Middle: Good, Better, Best (direct pitch): 844 views, reach 714, avg watch 8.5s (6h check).
- Weakest (study tips, trends, demos): reach 132 to 178, avg watch 4.3 to 6.7s. For example, Every Student's Problem: 153 views, reach 133, avg watch 5.5s (24h check).
- So story series gets about 6 to 11 times the reach and 2 to 3 times the watch time (estimated, 8 posts, checks taken at different ages, 6h to 30h).
- Public play counts agree: The Text Part 3 1.9K, The Essay Part 3 1.8K, The Text Part 1 1.6K, Every Student's Problem 162. [vidIQ ig_profile_reels, @unspoolcc, latest 12 reels, 2026-12-08]
- Supermetrics has not checked these yet (not connected).

**Facebook**

- No numbers: Supermetrics Facebook is not connected and vidIQ has no Facebook tool for us. Not checked.

**TikTok** (@unspoolccads, public numbers) [vidIQ tiktok_profile_videos, latest 10 videos, 2026-12-08]

- Posts from 6 Dec to the early hours of 7 Dec got 269 to 320 views each (for example: Why rereading your notes doesn't stick 306, The Text Part 3 269 with 12 comments, teen sleep 320).
- From the 7 Dec 04:30 UTC post on, views fell to 8 to 13 (The Text Part 1 12, PDF to Reels 10).
- The TikTok of Every Student's Problem (logged as posted 6 Dec 19:10 UTC) is **missing** from the public feed.
- The log shows the autoposter's own TikTok limit (3 a day, held until 10 Dec) and your pause on 8 Dec. That explains why posting stopped, but not why views dropped. [social/log.json deleted_why]
- Followers, For You share and account status: not checked (vidIQ cannot see them without a linked account).

**YouTube Shorts** (public numbers) [vidIQ get_videos_by_ids, 10 Shorts from social/log.json, 2026-12-08]

- Top 5: Hypergamy, Explained 1,430; Why Rereading Your Notes Doesn't Stick 1,234; The Essay Part 3 1,225; Good, Better, Best 1,205; The Text Part 3 1,156.
- Every Student's Problem: 914 views, 3 likes, 5 comments. Behind those 5, ahead of the other 4.
- Near zero: Why Teens Can't Fall Asleep 41, The Text Part 1 2, PDF to Reels 1, Exam Tip Nobody Tells You 0 (this is the YouTube title of the "highlight the important parts" video).
- All 10 together: 7,208 views (estimated, my sum).
- The log shows a YouTube limit (3 a day until 10 Dec) and your pause on 8 Dec. Whether the 0 to 2 view videos are restricted is a guess, not proven.
- Shorts-feed share and retention: not checked (needs YouTube connected in Supermetrics or vidIQ).

**Site visits from social**

- No numbers: Google Analytics is not connected in Supermetrics. Not checked.

**Google search**

- No numbers: Search Console is not connected in Supermetrics. Not checked.

## Trends and outliers worth a new ad

These come from vidIQ outlier searches over the last 2 weeks (after 2026-11-24). They were **not checked** a second time. "Outlier" means far more views than the creator usually gets. Formats only; do not copy anyone's video. [vidIQ instagram_tiktok_outlier_search, outliers, trending_videos, 2026-12-08]

- **Animated "Part N" story with an A or B comment poll** (animated-friendly). Our own best format. Several reached 100K to 1M views on small accounts. One competitor study app (noteguide_app) uses it: about 1M views, about 130 times its usual (https://www.instagram.com/reel/DgTJoWZILer). Competitor note only, not a model to copy.
- **A named, research-backed study trick, explained** (animated-friendly as an explainer). Examples were 96K to 1.5M views. Fits our "why rereading doesn't stick" video.
- **6 to 9 second finals-stress skit cut to a beat.** The biggest TikTok study outliers (91K to 668K). The fastest-rising study Short this week was a 7-second "before every test" skit: about 1.38M views. Animated-friendly if done with simple characters.
- **"How to study for any test in X minutes"**: b-roll with text on screen, the tip in the caption. One reached about 385K on a very small account. Animated-friendly with text on simple motion.
- **Stressed student or deadline, then a split screen showing an AI study tool.** Several study apps broke out with this (25K to 362K). This is a direct fit for an Unspool demo ad (screen recording of a reel being made).
- Teen-safety note: some trending story formats are relationship or crush drama. Not suitable for a 14 to 22 audience, so they are left out.

## Trending sounds

From vidIQ's TikTok sound chart, tracked 2026-11-23 to 2026-12-06. **Not checked** a second time. [vidIQ tiktok_trending_sound_search]

- Rising overall: "IMITADORA FUNK (Slowed)" by wither & zhyar (about 5.6 times growth); "fadeout (Slowed)" by NOI$E & Svantesson (2.4 times); "Early Under New Beginnings" by Violet of Fiction (3.9 times).
- In our niche the chart only found "original sound" clips from other creators. Do not reuse those.
- Use a sound only if we are licensed to use it. Check it in TikTok's Commercial Music Library first: https://ads.tiktok.com/business/creativecenter/music/pc/en

## What I will add to the daily runs

All read-only.

**Free checks, every day**
- vidIQ balance, user_channels and social_account_list: credits left, and whether you have linked anything yet.

**vidIQ paid checks (5 credits each)**
- The plan gives 150 credits a month, which is about 1 paid check a day. Only 50 are left until 8 Jan, so about 10 checks this cycle.
- Rotate one a day, roughly every third day each:
  - vidIQ get_videos_by_ids with all our YouTube IDs from social/log.json (views, likes, comments per Short).
  - vidIQ tiktok_profile_videos for @unspoolccads (views per post; flag any logged post missing from the feed).
  - vidIQ ig_profile_reels for @unspoolcc (public plays on the latest 12 reels).
- Format scouting (outlier search, trending sounds) moves to once every week or two, budget allowing.

**Supermetrics, once you have connected the sources (free during the trial, until 22 Dec)**
- Daily: Instagram Insights per-reel reach, views, watch time, shares and saves for the last 7 days, compared with social/log.json to catch gaps in what the autoposter collects.
- Daily: Google Analytics 4 visits and sign-ups by source and utm_source for the last 7 days, to see if our post links bring people to unspool.cc. Plus the GA4 UTM checker to confirm the tags register.
- Weekly: Search Console queries, pages, clicks, impressions and position for unspool.cc (last 30 days), feeding brand/seo/rank-playbook.html.
- Weekly: YouTube TrafficSources report (share from the Shorts feed) and TikTok Organic per-video stats.
- TikTok For You share is not offered by Supermetrics; that needs vidIQ linked or TikTok Studio.
- None of these has been tested yet, because nothing is connected.

## What you need to do

1. **Connect the 6 Supermetrics sources** with the login links I give you in chat, in this order: Instagram, Google Analytics 4, Search Console, YouTube, TikTok, Facebook. Use the same Supermetrics login this check used.
2. For Instagram and Facebook, open the links **in a desktop browser** signed in to the Facebook account that manages the Unspool Page and Instagram profile (not the Facebook app). Tick both the Page and the Instagram profile. Extra "manage" permissions are optional; analytics does not need them.
3. **Decide before 22 Dec** whether to keep Supermetrics: https://hub.supermetrics.com/subscriptions/2244509?team_id=1471951
4. **Optional: link accounts in vidIQ** (YouTube channel, TikTok, Instagram) for traffic sources, retention and reach.
5. **TikTok:** check Settings > Account > Account status. Find out why Every Student's Problem is missing from the feed (under review, restricted or deleted?) and why posts after the morning of 7 Dec got only 8 to 13 views.
6. **YouTube Studio:** check The Text Part 1, PDF to Reels and Exam Tip Nobody Tells You for restrictions or processing problems.
7. **YouTube Studio:** set the AI label on Every Student's Problem: Content > the video > Details > "Altered content" > Yes > Save. vidIQ cannot do this.
8. **Teen-safety review:** our Hypergamy, Explained Short and tags like #cheating and #hypergamy do not suit a 14 to 22 study audience. Decide whether to keep them; I do not recommend making more like it.
9. Tell me when the sources are connected and I will re-run this check with real numbers for Facebook, site visits and Google search.
