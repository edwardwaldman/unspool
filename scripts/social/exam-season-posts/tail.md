## AI-content labelling: what each platform requires (rules read on 17 Dec 2026)

**Short answer: none of these 20 reels needs an AI label on any platform, and none should get one.** Every frame is
drawn by ffmpeg from flat shapes, the brand fonts and the brand's own cartoon figure (Maya, a rendered 3D toy, not a
photo). The sound is synthesized from sine tones and seeded noise. There is no voice, no AI image, video, voice or
music, and the files carry no metadata (so no C2PA "made with AI" credentials). The on-screen copy and captions were
drafted with AI help, which every platform below treats as production help, not AI content.

| Platform | What the platform requires | These reels | When posting |
|---|---|---|---|
| TikTok | Creators must label AI-generated or significantly edited content that shows realistic-looking scenes or people; unlabelled content may be removed, restricted or labelled (Community Guidelines, Integrity and Authenticity, effective 24 Sep 2026). Labelling unaltered content as AI-generated is itself against the Terms. Uploads with C2PA Content Credentials can be labelled automatically. | Not AI-generated, nothing realistic | Leave "AI-generated content" **off** |
| Instagram and Facebook (Meta) | Disclosure with Meta's AI tool is required for organic posts with a photorealistic image or video, or realistic-sounding audio, created or materially edited with AI. Cartoons, digital art and animation don't need it. Undisclosed content that needed a label can lose recommendations (Transparency Center, "Transparency for AI-Generated Media", updated 2 Dec 2026). | Non-photorealistic animation, synthesized beeps | Don't add the "AI content" label |
| YouTube Shorts | Creators must disclose realistic AI-generated or altered content under Attributes, "AI use". Not needed for non-realistic or animated content, or for production help such as AI help with a script, title or captions. AI-generated music must be disclosed (YouTube Help, "Disclosing use of GenAI content"). Since May 2026 YouTube may also label undisclosed photorealistic AI content automatically (YouTube blog, 27 May 2026). | Animation; the music bed is ffmpeg tones, not AI music | Answer **No** to "AI use" |
| EU AI Act, Art. 50 | From 2 Aug 2026, deep fakes, and AI-generated text published to inform the public on matters of public interest, must be disclosed (the text duty does not apply when a person reviews it and takes editorial responsibility). | Not a deep fake, not public-interest text, and the owner approves every post | Nothing extra (my reading, not legal advice) |

If a later version adds an AI voiceover, AI music or AI-made people or places, label it on every platform: the
TikTok toggle, Meta's "AI content" disclosure and YouTube's "AI use: Yes". (On Instagram, since 3 Dec 2026, an
unlabelled realistic AI post loses recommendations, and repeat cases can cost the whole profile its recommendations;
`short-video-growth.md`, citing PetaPixel.)

**A different label that is required: TikTok's commercial disclosure.** Posts that promote your own brand must turn
on content disclosure, "Your brand" (shown as "Promotional content"). TikTok says it does not affect distribution,
and undisclosed posts may be removed or restricted (TikTok Support, "Promoting a brand, product or service", via
`short-video-growth.md`). The autoposter already sends `isBrandOrganic: true`. Turn it on for every TikTok post
below; each post's "Settings when posting" line says so.

## What to measure

| What | Where to read it | When |
|---|---|---|
| Views, average watch time and the share who watched to the end, likes, comments, shares, saves, follows, per post | Each platform's analytics; the autoposter's `collect` scores them against the account's own average (`social/README.md`) | 48 h after each post, the autoposter's scoring window |
| Which format works: the average 48 h score of the five bar, snap, tip and quiz reels, per platform | Same scores, grouped by `format` in `posts.json` | After week 2 and at the end of January |
| Does the UK audience exist? Score and top countries of the 10 UK-themed reels against the 10 US-themed ones | Platform analytics (audience by country) | After week 2 |
| Taps on the bio or channel link | TikTok and Instagram profile analytics (link taps); YouTube has no per-Short link count | Weekly |
| Visits, sign-ups and first uploads from social | The owner panel's social attribution: visits that landed on `/go?utm_source=<platform>` | Weekly, against December's baseline |
| Score comments on the quiz reels ("2/3", "3/3") | Comments | 48 h |
| Early read: views and likes per 1,000 views against the account's median | Platform analytics | 3 h and 24 h after each post (a post under about half the median at 3 h rarely recovers, per `short-video-growth.md`, inferred there) |
| Clicks to the site per 1,000 views, per format | Link taps over views | Weekly; rank the formats on this, not on views |

