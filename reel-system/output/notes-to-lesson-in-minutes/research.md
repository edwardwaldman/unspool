# Notes to lesson in minutes (Unspool product ad)

Written by Claude Code in this session (no research stage: this is a product ad, and every claim is about Unspool
itself or our own social accounts). Owner request (2026-12-13): rebuild an uploaded product ad's timing, camera moves
and graphic intensity for Unspool. Only the structure is matched (cut times, camera moves, pacing, density); the
script, art, UI, characters, numbers, comments and sound are our own. The reference file is not in the repo.

subjects: graded exam paper, textbook page, red ballpoint pen, analog clock, phone camera viewfinder

## Facts used on screen or in the voice

1. **"One of our reels just hit sixty-one thousand views."** Our Instagram reel "Locker Slam" (Ayrshare post id
   6BzZN2hWic8LmnuUT6ms, instagram.com/reel/Dg37cyyoY8M, posted 2026-12-13 03:37 UTC): `viewsCount` 61,653,
   `reachCount` 29,192, `likeCount` 795, `commentsCount` 30, read from Ayrshare `POST /analytics/post` on
   2026-12-13 20:19 UTC (the route scripts/social/autoposter.mjs uses). On screen: the counter runs to 61,653 and the
   label says "views · our Locker Slam reel on Instagram". The 6 h checkpoint in social/log.json had 10,710.
2. **Comments sheet.** Real comment text from the same post, read from Ayrshare `GET /comments/6BzZN2hWic8LmnuUT6ms`
   on 2026-12-13 20:20 UTC: "I GOT IT OMG" (2 likes), "Ahh almost almost" (18 likes), "Unspool is an adverb 🔥"
   (0 likes). Usernames are not shown (anonymised as user_1, user_2, user_3) and there are no profile photos (plain
   initials discs). The last line ("unspool.cc") is our own end card, not a comment.
3. **Snap your notes -> reels and quizzes.** The app's camera/upload turns a photo or document into reels
   (src/components/upload/use-uploader.ts, src/components/studio/studio.tsx "Upload a document"; brand/ads/README.md
   rule 4: the product moment is "snap a page -> reels").
4. **Every page narrated.** Reels are voiced and captioned (src/components/reel/voice.ts, captions.tsx).
5. **Graphs draw themselves.** Reels carry plotted graph visuals on a dark grid panel with a big equation header,
   drawn in with a path animation (src/components/reel/diagrams.tsx, "Full-frame explainer visuals").
6. **Share one with a friend.** The player asks "Know someone studying this?" once the quiz is answered and opens the
   share sheet (src/components/reel/reel-view.tsx line ~553, share-sheet.tsx "Share this reel", "Copy link").
7. **A quick check after every reel.** Each reel ends on a quiz card: "⚡ Quick check" sticker, lettered options,
   "🎉 Correct" verdict, "+1 🧠" and the explanation (src/components/reel/visuals.tsx QuizCard). There is no
   multi-question "quiz report" in the app, so the ad's report beat shows the answered quiz card with its explanation.
8. **Try it free.** New accounts get a free reel ("Your free reel is ready. Tap to start.", studio.tsx).

## Story props (not statistics)
- The failed test (38/100, red pen) is a drawn prop for the "Bad test?" line, an original paper on cell biology
  written for this ad. It is not a claim about any real student or result.
- The textbook page ("4.2 How cells make energy") is drawn for this ad (text written here), not copied from a book.
