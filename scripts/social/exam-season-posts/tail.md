## AI-content labelling: what each platform requires

From the 17 Dec research note `short-video-growth.md` (section 2), which quotes and links each platform's own page.

**Short answer: none of these 20 reels needs an AI label on any platform, and none should get one.** Every frame is
drawn by ffmpeg from flat shapes, the brand fonts and the brand's own cartoon figure (Maya, cut-outs rendered from the
3D toy in `brand/ads/life-of-a-textbook/`, not a photo and not an AI image). The sound is synthesized from sine tones
and seeded noise. There is no voice, no AI image, video, voice or music, and the files carry no metadata (so no C2PA
"made with AI" credentials). The on-screen copy and captions were drafted with AI help: YouTube lists AI help with
scripts and captions as not needing disclosure, and TikTok's and Instagram's rules key on realistic images, video
and audio.

| Platform | What the platform requires | These reels | When posting |
|---|---|---|---|
| TikTok | Label AI-generated or heavily edited content that "shows realistic-looking scenes or people"; unlabelled content "may be removed, restricted, or labeled" (Community Guidelines, Integrity and Authenticity, released 25 Aug 2026, in force from 24 Sep 2026). The help page asks creators to "label all AI-generated content that contains realistic images, audio, and video", says the label "won't affect the distribution of your video", and labels uploads that carry C2PA Content Credentials automatically. | Not AI-generated, nothing realistic, no C2PA metadata | Leave "AI-generated content" **off** |
| Instagram | Since 3 Dec 2026: "If someone could reasonably mistake AI-generated content for a real photo, video, or audio recording, it needs a label." An unlabelled post becomes ineligible for recommendations, and repeat offenders can lose recommendations across their profile. Cartoons, animation and clearly stylised work are exempt (PetaPixel, 3 Dec 2026). | Flat animation and synthesized beeps; nothing AI-generated | No AI label |
| Facebook | Not covered by the research note. The rules above all key on AI-generated content, and nothing in these files is AI-generated. | The same files as Instagram | No AI label |
| YouTube Shorts | Disclosure is required only for realistic content: a real person saying something they didn't, altered real events or places, realistic scenes that didn't happen, or AI music that is the focus of the video. Scripts and captions are listed as not needing it, and disclosing "won't limit a video's audience" (YouTube Help, answer 14328491). | Animation; the sound bed is ffmpeg tones, not AI music | Answer **No** to the altered or synthetic (AI) content question |
| EU AI Act, Art. 50 | In force since 2 Aug 2026: providers of AI systems must mark the synthetic audio, images, video and text those systems make in a machine-readable way (grace period for systems already on the market ended 2 Dec 2026) (`trust-safety-ai-content.md` and `launch-priorities.md`, citing the Commission's FAQ and Mayer Brown). | These files are not the output of an AI system | Nothing extra (a reading of the research notes, not legal advice) |

If a later version adds an AI voiceover, AI music or AI-made people or places, label it on every platform: the
TikTok toggle, Instagram's and Facebook's AI label, and Yes to YouTube's altered or synthetic (AI) content question. On Instagram an
unlabelled realistic AI post loses recommendations, and repeat cases can cost the whole profile its recommendations.

**A different label that is required: TikTok's commercial disclosure.** Posts that promote your own brand must turn
on content disclosure, "Your brand" (shown as "Promotional content"). TikTok says it "won't affect the distribution",
and undisclosed posts "may be removed or restricted" (TikTok Support, "Promoting a brand, product or service", via
`short-video-growth.md`). The autoposter already sends `isBrandOrganic: true`. Turn it on for every TikTok post
below; each post's "Settings when posting" line says so.

## What to measure

| What | Where to read it | When |
|---|---|---|
| Views, average watch time and the share who watched to the end, likes, comments, shares, saves, follows, per post | Each platform's analytics; the autoposter's `collect` scores them against the account's own average (`social/README.md`) | 48 h after each post, the autoposter's scoring window |
| Which format works: the average 48 h score of the five bar, snap, tip and quiz reels, per platform | Same scores, grouped by `format` in `posts.json` | After week 2 and at the end of January |
| Does the UK audience exist? Score and top countries of the 10 UK-themed reels against the 10 US-themed ones | Platform analytics (audience by country) | After week 2 |
| Clicks on the bio or channel link | The platforms' profile analytics, where they report link clicks | Weekly |
| Visits, sign-ups and first uploads from social | The owner panel's sources (`src/components/owner/owner-panel.tsx`: a visit is credited to its link's `utm_source` first), counting visits that landed on `/go?utm_source=<platform>` | Weekly, against December's baseline |
| Score comments on the quiz reels ("2/3", "3/3") | Comments | 48 h |
| Early read: views and likes per 1,000 views against the account's median | Platform analytics | 3 h and 24 h after each post (a post under about half the median at 3 h rarely recovers, per `short-video-growth.md`, inferred there) |
| Clicks to the site per 1,000 views, per format | Link clicks over views | Weekly; rank the formats on this, not on views |

