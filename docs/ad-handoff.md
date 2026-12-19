# Ad and video making: handoff to the new ad session

Written 2026-12-14 by the posting session. From now on the posting session keeps the schedule and the posting
account (scripts/social/autoposter.mjs, social/log.json, social/ads.json queue, Ayrshare). The ad session only
makes videos, checks them and saves them where the posting session picks them up (section 5). It never posts,
schedules or edits social/log.json.

Branch for both sessions: `claude/modest-ptolemy-wumgm8` (commit and push only there; never force-push; if a push
is rejected, fetch and merge, then push again).

## 1. Starting prompt for the new session

> You make Unspool's short vertical videos (Instagram first). Read docs/ad-handoff.md, reel-system/rules/visuals.md
> (especially "Detail at every frame" and "Real 3D for objects"), brand/ads/STORY-RULES.md and brand/ads/HOOKS.md
> before you start. When the owner gives you a reference video, study it frame by frame (extract at 10 fps, and 30 fps
> around every cut and camera move) and write down what makes it good: camera moves, how close the zoom goes, how many
> details are on screen at each moment, materials and lighting, how a part is highlighted, how numbers appear, timing of
> cuts. Then make OUR version: our own script, our own characters (Spool the thread-spool mascot and our invented
> students), our own 3D models and art made in code, our ElevenLabs voice, and the Unspool snap line ("Snap your notes,
> and Unspool turns them into reels and quizzes"). Match or beat the reference's detail count at every beat, and make
> a side-by-side (theirs | ours) at 6 matching moments before you show the owner. Never copy or trace their footage,
> frames, script, voice, music, characters, logo or layout, and never commit the reference. Finished videos go where
> docs/ad-handoff.md section 5 says, with an ads.json entry, so the posting session can schedule them.

The owner sent a reference video with the request to split the sessions ("give it this video to reference and give it a
good prompt to reference this so it's good quality but also unspool"). That upload went to the other chat, not to the
posting session, so it is not in this repo: the owner should attach it to the new session directly.

## 2. What works (from the numbers, Instagram, 2026-12-13)

| Format | Best results |
|---|---|
| 0 ms timing challenge (pause at the exact moment) | chair-tip 214,785 views (3,094 likes, 203 shares), locker-slam 78,739, splat-drop 76,885, locked-in 51,478 |
| Story series with A/B choices (the Jake story, "The Text") | Part 2 55,399 (472 comments), Part 5 20,597 |
| Other proven stories (5,000+ on one post) | Science Fair 9,295, College Fund 7,850, Prom Queen 7,176, MVP 6,828, Fake Screenshot 6,722, Library Ban 6,151, Concert Ticket 5,895, Stolen Painting 5,601 |

Owner rules on Instagram (the posting session enforces them in the planner):
- Post pattern: story, timing, story, timing, story, AI reel, repeating (12 a day).
- Stories: only next parts of PROVEN series (5,000+ views on one Instagram post). Never a new story.
- "AI reels" = the high-quality explainers (ai_reel_test: true): why-one-chip-laptops-are-fast, how-touchscreens-work,
  notes-to-lesson-in-minutes, and next what-happens-to-a-new-server and why-usb-3-ports-are-blue.

## 3. Style rules that worked (owner feedback, in order)

- "Look how they zoom in on the graphics and the detail": one continuous camera with deep zooms, no hard cuts where
  avoidable (remotion/lib/studio/journey.tsx).
- "Look how it highlights a component": the part's colour matches its caption box, it lights up on the word, a callout
  with a leader line, a hand-off trace to the next part (rules/visuals.md "Highlighting a part").
- "Pay attention to every frame and how much detail they add": count details per beat, 20+ on close-ups (true small
  parts, designators, pads, labels, tiny "Cutaway / Not to scale" tags, readouts next to what they measure).
- "Theirs is 3D while ours is 2D trying to look 3D": every physical object is a real 3D mesh with PBR materials, real
  lights, shadows/AO, perspective, depth of field and motion blur; 2D only for UI, captions, callouts (rules/visuals.md
  "Real 3D for objects"; kit in reel-system/remotion/lib/3d/).
- Owner yes (2026-12-13): made-up 3D hands (never a real person) may hold and plug things; close-ups may fill the whole
  frame with Spool smaller or hidden; CC BY-SA images may be used as references only (never in frames, never committed).
- Voice: no held pause longer than ~0.35 s ("There's pause after quizzes"). Hook 8 words or fewer.
- "Extremely realistic animated, not photos; photos are references only." Every on-screen element has a reference
  recorded in the reel's refs.md (source + licence); reference images are not committed.

## 4. Tools and how videos are made

- Explainer reels: reel-system/ (Remotion + ffmpeg). `cd reel-system && ./make-reel --slug <slug>` runs research ->
  refs -> script -> voice -> shots -> render -> mix -> qa; `--from render` / `--only render` to redo a stage. Studio
  scenes in remotion/lib/studio/*, real 3D in remotion/lib/3d/. QA: `node pipeline/qa.mjs output/<slug>` after writing
  visual-review.md by hand (one line per still in frames/: "- <still>.png: PASS|FAIL - note").
- Timing challenges and 3D story shorts: brand/ads/<id>/ web pages with our three.js kit, rendered frame by frame by
  brand/ads/tools/render.mjs (headless Chromium, SwiftShader WebGL; `--own-browser` for heavy scenes). See
  brand/ads/locker-slam/README.md for the full recipe. Story shorts: brand/ads/shorts/ (make.py, new.py, opener.py).
- Voice: ElevenLabs only, one take, never regenerated. Allowed edits: trim silence, cut between sentences, speed-up up to
  1.15x with pitch kept. brand/ads/tools/take.py, reel-system/pipeline/stages/voice.mjs.
- Environment variables read (names only): ELEVENLABS_API_KEY (ElevenLabs; in cloud sessions the proxy injects it, send
  the header `xi-api-key: placeholder`), ANTHROPIC_API_KEY / ANTHROPIC_AUTH_TOKEN (optional QA vision pass; without it,
  write visual-review.md by hand), YOUTUBE_API_KEY (research only). The ad session needs no posting keys (Ayrshare is
  the posting session's). Never print, log or commit any key.
- Outside requests: never send the owner's name, email or the brand/domain; use the UA
  "reel-system/1.0 (reference image research)".

## 5. Where finished videos go (so the posting session can schedule them)

1. The mp4 at `brand/social/unspool-ad-<id>.mp4` (1080x1920 or 720x1280, H.264 + AAC), committed and pushed.
2. An entry in `social/ads.json` (copy the shape of a recent one: id, file, family, title, captions, format, format_why,
   voice, voice_engine "elevenlabs", says_snap_line true with a note quoting the final transcript, topic_tags,
   ai_generated, plus for explainers ai_reel_test true; for timing challenges format_why must say "0 ms timing
   challenge"; for story parts series, opens_you_chose true, opener_bg "first-frame").
3. Story parts may also be added to the Instagram queue (config.queued_ads in social/log.json, platforms ["instagram"])
   exactly as brand/ads/shorts add-ready-shorts does; nothing else in social/log.json.
4. Tell the owner the video is ready; the posting session's planner picks it up from ads.json and the queue.

## 6. Queued or half-made right now

- why-usb-3-ports-are-blue: real-3D remake rendered (reel-system/output/why-usb-3-ports-are-blue/final.mp4, 47.3 s),
  checks not done. Known flaws: a jagged blue zigzag where the port close-up should be at ~2 s, and a clay-looking hand.
  Needs visual review, QA, side-by-side, then an ads.json entry.
- what-happens-to-a-new-server: done (globe hook, QA PASS); open owner questions: the 11-word snap line and three
  reference images with view-only licences. Needs an ads.json entry once answered.
- how-touchscreens-work: round 2 done; the owner may ask for round 3 (tighter crops, readings dipping as the finger
  arrives).
- 10 new timing challenges: in progress (rubber-band done so far).
- Next parts of proven stories: the-text-part-9 and rage-science-fair-part-4 done and queued; rage-prom-queen-part-4 in
  progress; then college-fund 4, mvp 3, fake-screenshot 4, library-ban 3, concert-ticket 3, stolen-painting 4.
