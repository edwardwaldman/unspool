# Cookies, device storage and EU consent

Last checked against the code: 17 Dec 2026 (device storage re-checked 18 Dec 2026). The public list is in the Privacy Policy (`/privacy#cookies`); keep the
two in step. This is an engineering note, not legal advice.

## What the site sets

Cookies (all first-party and `Secure` in production; `SameSite=Lax`, except the owner's passkey challenge and unlock
cookies, which are `Strict` (`src/lib/owner-passkey.ts`); none from other companies):

| Cookie | Set by | Lifetime | Purpose | Strictly necessary? |
|---|---|---|---|---|
| `sb-*` | Supabase auth (`src/lib/supabase/*`) | session | Keep you signed in | Yes |
| `unspool_anon` | `src/lib/supabase/proxy-session.ts` | 30 days | Keep a signed-out preview with this browser | Yes (the preview the visitor asked for) |
| `unspool_vid` | `src/app/api/track/route.ts`, `src/lib/experiments.ts` | 1 year | Visit log (security, abuse, product analytics) and sticky A/B test arms, including price tests | **No**, for the analytics and test uses |
| `unspool_link` | `src/lib/link-pending.ts` | 1 day | A sign-in link opened in the same browser works at once | Yes (security) |
| `unspool_next` | `src/components/auth/auth-modal.tsx` | 15 min | Page to return to after sign-in | Yes |
| `unspool_terms` | `src/components/auth/social-sign-in.tsx` | 30 min | Record agreement to the Terms for Apple/Google sign-ups | Yes |
| `unspool_ref` | `src/lib/supabase/proxy-session.ts` | 30 days | Credit the share link that brought a visitor | **No** (attribution) |
| `unspool_owner_*`, `unspool_pk_chal`, `unspool_exp_preview` | owner tools | 5 min to 30 days | Operator only | Yes (operator only) |

Device storage: player settings, saved reels, game scores, streaks, dismissed tips and the welcome tour, reels
watched to the end (`unspool_watched_once`, for the free plan's one play per reel), a spent signed-out preview
(`unspool:preview-used:<document>`) (localStorage); drafts, the visit ID, the sign-in code step, the checkout-return
note, the A/B test arms and price this tab was given (`unspool_exp`, `src/components/analytics/experiments.ts`)
(sessionStorage); a parked upload (IndexedDB). All of it serves a feature the visitor uses, except `unspool_visit`
(the visit log's tab ID) and `unspool_exp` (test arms), which need the same analysis as `unspool_vid` below.

To re-check the list against the code, look for every `localStorage.setItem`, `sessionStorage.setItem`,
`indexedDB.open`, `document.cookie =` and `cookies.set`/`jar.set` under `src/`, and follow each key constant to its
value.

Beyond cookies, the visit tracker (`src/components/analytics/track.ts`) is JavaScript that makes the browser send
page views and actions to `/api/track`. The EDPB's Guidelines 2/2023 on the technical scope of Art. 5(3) ePrivacy
(v2.0, adopted 7 Oct 2024) treat that kind of instruction as "gaining access" too, so it needs the same analysis as
a cookie.

## Do EU and UK visitors need a banner?

Probably yes, as the site works today. Art. 5(3) of the ePrivacy Directive (and UK PECR reg. 6) allows storage or
access without consent only when it is strictly necessary for a service the user asked for. Product analytics, A/B
tests and referral attribution aren't. Some regulators exempt simple first-party audience measurement, but only
under tight conditions (anonymous statistics, no linking to accounts or other data). Our visit log stores the raw IP,
the account ID and the email of signed-in visitors, so it would not fit those exemptions. The UK has relaxed its rules
for some analytics (Data (Use and Access) Act 2025, with a simple opt-out), so check which parts are in force before
relying on that.

Options, cheapest first (owner's choice):

1. **Consent for EEA, UK and Swiss visitors only.** `x-vercel-ip-country` is already read. Until the visitor accepts:
   no `unspool_vid`, no `/api/track` beacons except what security needs, no `unspool_ref`, and every test shows the
   control arm. "Reject" as easy as "Accept", no pre-ticked boxes, a way to change the choice later (a footer link),
   and keep a record of the choice.
2. **Make the EU visit log security-only.** Keep the security and abuse use under legitimate interests, without
   analytics, tests or the year-long ID; shorter retention. No banner, less insight.
3. **Do nothing.** Accept the regulatory risk, which grows with EU traffic.

Whatever is chosen, the Privacy Policy's cookie section changes with it.