**A tracking gap to know about:** the site's own visit log keeps `utm_source` and drops every other parameter
(`src/components/analytics/track.ts`, `landingPath()`; the privacy page says the same). So `utm_campaign=exam_jan27`
will not appear in the owner panel: January's visits from TikTok can be counted, but not split into exam-season posts
and other posts. One bio link serves every post on TikTok and Instagram anyway, so the per-reel comparison has to come
from the platforms' own numbers. See decision 3.

**Stop rules (from PR #4 and `short-video-growth.md`):** if a format's first two posts on a platform both score under
0.8 of that account's average at 48 h, give its remaining slots on that platform to the best format so far, and
retire any format that averages under 0.7 after 3 posts (the autoposter's `weak_score`). Judge the bar games on
clicks to the site rather than views: games are the most toy-like format, and Coconote's 41M-view "PDF to brainrot"
video did not convert (`short-video-growth.md`). The day's total stays the same either way.

## Platform notes

- **Links.** A link in a TikTok or Instagram caption is not a clickable link for this account (on Instagram,
  clickable links on reels need a paid Meta One subscription and are not available to teens), so their CTA link is
  the **bio link**, set to that platform's UTM link from 2 to 31 January. A TikTok bio link needs 1,000 followers or a
  Verified Business Account; Instagram allows 5 bio links. YouTube makes URLs in Shorts descriptions and comments
  non-clickable, while channel profile links are clickable (YouTube Help, "Sharing links with your audiences"); its CTA
  link is the **channel profile link**, and the description names unspool.cc as plain text. Facebook's link is in the
  post text. I have not verified whether a link in a Facebook Reel's text is clickable; check it on the first
  Facebook post, and if it is not, put the link in the first comment. (Sources: `short-video-growth.md`, section 2.)
- **All links land on `/go`,** the page the site keeps for social and ad traffic (`src/app/go/page.tsx`: "link it as
  /go?utm_source=tiktok"). On 18 Dec 2026 `https://www.unspool.cc/go?utm_source=tiktok&utm_campaign=exam_jan27`
  answered 200, and the same URL on `unspool.cc` redirected (308) to `www.unspool.cc` with the query string kept, so
  the links use `www` directly.
- **Alt text.** Every caption carries the alt text as an "Image description:", so it reaches people using a screen
  reader on any platform. If the app shows an alt-text or accessibility field for the post, paste the same text there
  too.
- **Captions and sound.** There is no speech, so auto-captions add nothing. Everything is on screen as text, and the
  synthesized bed only sets the pace, so the reels work with the sound off.
- **Cadence.** These posts replace regular slots, so they add nothing to the daily totals. YouTube gets at most one
  exam-season Short a day, all different topics, in line with the research's suggested cap of about 3 varied Shorts a
  day. Every reel has its own tempo and pitches, and every bar reel its own timing, so no two files share one sound bed.
- **Hashtags** come from `social/tag-bank.json` (checked 6 Dec 2026; its refresh was due 13 Dec, so it is stale).
  Four per post on TikTok, Instagram and Facebook, three on YouTube. The bank lists `#gcse`, `#alevel` and `#midterms`
  but keeps them out of the regular ads: `#midterms` as out of season ("revisit in spring"; January has US high schools'
  mid-year exams, inferred) and the UK tags as "not our audience". The UK reels use them on purpose, as a test of a UK
  audience (decision 2). Instagram's bank has only four tags; `#gcse`, `#alevel`, `#school` and `#examprep` on
  Instagram are outside it. Instagram allows at most 5 hashtags a post; these use 4. `#ap` is avoided: in the bank's
  YouTube sample it means Andhra Pradesh state exams or arithmetic progression, not AP courses.
- **Children's advertising (UK).** Many GCSE students are under 16. The calls to action say "make study reels", never
  "buy" or "ask your parents", in line with the CAP Code's rule against directly urging children to buy.

## Things to decide before activating

**First, the owner's standing posting rules.** These reels have no voiceover (the brief for this pack ruled out paid
voice credits), and the posting branch (`claude/modest-ptolemy-wumgm8`) records three of the owner's rules that they
do not meet. Its autoposter plans only ads with a voiceover (owner, 6 Dec: voiceless ads don't work) and only ads that
say "Unspool" and the take-a-picture-of-your-notes line out loud (owner, 8 Dec; `VOICELESS`, `says_snap_line` and
`voiceRulesOk` in `scripts/social/autoposter.mjs` there). It also limits Instagram to the story series and the listed
timing challenges (owner, 9 to 12 Dec; `config.platforms.instagram.only` in `social/log.json` there), so on Instagram
these posts would take slots that rule keeps for stories and timing challenges. Posting by hand (decision 4) gets
round the autoposter, not the reasons for those rules. So no post in this pack should go out until the owner picks one
of: approve the reels as they are, in their own words (the autoposter's `owner_approved_as_is`); give them an
ElevenLabs voiceover that says the snap line first (paid credits, the owner's call); or keep the 15 snap, tip and quiz
reels off Instagram, where only the 5 bar reels (timing challenges) come close to the rule. My pick: ask before 2 Jan,
and treat the Instagram column as a proposal until then.

1. **Confirm the speed line.** Check reel 1's typical upload-to-playable time for a photo in the owner panel. The
   reels say "about 13 seconds", the figure in the QA brief and the 17 Dec research. If it has moved above about
   15 s, change the one string and re-render. My pick: confirm it on 2 Jan, the day before the first post.
2. **The UK reels test a new audience.** The tag bank calls UK exam tags "not our audience". My pick: run the 10 UK
   reels as planned and judge them after week 2 by score and UK share of views; if they fall under the stop rule, give
   their weeks 3 to 4 slots to US reels.
3. **Campaign tracking.** My pick: keep `utm_source=<platform>` (the owner panel's per-platform attribution depends
   on it) and also keep `utm_campaign` in the visit log, a small change outside this branch (`track.ts`
   `landingPath()` plus one line of the privacy page, which says only `utm_source` is recorded). Without it,
   measure January's social visits against December's.
4. **Families, cooldown and slot times.** The autoposter keeps an ad family off a platform for 7 days
   (`family_cooldown_days: 7`, per PR #4's QUEUE-PLAN). The JSON files use one family per format (`exam-bar`,
   `exam-snap`, `exam-tip`, `exam-quiz`), and the calendar repeats a format on a platform within 7 days; the UK slots
   are also not times the autoposter (America/New_York) already uses. So the calendar only works as owner-ordered
   posts, or if each reel gets its own family (as the posting branch does for its timing-challenge ads). My pick: one
   family per reel, scheduled by hand at the times below.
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
  Experiment 2 compared four study periods (SSSS), three study periods and a test (SSST), and one study period and
  three recall tests (STTT) on a prose passage. A week later the STTT group recalled 61% of the passage and the SSSS
  group 40%, with SSST in between; five minutes after learning the order was reversed, which is why rereading feels
  better than it is (figures as given in Washington University in St. Louis's release on the paper, March 2006,
  re-checked on 18 Dec 2026; the 17 Dec research notes cite the paper itself). The SSSS group read the passage
  repeatedly within each period, so the reel's labels say "4 study sessions", not "read it 4 times", and its hook
  asks "Rereading your notes again?". Used in `midterm-tip-reread`, and behind "Testing yourself beats rereading".
  The meta-analyses agree: Adesope, Trevisan & Sundararajan (2017), *Review of Educational Research, 87*(3), 659-701
  (272 effects; practice tests against rereading g = 0.51, per `quiz-and-retrieval.md`); Rowland (2014),
  *Psychological Bulletin, 140*(6), 1432-1463.
- **Highlighting and rereading rated low, practice testing and spacing rated high.** Dunlosky, J., Rawson, K. A.,
  Marsh, E. J., Nathan, M. J., & Willingham, D. T. (2013). Improving students' learning with effective learning
  techniques. *Psychological Science in the Public Interest, 14*(1), 4-58. doi:10.1177/1529100612453266. It rated 10
  techniques: practice testing and distributed practice "high utility"; highlighting/underlining, rereading,
  summarization, the keyword mnemonic and imagery for text "low utility". Used in `gcse-tip-highlighting`.
- **Spacing.** Cepeda, N. J., Pashler, H., Vul, E., Wixted, J. T., & Rohrer, D. (2006). Distributed practice in verbal
  recall tasks: A review and quantitative synthesis. *Psychological Bulletin, 132*(3), 354-380.
  doi:10.1037/0033-2909.132.3.354. With total study time held equal, spaced practice gave better recall than massed
  practice. Cepeda et al. (2008), *Psychological Science, 19*(11), 1095-1102: the best gap between sessions grows
  with how long you need to remember (`quiz-and-retrieval.md`). Used in `ap-tip-spacing` and `gcse-tip-may-10`
  ("Same hours, more remembered", "Spread out, you remember more later").
- **Blurting.** "Blurting" is students' name for free recall on a blank page, not a research term. The reel's four
  steps add the parts the research says matter: recalling from memory (Karpicke, J. D., & Blunt, J. R. (2011),
  *Science, 331*(6018), 772-775, doi:10.1126/science.1199327: retrieval practice beat concept mapping), checking
  against the notes (Butler, A. C., & Roediger, H. L. (2008), *Memory & Cognition, 36*(3), 604-616: feedback adds to
  the benefit of testing and removes the risk of learning a wrong answer; `quiz-and-retrieval.md`), and coming back
  days later (spacing, above). Used in `mocks-tip-blurting`.
- Rowland (2014), Cepeda et al. (2006) and Karpicke & Blunt (2011) are standard references given from memory, not
  re-read in this run; check one before quoting it anywhere more formal than these notes.

Exam dates (re-checked on 18 Dec 2026):

- GCSE, AS and A level: first exam on the common timetable Monday 10 May 2027; last GCSE exam 18 June, last GCE exam
  22 June, contingency day 23 June. JCQ, "Key dates in the examination cycle, June 2027 examination series"
  <https://www.jcq.org.uk/wp-content/uploads/sites/2/2026/05/Key_Dates_June2027_FINAL.pdf>, and GOV.UK, "What people
  working in schools and colleges need to know about the exam and assessment season". Speaking tests and coursework
  deadlines come earlier, which is why the reel says "exams start", not "everything starts". (Scotland's exams are
  on a different timetable and are not GCSEs or A levels.)
- AP: College Board, AP Central, "Exam dates": May 3-7 and May 10-14, 2027; late testing May 17-21.
  <https://apcentral.collegeboard.org/exam-administration-ordering-scores/exam-dates>
- UK mocks and US midterms have no national dates, so no reel gives one. The calendar puts the UK mock reels in the
  first two weeks back and the US midterm reels in mid-January, when many schools hold them (my inference, as in
  `exam-prep-behaviour.md` and `short-video-growth.md`). It varies by school: one school's published schedule in
  the research has its mocks on 22 Feb to 12 Mar 2027, and US high schools' January exams are mid-year exams that
  some call midterms and some call semester finals, which is why the theme says "midterms and finals".

Quiz and card facts (each checked; the wrong options are plainly wrong):

- Chemistry: a neutral solution is pH 7; hydrogen burns with a squeaky pop (the lit-splint test); Na is sodium.
- Biology: osmosis is the diffusion of water from a dilute to a more concentrated solution through a partially
  permeable membrane (the GCSE definition; the potato practical measures the change in mass); aerobic respiration
  happens mostly in mitochondria (glycolysis is in the cytoplasm, hence "mostly"); chloroplasts do photosynthesis;
  red blood cells carry oxygen.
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

Platform rules (all via the 17 Dec research note `short-video-growth.md`, which links each page):

- TikTok: Community Guidelines, Integrity and Authenticity (released 25 Aug 2026, in force 24 Sep 2026); Support,
  "AI-generated content"; Support, "Promoting a brand, product or service"; link-in-bio FAQ.
- Instagram: PetaPixel, 3 Dec 2026, on the AI-label rule; Meta Help on Meta One links; Socialfyy on the 5-hashtag cap.
- YouTube: Help, "Disclosing use of GenAI content" (answer 14328491); Help, "Sharing links with your audiences"
  (answer 13748639); Spam policy (answer 2801973).
- EU AI Act Article 50: the 17 Dec research notes `trust-safety-ai-content.md` and `launch-priorities.md` (not in
  this repo).
- UK CAP Code, section 5 (children): no direct exhortation to children to buy.
