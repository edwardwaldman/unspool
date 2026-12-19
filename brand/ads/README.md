# Ad sources

Each folder holds the source for one ad in `brand/social/unspool-ad-<name>.mp4`: the page that is rendered
frame by frame (`index.html`), the voiceover script (`lines.json` or `tts.py`) and the sound mix (`mix*.py`).

## Rules for every ad

**Instagram is stories only, written to make people as angry as possible (owner, 2026-12-09: "Only do stories on insta
from now on and try to make people as angry as possible").** Every new Instagram ad is a story-series part. The anger
comes from the story: betrayal, someone taking credit, an unfair teacher or friend, a villain who gets away with it for
now, a cliffhanger that makes viewers argue in the comments. Within the other rules: invented characters only (never a
real person), no slurs, no hate toward real groups, no violence or threats, nothing sexual (teen audience).

0. **EVERY AD SAYS IT, INSIDE THE STORY (owner rule, 2026-12-08: "MUST ALWAYS HAVE THAT" and "NOOO PUT IT IN THE
   STORY").** The voice names Unspool and says to take a picture of your notes and turn it into reels and quizzes,
   as part of the story itself, e.g. tip 3 "Test yourself using Unspool: take a picture of your notes and turn it
   into reels and quizzes", or a character who does exactly that. Never as a separate ending tacked on after the
   story. The same words are on screen while it is said, with unspool.cc. No ad is posted without it. Check it in
   the final transcript before the ad goes in social/ads.json and set `says_snap_line: true` on the entry.
1. **The hook matches the ad.** The opening title and first line must promise exactly what the rest of the
   ad pays off. If the ad explains why rereading fails, the hook names rereading; if it tells the Netflix
   story, the hook is the Netflix moment. Check the hook against the payoff before rendering.
2. **Years are said the way people say them.** "nineteen eighty-five", "two thousand four", "twenty ten",
   never "nineteen hundred eighty-five". `vo.py` rewrites four-digit years automatically (`say_years`); any
   other voice script must spell years out the same way.
   Letter grades are hyphenated ("A-plus", not "A plus"): the voice engine reads a lone "A" as "uh".
   When a word still comes out wrong, give its exact pronunciation in `lines.json` under `"pron"`
   (IPA, e.g. `"pron": {"hypergamy": "haɪpˈɜːɡəmi"}` for hy-PER-guh-mee); `vo.py` swaps it in.
3. **Stay inside the TikTok / Instagram safe zone.** The posted file is the render scaled to 86%, a little
   above centre, over a blurred copy of itself (see the commit that added `brand/social/full-frame/`), so
   nothing sits under the side buttons, search bar or caption. Full-frame originals live in
   `brand/social/full-frame/`.
4. **The product moment is always "snap a page → reels".** Whenever Unspool appears, show a phone camera
   pointed at a printed or handwritten page (viewfinder corners, a shutter button), the shutter flash, then that
   page turning into reels on the phone. It's the fastest way into the product and what the app's camera button
   does. 3D ads: the phone's screen texture plays viewfinder → flash → reels (see `the-essay-part-3b`, `drawCamera`).
   2D ads: open the standard beat below on the photo of a page instead of a PDF icon.
   **Standard document → reels beat.** Whenever an ad shows a document turning
   into reels, use `shared/doc-to-reels.js` (the PDF that pops in, pulses a lime ring and splits into three
   reel cards, first used in rise-and-fall) rather than a new animation. Copy it and its three reel stills
   (`shared/*.jpg`) next to the ad's `index.html` and call `docToReels(lt)` during the beat.
5. Every ad ends on unspool.cc, and only states facts that can be checked.
6. **The voice is ElevenLabs, read in one take, never rebuilt word by word.** (The owner, 2026-12-06: the voice
   "was choppy" in ads whose take had been cut into single words and glued back with the gaps closed, and in the
   Kokoro-voiced one.) Generate the whole script once with ElevenLabs (the connector's `creative_generate_speech`, or
   `"engine": "elevenlabs"` in `lines.json` with a key), one take, and keep every sentence as it was read. Allowed
   edits: cut between sentences inside silence, shorten long pauses between sentences, and speed the whole take up
   with rubberband (`files_tempo` or `retime.py`, 1.15x at most). Not allowed: dropping or moving words inside a
   sentence, closing the gaps between words, Kokoro. If ElevenLabs isn't available, don't make the ad: say so.
   To fit a new take to a finished page, use `tools/retime.py` (see `the-text-part-3`). To re-voice a scripted ad
   (`lines.json`), use `tools/take.py` then `tools/build.py` (below).
6. **Every ad has a person in it.** Use Maya, the recurring student (`shared/maya-*.png` cut-outs, or the 3D toy in
   `life-of-a-textbook/world.js`), or another real character, never only phones, cards and text.
7. **Open on a real hook, not a list.** A question, a confession or a story line ("Test tomorrow. Zero notes. Here's
   what I did.", "This is the laziest way to actually understand your homework."), never a run of red negatives.

## Posting checklist (every ad)

1. Post to **TikTok**, **Instagram Reels** and **YouTube Shorts** (Shorts title = a searchable topic, e.g.
   "Why you blank on tests | study tips"; Shorts also show up in Google video results).
2. Caption: one comment-bait question + 3–5 hashtags, never #fyp/#xyzbca. Pick from what recent high-performing study
   videos use (checked November 20, 2026 on Toklytics hashtag stats and ContentScout's weekly study-niche sample):
   - Always: **#learnontiktok** (≈990K avg views/video; in that week's top study posts at ≈4M) + **#highschool** (≈1.6M avg,
     13% viral) or **#college** (≈830K); keep **#studytok** as the niche label.
   - Study science / explainers: + #activerecall, #edutok. Test panic: + #examseason. Product demos: + #studyhacks #schoolhacks.
     Stories and skits: + #storytime. Challenges: + #satisfying #challenge. Learn-anything topics: #learnontiktok #edutok + the topic.
   - Avoid: #studytips (≈455K, lowest viral rate), #studywithme, #collegetips, #studyroutine, #pausechallenge (dead, ≈11K).
   - YouTube Shorts: #shorts #learning #education #studyhacks #highschool. Re-check these every month or two; tags go stale.
3. Pin your own comment: "try it free at unspool.cc". Reply to every comment in the first hour.
4. Post 1–2 a day in study season, roughly the same time of day, so results are comparable.


### YouTube Shorts tags (paste into the Tags field; 497 of YouTube's 500 characters)

```
study tips,studytok,how to study,study hacks,studying,exam tips,finals week,how to study for exams,study tips for students,college study tips,how to remember what you study,active recall,spaced repetition,forgetting curve,retrieval practice,study smarter,study techniques,memory tips,learning tips,study motivation,ai study app,ai study tool,study app,textbook to video,pdf to video,notes to video,study reels,unspool,unspool app,student,college
```

## Making an ad (tools)

Everything needed is in `brand/ads/tools/`:

1. `bash brand/ads/tools/setup.sh` once (Python voice tools, the free Kokoro voice model, Playwright check).
2. Write `<ad>/lines.json` (the script) and `<ad>/web/index.html` (the page: sets `window.DUR`, `window.ready`, and
   draws any moment with `window.renderAt(seconds)`). Copy an existing ad as a start.
3. Voice: `brand/ads/tools/.venv/bin/python brand/ads/tools/vo.py <ad>` → `voice.wav` + `web/tl.json` (line timings).
   `"engine": "elevenlabs"` with an ElevenLabs voice id uses ElevenLabs (real shouting, acting; `eleven_v3` reads tags
   like `[shouting]`, `[whispers]`, `[laughs]` in the line). Or generate one take with the ElevenLabs connector, cut it
   per line between sentences (`teen-sleep-clock/edit.py`) and use `"engine": "files"`. Kokoro is not used for ads any
   more (rule 6).
4. Sound: a `mix.py` per ad (music + effects under `voice.wav`) → `mix.wav`.
5. Frames: `node brand/ads/tools/render.mjs <ad> 4` → `<ad>/frames/`.
6. Video: `bash brand/ads/tools/encode.sh <ad> <name>` → `brand/social/unspool-ad-<name>.mp4` (safe zone) and the
   full-frame copy.

**Re-voicing a scripted ad with ElevenLabs** (every Kokoro ad was redone this way on 2026-12-06):

```bash
PY=brand/ads/tools/.venv/bin/python
$PY brand/ads/tools/take.py brand/ads/<ad> --voice <voice id> --voice-name "<name>"   # one take per speaker
$PY brand/ads/tools/build.py brand/ads/<ad> <name>    # page + assets, vo.py, the ad's mixer, -14 LUFS, render, encode
```

`take.py` reads the whole script once per speaker (a dialogue's second voice: `--speaker af_bella=<id>:<name>`),
keeps the take and its word times in the ad folder (`voice-take.mp3`, `words-take.json`), cuts it only in the silence
before each line and shortens long pauses between sentences, and switches `lines.json` to `"engine": "files"`
(`files_tempo` 1.12, at most 1.15). It never makes a second take of the same ad unless given `--force`. Voices used:
Teke (narrator, `QlCjkPJUp6HlitA0KpSD`) for the explainers, Jessica (`cgSgspJ2msm6clMCkdW9`) for the bright female
reads, Liam (`TX3LPaxmHKxFdv7VOQHJ`) and James (`QhpsGjDKZmM9qRYdMhBD`) for the energetic male reads, Charlie
(`IKne3meq5aSn9XLyUdCD`) for the rants. After a rebuild, the ad's old variants are stale (the autoposter checks
`parent_sha256`): rebuild its hooks with `node scripts/social/variants.mjs build --ad <ad>`.

**ElevenLabs:** add your API key to the cloud environment as a network secret for `api.elevenlabs.io` (header
`xi-api-key`), or locally as `ELEVENLABS_API_KEY`. Pick voice ids in the ElevenLabs Voice Library.

## The anime explainer character (your pictures)

The explainer ads (`active-recall-explainer` and copies of it) animate a still picture of a character: it bobs and
breathes, flips between expressions and "talks" with the voice. Put the pictures in a folder named by expression
(`neutral`, `talk`, `smile`, `wink`, `think`; only `neutral` is required) and run
`brand/ads/tools/.venv/bin/python brand/ads/tools/character.py <folder> brand/ads/<ad>/web/char`. It removes the
background (rembg's anime model), trims and lines up every picture on the same 1200x1680 canvas. Then render.
Use art you own or have commercial rights to.

## Keys

- **Every Instagram story opens with "You guys chose ___"** (the owner, 2026-12-09). The very first words are the narrator saying the choice the audience picked, short and direct: "You guys chose: slap him." "You guys chose: shove his desk." It drops the viewer into the middle of the story, with a PREVIOUSLY poll card on screen showing that option ticked. It is part of the narrator's single take, not a separate clip glued on (re-cuts of older ads may add a short one-take host line instead, never a regenerated story take). The only exception is the cheating story (Speak Now), which opens cold on the kiss. The ad entry carries `opens_you_chose: true`; Instagram won't plan a story without it.
- **ElevenLabs** (better voices): cloud environment settings, network secret for `api.elevenlabs.io`, header
  `xi-api-key`; or an environment variable `ELEVENLABS_API_KEY`.
- **Anthropic** (the reel-critic agent generating fresh reels with the real writer, `scripts/reel-lab/gen.ts`): an
  environment variable `ANTHROPIC_API_KEY` in the cloud environment settings (Anthropic hosts can't take a network
  secret). Use a separate, spend-limited key from the one the live site uses.
