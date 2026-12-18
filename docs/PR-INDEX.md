# Open pull requests: status, conflicts, merge order

**Updated:** 18 Dec 2026, about 01:00 UTC (first written 17 Dec, about 20:20 UTC). Production
(`claude/blissful-brown-msfagf`) is at `db7359a`: the owner panel's **Agents** board (`e6ab78d`, live since about 20:13
UTC) plus an email-logo guide and image (live since about 20:24 UTC). Every pull request below still merges into it
cleanly.

**Sources:**
- The lead's merge plan for today's QA run. It includes two full trial merges with typecheck and the tests. It was
  written before #24-#26 were opened; their places below come from their own notes and the trial merges.
- `git merge-tree` trial merges of every pair of open pull requests, and of each one against production, re-run for
  this file on 18 Dec for all 26. Nothing was written to any branch.
- Each pull request's own notes.
- GitHub's and Vercel's check results.

What to do before and after each merge is in [`OWNER-RUNBOOK.md` section 5](OWNER-RUNBOOK.md#5-merging-a-pull-request-checking-it-rolling-back).
The migration steps are in [section 2](OWNER-RUNBOOK.md#2-database-changes-waiting-in-pull-requests).

## All open pull requests

"Clean" means GitHub can merge it into production without a conflict. **Vercel ✓** means the preview built. **CI ✓**
means the typecheck/lint or test workflow passed (only #6 and #13 carry those workflows yet).

| PR | Branch | What it does | Status | Migration | Conflicts or breaks with | Wave, step |
|---|---|---|---|---|---|---|
| #1 | `claude/gmail-dark-mode-email` | Emails keep their dark colours in Gmail's iPhone app | Clean, Vercel ✓. Its own notes say it waits on your check of the test emails in Gmail on iPhone. | none | #11 (generated `brand/email/*.html`). #3 needs a small fix once #1 is in. | A7 |
| #2 | `claude/modest-ptolemy-wumgm8` | Autoposter: posting volume, hook variants, analytics checkpoints | **Vercel ✗: the preview build fails** on every push since 12 Dec (latest: `e9e6539`, ERROR). About 3.4 GB of files. The posting session's branch. | none | none in git | C25: **don't merge as it is** |
| #3 | `claude/free-reel-deletion-email` | **Draft.** Free plan storage rules and the "Keep your reels" email (nothing sends or deletes yet) | Draft until you say yes. It changes the Terms and Privacy text. | none | Merges cleanly with #1, but then doesn't compile without a two-line fix | C24 |
| #4 | `social/stop-bar-batch` | 8 new study-panic reels (not queued) | Clean, Vercel ✓. Files under `social/` only. | none | none | A3 |
| #5 | `qa/email` | Unsubscribe on reels-ready, Ultra trial banner, one failure alert, welcome retries | Clean, Vercel ✓ | none | #11 (`scripts/auth-email-templates.mts`, and #5's email preview check), #15 (`src/app/api/cron/cleanup/route.ts`) | A5 |
| #6 | `qa/perf` | No layout shift on reels, link previews, accessibility fixes, lighter home animation, the **Typecheck and lint** check | Clean, Vercel ✓, CI ✓ | **yes:** `20261217183000_perf_reels_status_updated_at.sql` | none | B9 |
| #7 | `qa/billing` | Trial reminder stays true after the trial is cancelled | Clean, Vercel ✓ | none | none | A1 |
| #8 | `qa/reels` | `reel_one_three_beats` flag (off) and a clearer out-of-credit message | Clean, Vercel ✓. One of its two commits (the Japanese/Korean/Thai reading fix) is already in production; merging it changes 4 files. | none | none | B8 |
| #9 | `qa/security` | Signing keys fail closed (no built-in default secret); no `x-powered-by` header | Clean, Vercel ✓. Production has the secrets it needs. Previews don't, so after this, signed-out visits on previews are refused. | none | none | A2 |
| #10 | `qa/growth` | Counts Google/Apple sign-ups and paid visits; SEO on www; App Store docs | Clean, Vercel ✓ | **yes:** `20261217190000_visits_oauth_signups.sql` | none | A6 |
| #11 | `qa/auth` | Sign-in inside Instagram/Facebook/TikTok browsers: email first, log-in codes, links that open anywhere | Clean, Vercel ✓. **Templates to paste in Supabase** after its deploy ([runbook section 7](OWNER-RUNBOOK.md#7-supabase-email-templates-after-pr-11)). | none | #1, #5 | B23, last of wave B |
| #12 | `qa/lead` | Shared-file changes: eslint ignores, middleware skips robots/sitemap/video files | Clean, Vercel ✓ | none | none | A4 |
| #13 | `qa/tests` | 214 offline tests and the **Tests** check on every pull request | Clean, Vercel ✓, CI ✓ (Node 24 and 22) | none | none | B10 |
| #14 | `qa/hardening` | Stripe webhook gaps, limits on paid work, plain-text titles, voice retries, an authorization check | Clean, Vercel ✓. Higher risk: webhook, uploads, pipeline. | none | none | B11 |
| #15 | `qa/lifecycle` | "Your reels are waiting" and "Pick up where you left off" emails, behind a switch that's **off** | Clean, Vercel ✓. Merging sends nothing. | **yes:** `20261217213700_lifecycle_emails.sql` | #5 | B13 |
| #16 | `qa/ux` | Easier taps and clearer first-run screens on phones: sign-in screen, FAQ rows, demo gate, loading-card text size, footer | Clean, Vercel ✓. It changes text sizes on the loading card where the `loading_5s` test runs (including the test side's 5-second teaser), so note the merge date when you read that test. | none | none | B14 |
| #17 | `qa/compliance` | An AI label on shared reels; the Privacy Policy and DPA updated to match the code | Clean, Vercel ✓. **Read the new Privacy Policy and DPA wording first**: it's your legal text. | none | none | B15 |
| #18 | `qa/parent-pay` | "Ask a parent to pay" link for students with no card, behind a switch that's **off** | Clean, Vercel ✓. It changes the Stripe webhook and adds a parent checkout page. | **yes:** `20261217201000_parent_pay_links.sql` | none in git | B12 |
| #19 | `qa/seo-pages` | Comparison and use-case pages, structured data, `llms.txt` | Clean, Vercel ✓. The new pages reach the sitemap only after #10 is in, with the small follow-up its notes give. | none | none | B16 |
| #21 | `qa/engagement` | Quiz "Why" line, missed-question review, share card, account study streak, each behind its own switch, all **off** | Clean, Vercel ✓. Merging changes nothing anyone sees. | **yes:** `20261217200000_engagement_switches_study_days.sql`, **same version number as production's `ops_board` file and #26's** | none in git | B17 |
| #22 | `qa/perf-tbt` | Less JavaScript for signed-out visitors (no sign-in library until needed); the home page's lower sections wake up later | Clean, Vercel ✓. Browser-side only. | none | none | B18 |
| #23 | `qa/owner-ab` | `/owner/experiments`: progress toward each test's call with a date, chance to beat control, guardrails, a before/after panel for a forced test | Clean, Vercel ✓. Owner page only: who sees which side and the prices don't change. | none | none | B19 |
| #24 | `qa/a11y` | Accessibility: keyboard focus, sheets, Reduce Motion, legal tables that scroll by keyboard | Clean, Vercel ✓. The "after" numbers in its own before/after table are still blank: ask for them before merging. The pinch-zoom change it suggests for `src/app/layout.tsx` isn't in it; that one is your call. | none | none in git (#10 and #17 change other lines in the same files; both orders merge cleanly) | B20 |
| #25 | `qa/help` | A help center at `/help`: trial, cancel, refund, upload, privacy and parent questions | Clean, Vercel ✓. New files only. The footer link, the sitemap entry and a phone-menu row come later from the lead, after #16 and #10. It asks you one question about the menu's "Plan & billing" row. | none | none | B21 |
| #26 | `qa/referrals` | Invite links: free reels for both sides once the friend's first reel is made, behind a switch that's **off** | Clean, Vercel ✓. Merging changes nothing anyone sees. **The Terms and Privacy Policy need a referral section before you turn it on.** | **yes:** `20261217200000_referrals.sql`, **same version number as production's `ops_board` file and #21's** | none in git (#8, #11, #14 and #18 change other lines in the same files) | B22 |
| #20 | `qa/runbook` | This file and `docs/OWNER-RUNBOOK.md` | Clean, Vercel ✓. Docs only. | none | none | any time |

## Merge order

One at a time. After each, wait for the production deployment to show **Ready** and do the 5-minute check (runbook
5.3). A rollback can only go back one deployment on the Hobby plan.

### Wave A: finished, no fixes needed

1. **#7 billing.** Smallest. It has its own test.
2. **#9 security.** Production has `IP_HASH_SALT` and the database server key (checked in Vercel on 17 Dec).
3. **#4 social.** No app code. Nothing gets queued.
4. **#12 lead.** Two shared files.
5. **#5 email.** It goes before #1 so its email preview check is in place when #1 lands.
6. **#10 growth.** Then apply its migration (optional for the owner panel, which works it out either way), once
   Claude has compared the live `track_visit` function with the repo's copy: the file replaces the whole function.
7. **#1 Gmail dark mode.** It must go before #3 and #11. It waits on your Gmail-on-iPhone check: if you haven't done
   it, hold #1 and use the variant under "If #11 should go sooner".

### Wave B: as each agent reports done

8. **#8 reels.** Once the speed session confirms it's finished.
9. **#6 perf.** Early in this wave, so its **Typecheck and lint** check runs on later pull requests. Then apply its
   migration on its own: it builds an index with `CONCURRENTLY`.
10. **#13 tests.** Tests and the Tests workflow only.
11. **#14 hardening.** After #13, so the tests run on it. Afterwards check Stripe → **Developers** → **Webhooks** → the
    endpoint: recent deliveries succeed (2xx).
12. **#18 parent-pay.** After #14, since both change the Stripe webhook (they merge cleanly). Then apply its
    migration. The switch stays off.
13. **#15 lifecycle.** Any time after #5. First one catch-up merge on its branch that keeps both cleanup steps (see the
    conflicts below). Then apply its migration. The switch stays off.
14. **#16 UX.**
15. **#17 compliance.** Read the new legal wording first.
16. **#19 SEO pages.** After #10. Then ask Claude for the follow-up in #19's notes that adds the new pages to the
    sitemap.
17. **#21 engagement.** First rename its `20261217200000_…` migration file on its branch, because production's
    `ops_board` file has the same number. Then apply its migration. Every switch stays off until you turn it on.
18. **#22 perf-tbt.** Browser-side only. After it, check that signing in and out still works on `/` and `/studio`.
19. **#23 owner-ab.** Owner page only.
20. **#24 accessibility.** Once its own before/after table has its "after" numbers. The pinch-zoom change it suggests
    for `src/app/layout.tsx` is separate: tell Claude yes or no.
21. **#25 help center.** New pages only. Afterwards, ask Claude for the footer link, sitemap entry and phone-menu row
    that its notes list (they wait for #16 and #10).
22. **#26 referrals.** First rename its `20261217200000_…` migration file on its branch, to a number different from
    #21's new one. Then apply its migration. The switch stays off until the Terms and Privacy Policy have a referral
    section.
23. **#11 auth, last.** It's the second of both conflicting pairs. Once #1 and #5 are in, ask Claude for one catch-up
    merge on `qa/auth` that resolves both (the resolution is written down below). Then paste the four Supabase
    templates after its deploy.

Steps 12-22 can go in any order among themselves.

### Wave C: not ready

24. **#3 (draft).** Only after #1, with the two-line fix below, and only once you've said yes to the storage rules
    and the Terms change.
25. **#2: don't merge it as it is.** Its preview build fails on every push since 12 Dec. The lead's plan traces this to
    the `reel-system/remotion` files, which the root `tsconfig.json` type-checks without their packages. Merging it
    would make every production build fail: the site would keep serving the last good deploy, but nothing more could
    go live. It would also add about 2.7 GB of media to every production build. Two options, your call:
    - The posting branch excludes `reel-system` from the root tsconfig and stays a long-lived branch.
    - A small, separate pull request carries only what production needs.

### If #11 should go sooner

It fixes sign-in inside the Facebook and Instagram apps, so you may want it first. Then:
- #5 needs the template script's guard and its preview check updated.
- #1 needs its four HTML files rebuilt with the script.

Ask Claude to do either when the time comes.

### After #6 and #13 are in

Consider making **Typecheck and lint** and **Tests** required checks on the production branch: GitHub → **Settings** →
**Branches** (or **Rules**). A red pull request then can't be merged by mistake.

## Known conflicts, and things that merge cleanly but break

| Pair | What happens | Resolution |
|---|---|---|
| #5 × #11 | Conflict in `scripts/auth-email-templates.mts`. #5's email preview check also expects the old sign-in links. | Keep #11's templates, `confirmLink` and placeholder list, inside #5's "write `brand/email/` only when run directly" guard. Update the preview check's three expected buttons to the new `/auth/confirm?token_hash=…` links. |
| #1 × #11 | Conflict in the four generated `brand/email/*.html` files | Don't hand-merge generated HTML. Keep #1's `src/lib/email-layout.ts` and #11's script, then rebuild the four files with the script. |
| #5 × #15 | Conflict in `src/app/api/cron/cleanup/route.ts`: both add a step at the same spot and both change the job's reply | Keep both imports. After the subscription re-read, run the welcome retry, then the lifecycle step. The reply includes `welcomes` and `lifecycle`. |
| #1 × #3 | No git conflict, but #1 removes a helper (`gm()`) that #3's new notice box calls, so the merged code doesn't compile | On #3, after #1: call `onDark(` instead of `gm(` in the notice box, and give it #1's background fill |
| #21, #26 and production | No git conflict, but #21's and #26's migrations both start `20261217200000_`, like production's `ops_board` file (already applied). The Supabase command-line tool keys migrations by that number. | Rename both on their branches before they merge, each to its own new number: for example #21's to `20261217200500_…` and #26's to `20261217202600_…`. (#15 had the same clash with #18 and renamed its file to `20261217213700_…`.) |

Several pull requests touch the same shared files without conflicting:
- `package.json`: #5, #7 and #10 each add one `test:` line. The merged file was checked to parse.
- `src/app/layout.tsx`: #10.
- `next.config.ts`: #9.
- `src/proxy.ts`: #12.
- The Stripe webhook route: #14 and #18.
- #24, #25 and #26 change none of these.

**A flaky test, not caused by any pull request:** `test:scan-first` times something in milliseconds. It failed 5 of 9
runs on a busy machine during the trial merge and passes on GitHub's runners. If the Tests check fails only there,
re-run it before worrying.

## Still being built when this was written

- `qa/a11y`, `qa/help` and `qa/referrals` now have pull requests (#24, #25 and #26, in the table above).
- Still not on GitHub on 18 Dec, about 01:00 UTC: `qa/bugs`, `qa/bugs-ui`.

Each one's pull request will say whether it adds a migration or a switch and what it conflicts with. Until this file
is refreshed, check the **Files changed** tab of each new pull request for `supabase/migrations/`.

## Refreshing this file

Ask Claude to "refresh docs/PR-INDEX.md". It re-runs the trial merges for every open pair and updates the table.