**A tracking gap to know about:** the site's own visit log keeps `utm_source` and drops every other parameter
(`src/components/analytics/track.ts`, `landingPath()`: "Only utm_source is kept"). So `utm_campaign=exam_jan27`
will not appear in the owner panel: January's visits from TikTok can be counted, but not split into exam-season
posts and other posts. The bio links make that split impossible on TikTok and Instagram anyway (one link for every
post), so the per-reel comparison has to come from the platforms' own numbers. See decision 3.

**Stop rules (from PR #4 and `short-video-growth.md`):** if a format's first two posts on a platform both score under
0.8 of that account's average at 48 h, give its remaining slots on that platform to the best format so far, and
retire any format that averages under 0.7 after 3 posts (the autoposter's `weak_score`). Judge the bar games on
clicks to the site rather than views: games are the most toy-like format, and Coconote's 41M-view "PDF to brainrot"
video did not convert (`short-video-growth.md`). The day's total stays the same either way.

## Platform notes

- **Links.** Links in TikTok and Instagram captions are not clickable, so their CTA link is the **bio link**, set to
  that platform's UTM link from 2 to 31 January. A TikTok bio link needs 1,000 followers or a Verified Business
  Account. Instagram allows 5 bio links; clickable links on reels need a paid Meta One subscription and are not
  available to teens (`short-video-growth.md`). YouTube makes URLs in Shorts descriptions and comments
  non-clickable (YouTube Help, "Sharing links with your audiences"); its CTA link is the **channel profile link**, and
  the description names unspool.cc as plain text. Facebook's link is in the post text. I have not verified whether a
  link in a Facebook Reel's text is clickable; check it on the first Facebook post, and if it is not, put the link in
  the first comment.
- **All links land on `/go`,** the page the site keeps for social and ad traffic (`src/app/go/page.tsx`: "link it as
  /go?utm_source=tiktok"). It answered 200 on 17 Dec. `unspool.cc` redirects to `www.unspool.cc` (308) and keeps the
  query string, so the links use `www` directly.
- **Alt text.** Instagram's alt-text box is for photos, not Reels; TikTok offers alt text on photo posts only; YouTube
  has none. So every caption carries an "Image description:" with the alt text. Facebook gets the same.
- **Captions and sound.** There is no speech, so auto-captions add nothing. Everything is on screen as text, and the
  synthesized bed only sets the pace, so the reels work with the sound off.
- **Cadence.** These posts replace regular slots, so they add nothing to the daily totals. YouTube gets at most one
  exam-season Short a day, all different topics, in line with the research's suggested cap of about 3 varied Shorts a
  day. Every reel has its own tempo and pitches, and every bar reel its own timing, so no two files share one sound bed.
- **Hashtags** come from `social/tag-bank.json` (checked 6 Dec 2026; its refresh was due 13 Dec, so it is a week
  stale). Four per post on TikTok, Instagram and Facebook, three on YouTube. The bank lists `#gcse`, `#alevel` and
  `#midterms` but keeps them out of the regular ads: midterms as out of season (they are back in season in January)
  and the UK tags as "not our audience". The UK reels use them on purpose, as a test of a UK audience (decision 2).
  Instagram's bank has only four tags; `#gcse`, `#alevel`, `#school` and `#examprep` on Instagram are outside it.
  Instagram allows at most 5 hashtags a post; these use 4.
  `#ap` is avoided: in the bank's YouTube sample it means Andhra Pradesh, not AP courses.
- **Children's advertising (UK).** Many GCSE students are under 16. The calls to action say "make study reels", never
  "buy" or "ask your parents", in line with the CAP Code's rule against directly urging children to buy.

## Things to decide before activating

1. **Confirm the speed line.** Check reel 1's typical upload-to-playable time in the owner panel. "About 13 seconds"
   matches the 17 Dec production average (13.6 s). If it has moved above about 15 s, change the one string and
   re-render. My pick: confirm it on 2 Jan, the day before the first post.
2. **The UK reels test a new audience.** The tag bank calls UK exam tags "not our audience". My pick: run the 10 UK
   reels as planned and judge them after week 2 by score and UK share of views; if they fall under the stop rule, give
   their weeks 3 to 4 slots to US reels.
3. **Campaign tracking.** My pick: keep `utm_source=<platform>` (the owner panel's per-platform attribution depends
   on it) and also keep `utm_campaign` in the visit log, a small change outside this branch (`track.ts`
   `landingPath()` plus one line of the privacy page, which says only `utm_source` is recorded). Without it,
   measure January's social visits against December's.
4. **Families and cooldown.** The autoposter keeps an ad family off a platform for 7 days
   (`family_cooldown_days: 7`). The JSON files use one family per format (`exam-bar`, `exam-snap`, `exam-tip`,
   `exam-quiz`), and the calendar repeats a format on a platform within 7 days, so the calendar only works as
   owner-ordered posts, or if each reel gets its own family (as the posting branch does for its timing-challenge ads).
   My pick: one family per reel.
5. **Bio and channel links.** Set the TikTok and Instagram bio links and the YouTube channel link to their UTM links
   on 2 Jan, and put them back after 31 Jan.
6. **Free-plan line in captions.** `short-video-growth.md` suggests "3 free reels a day at unspool.cc" as the call to
   action. My pick: leave it out of the reels (a price or allowance on screen can go stale), and add it to captions
   only once the free plan's terms are settled and it is known whether it needs a card.
7. **Follower counts.** Check that TikTok has 1,000+ followers or a Verified Business Account before relying on the
   bio link.
8. **Media URLs.** The autoposter serves media from raw.githubusercontent.com pinned to a pushed commit. Pin to
   whichever pushed commit holds these files when they are activated (they are on branch `social/exam-season`).

## Research notes and sources

Study science (on screen as plain claims; never cited on screen):

- **Testing beats rereading.** Roediger, H. L., & Karpicke, J. D. (2006). Test-enhanced learning: Taking memory tests
  improves long-term retention. *Psychological Science, 17*(3), 249-255. doi:10.1111/j.1467-9280.2006.01693.x.
  Experiment 2 (180 undergraduates, prose passages): a week later, students who had one study period and three recall
  tests recalled 61% of the passage's ideas, against 56% for three study periods and one test, and 40% for four
  study periods. Five minutes after learning the order was reversed (83%, 78%, 71%), which is why rereading feels
  better than it is. Read on 17 Dec 2026 from the authors' PDF. The authors' 2018 reflection (*Perspectives on
  Psychological Science, 13*(2), 236-241) says the four-period group read the passage about 14 times, so the reel's
  labels say "4 study sessions", not "read it 4 times". Used in `midterm-tip-reread`, and behind "Testing yourself
  beats rereading". Meta-analyses back the general claim: Rowland (2014), *Psychological Bulletin, 140*(6),
  1432-1463; Adesope, Trevisan & Sundararajan (2017), *Review of Educational Research, 87*(3), 659-701.
- **Highlighting and rereading rated low, practice testing and spacing rated high.** Dunlosky, J., Rawson, K. A.,
  Marsh, E. J., Nathan, M. J., & Willingham, D. T. (2013). Improving students' learning with effective learning
  techniques. *Psychological Science in the Public Interest, 14*(1), 4-58. doi:10.1177/1529100612453266. It rated 10 techniques; practice testing
  and distributed practice "high utility"; highlighting/underlining, rereading, summarization, the keyword
  mnemonic and imagery for text "low utility". Used in `gcse-tip-highlighting`.
- **Spacing.** Cepeda, N. J., Pashler, H., Vul, E., Wixted, J. T., & Rohrer, D. (2006). Distributed practice in verbal
  recall tasks: A review and quantitative synthesis. *Psychological Bulletin, 132*(3), 354-380.
  doi:10.1037/0033-2909.132.3.354. Across 317 experiments, with total study time equated, spaced practice gave better
  recall than massed practice at every retention interval they looked at. Cepeda et al. (2008), *Psychological Science,
  19*(11), 1095-1102: the best gap between sessions grows with how long you need to remember. Used in
  `ap-tip-spacing` and `gcse-tip-may-10` ("Same hours, more remembered", "Spread out, you remember more later").
- **Blurting.** "Blurting" is students' name for free recall on a blank page, not a research term. The reel's four
  steps add the parts the research says matter: recalling from memory (Karpicke, J. D., & Blunt, J. R. (2011),
  *Science, 331*(6018), 772-775, doi:10.1126/science.1199327: retrieval practice beat concept mapping), checking against the notes (Butler, A. C.,
  & Roediger, H. L. (2008), *Memory & Cognition, 36*(3), 604-616: feedback adds to the benefit of testing), and coming
  back days later (spacing, above). Used in `mocks-tip-blurting`.
- Read again on 17 Dec 2026 from the publisher or author pages: Roediger & Karpicke (2006), Dunlosky et al. (2013),
  Cepeda et al. (2006) and Karpicke & Blunt (2011). Rowland (2014), Adesope et al. (2017), Cepeda et al. (2008) and
  Butler & Roediger (2008) are standard references given from memory; check one before quoting it anywhere more
  formal than these notes.

Exam dates:

- GCSE and A-level: JCQ, "Key dates in the examination cycle, June 2027 examination series": first exam on the common
  timetable 10 May 2027 (GCSE and GCE), last GCSE exam 18 June, last GCE exam 22 June, contingency day 23 June.
  <https://www.jcq.org.uk/wp-content/uploads/sites/2/2026/05/Key_Dates_June2027_FINAL.pdf> (AQA's 2026-27 calendar
  gives the same 10 May start.) Speaking tests and coursework deadlines come earlier, which is why the reel says
  "exams start", not "everything starts".
- AP: College Board, AP Central, "2027 AP Exam Dates": May 3-7 and May 10-14, 2027; late testing May 17-21.
  <https://apcentral.collegeboard.org/exam-administration-ordering-scores/exam-dates>
- UK mocks and US midterms have no national dates, so no reel gives one. The calendar puts the UK mock reels in the
  first two weeks back and the US midterm reels in mid-January, when many schools hold them (my inference; it varies
  by school).

Quiz and card facts (each checked; the wrong options are plainly wrong):

- Chemistry: a neutral solution is pH 7; hydrogen burns with a squeaky pop (the lit-splint test); Na is sodium.
- Biology: osmosis is the diffusion of water from a dilute to a concentrated solution through a partially permeable
  membrane (the GCSE definition; the potato-in-sugar-or-salt practical measures the change in mass); aerobic
  respiration happens mostly in mitochondria (glycolysis is in the cytoplasm, hence "mostly"); chloroplasts do
  photosynthesis; red blood cells carry oxygen.
- Macbeth: "Out, damned spot!" is Lady Macbeth, Act 5 Scene 1; "vaulting ambition" is Macbeth, Act 1 Scene 7.
- Psychology: the multi-store model is Atkinson & Shiffrin (1968), working memory Baddeley & Hitch (1974),
  eyewitness testimony Loftus & Palmer (1974); vision is processed mainly in the occipital lobe; Pavlov's dogs show
  classical conditioning; Milgram ran the obedience studies in the early 1960s.
- US history: the New Deal was Franklin D. Roosevelt's response to the Great Depression, summed up as relief,
  recovery and reform; the Social Security Act was signed on 14 August 1935; the US bought Louisiana from France
  (1803); the 13th Amendment abolished slavery; Thomas Jefferson wrote most of the Declaration of Independence.
- AP Biology: in eukaryotes the Krebs (citric acid) cycle runs in the mitochondrial matrix; hydrogen bonds between the
  bases hold the two strands together; DNA polymerase builds the new strands (helicase unwinds).
- Calculus: x^3 becomes 3x^2 (power rule); chain rule: derivative of the outside, times the derivative of the inside;
  product rule (fg)' = f'g + fg'; the derivative of sin x is cos x.

Platform rules (read on 17 Dec 2026):

- TikTok: Community Guidelines, Integrity and Authenticity (released 25 Aug 2026, effective 24 Sep 2026); Support,
  "AI-generated content"; Accessibility page (alt text on photo posts).
- Meta: Transparency Center, "Transparency for AI-Generated Media" (updated 2 Dec 2026); Community Standards,
  Misinformation.
- YouTube: Help, "Disclosing use of GenAI content" (answer 14328491); blog, "Improving AI labels for viewers and
  creators" (27 May 2026); Help, "Sharing links with your audiences" (answer 13748639).
- Instagram alt text on Reels: Instagram documents alt text for photo posts only (Instagram Help Center; summary by
  AltText.ai, 12 Oct 2026).
- EU AI Act Article 50 dates: the 17 Dec research note `launch-priorities.md` (not in this repo), citing Mayer Brown
  (30 Jul 2026).
- Growth, cadence, link and commercial-disclosure rules: the 17 Dec research note `short-video-growth.md` (not in this
  repo), which links each source.
- UK CAP Code, section 5 (children): no direct exhortation to children to buy.
