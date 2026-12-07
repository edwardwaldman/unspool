# Highlight the important parts (AI student, deadpan tip)

21.4 s, 1080x1920. Output: `brand/social/unspool-ad-highlight-the-important-parts.mp4`. Made 2026-12-07 for the owner to
review; not in `social/ads.json` yet, so the planner won't post it until it's added. Re-cut the same day (the owner:
"make it get to the painting quicker"): the roller now lands on the book at about 2.5 s instead of 3.4 s.

## The format (and where it came from)

A deadpan talking head gives blatantly obvious study advice while doing something absurd, then pivots to the app.
That's the top outlier among AI study-app TikToks as of December 2026 (Handler's "AI study tool TikToks that beat
their own baseline": #1 at 3.9M views, 8,789x its account's median; #5 at 1.3M with the same move while cooking), and
Turbo AI's "Pro tip for anyone with an exam coming up..." ran at 902K. Only the format is borrowed: the script, the
person, the gag (a paint roller as a highlighter) and every shot are ours.

## Beats

| Time | Shot | Line (on-screen caption) |
|---|---|---|
| 0.0-7.0 | A: deadpan student at his desk, then rolls yellow paint across the open textbook (roller lands at about 2.5 s) | "Exam tip nobody tells you: highlight the important parts." |
| 7.0-10.0 | B: closer, the book soaked yellow | "Okay. So it's all important." |
| 10.0-14.8 | snap-a-page insert (camera, shutter, page turns into reels) | "So I just snapped the page, and Unspool turned it into reels that actually explain it." |
| 14.8-17.7 | D: on his bed scrolling, small impressed nod | "Now I actually get it." |
| 17.7-21.4 | unspool.cc end card ("First reel free") | "unspool dot C C. Your first reel is free." |

## How it was made (all ElevenLabs)

- ElevenLabs flow `Jm4ltAHSdqQUSJIwZ43Y` ("Unspool – highlight tip (AI student ad)") holds every node and prompt.
- The person is an original, fictional character: Nano Banana Pro still (`clips/character-ref.png`) used as Veo's
  reference image (shot A) and for two 9:16 stills that start shots B and D.
- Video: Veo 3.1, 1080p. A is 8 s from the reference image (Veo only allows 8 s with a reference); B and D are 4 s from
  their stills.
- Voice: ElevenLabs "Mark - Natural Conversations" (`UgBBYS2sOqTuMpoF3BR0`). His two on-camera lines were converted
  with ElevenLabs speech-to-speech (`eleven_multilingual_sts_v2`), so the voice is Mark while his lips keep Veo's timing
  (Scribe confirmed identical word times). The three voiceover lines are one ElevenLabs take
  (`eleven_multilingual_v2`, `audio/vo-take.mp3`), cut only in the silences between sentences.
- Shot A is tightened in `build.sh`: it starts on his first word, the pause after "you," is cut, and the spoken part
  plays at 1.15x with the pitch kept (the most a voice may be sped up), picture and voice cut at the same points so his
  lips stay in sync (Scribe: "highlight" at 1.48 s, "parts" at 2.38 s). The painting itself plays at normal speed.
- Shutter, whoosh and the lo-fi bed are ElevenLabs sound effects and music. Mixed to about -13 LUFS.
- Cost: about 63,100 ElevenLabs credits in all (images 6,090; Veo 38,784; voice, speech-to-speech, sound effects and
  music about 18,200), measured from the account's usage before and after.

`B_IN=1.0 B_END=4.0 B_VO_AT=0.3 B_CAP_IN=0.5 D_IN=0 D_END=2.9 bash build.sh` rebuilds the mp4 from `clips/` and `audio/` (needs the snap-a-page mp4 for the insert and end card).

## Before posting

- It shows a realistic AI-generated person: set `ai_generated: true` in `ads.json`, so the autoposter sends YouTube's
  altered-content flag and TikTok's AI label.
- Format `relatable-rant` (skit). Topic tags: study tags fit (it's about studying); check with `tag-research.mjs`.
- Rules checked: the hook matches the payoff (a study tip, then a better one); a person is on screen; the product moment
  is snap a page, then reels; it ends on unspool.cc; captions sit between x 270 and 810 at y 1080-1160, clear of
  TikTok's side buttons and caption.
